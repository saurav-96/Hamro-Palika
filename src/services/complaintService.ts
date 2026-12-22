import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getSupabaseConfigError,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import {
  demoGetComplaintDetails,
  demoGetComplaints,
  demoSubmitComplaint,
} from './localDemoStore';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as SupabaseClient<any>;
import type {
  Complaint,
  ComplaintCategory,
  ComplaintImage,
  ComplaintResponse,
  ComplaintStatus,
  ComplaintStatusHistory,
} from '../types/database';
import {
  getComplaintImageSignedUrls,
  MAX_COMPLAINT_IMAGE_BYTES,
  uploadComplaintImage,
  validateImageFile,
} from './storageService';

export interface SubmitComplaintPayload {
  citizen_id: string;
  category: ComplaintCategory;
  description: string;
  ward_number: number;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface UploadProgress {
  completed: number;
  total: number;
  percentage: number;
}

export interface SubmitComplaintResult {
  complaint: Complaint;
  images: ComplaintImage[];
}

export interface CitizenComplaintFilters {
  status?: ComplaintStatus | 'all';
  category?: ComplaintCategory | 'all';
  ward_number?: number | 'all';
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  offset?: number;
}

export interface ComplaintImageWithUrl extends ComplaintImage {
  signedUrl: string | null;
}

export interface ComplaintDetails {
  complaint: Complaint;
  images: ComplaintImageWithUrl[];
  statusHistory: ComplaintStatusHistory[];
  responses: ComplaintResponse[];
}

const MAX_COMPLAINT_PHOTOS = 5;

function assertSupabaseConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      getSupabaseConfigError() ??
        'Supabase is not configured. Please check your environment variables.'
    );
  }
}

export async function submitComplaint(
  payload: SubmitComplaintPayload,
  files: File[] = [],
  onProgress?: (progress: UploadProgress) => void
): Promise<SubmitComplaintResult> {
  if (!isSupabaseConfigured) {
    if (files.length > 0) {
      onProgress?.({ completed: files.length, total: files.length, percentage: 100 });
    }
    const complaint = demoSubmitComplaint(payload);
    return { complaint, images: [] };
  }
  assertSupabaseConfigured();

  if (files.length > MAX_COMPLAINT_PHOTOS) {
    throw new Error(`Maximum ${MAX_COMPLAINT_PHOTOS} images are allowed per complaint.`);
  }

  // Validate all files before creating the complaint row
  for (const file of files) {
    const check = validateImageFile(file, MAX_COMPLAINT_IMAGE_BYTES);
    if (!check.valid) {
      throw new Error(check.error);
    }
  }

  const { data: complaintData, error: insertError } = await db
    .from('complaints')
    .insert({
      citizen_id: payload.citizen_id,
      category: payload.category,
      description: payload.description.trim(),
      ward_number: payload.ward_number,
      address: payload.address?.trim() || null,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      assigned_staff_id: null,
      rejection_reason: null,
    })
    .select('*')
    .single();

  if (insertError || !complaintData) {
    throw new Error(insertError?.message ?? 'Failed to submit complaint.');
  }

  const complaint = complaintData as Complaint;

  const uploadedImages: ComplaintImage[] = [];

  if (files.length > 0) {
    const total = files.length;
    onProgress?.({ completed: 0, total, percentage: 0 });

    const imageRows: Array<{ complaint_id: string; storage_path: string }> = [];

    for (let i = 0; i < files.length; i += 1) {
      const storagePath = await uploadComplaintImage(
        payload.citizen_id,
        complaint.id,
        files[i]
      );
      imageRows.push({
        complaint_id: complaint.id,
        storage_path: storagePath,
      });

      const completed = i + 1;
      onProgress?.({
        completed,
        total,
        percentage: Math.round((completed / total) * 100),
      });
    }

    const { data: insertedImages, error: imagesError } = await db
      .from('complaint_images')
      .insert(imageRows)
      .select('*');

    if (imagesError) {
      throw new Error(
        `Complaint registered (${complaint.reference_number}), but failed to save image records: ${imagesError.message}`
      );
    }

    if (insertedImages) {
      uploadedImages.push(...(insertedImages as ComplaintImage[]));
    }
  }

  return {
    complaint,
    images: uploadedImages,
  };
}

export async function getMyComplaints(
  citizenId: string,
  filters?: CitizenComplaintFilters
): Promise<Complaint[]> {
  if (!isSupabaseConfigured) {
    let rows = demoGetComplaints().filter((c) => c.citizen_id === citizenId);
    if (filters?.status && filters.status !== 'all') {
      rows = rows.filter((c) => c.status === filters.status);
    }
    if (filters?.category && filters.category !== 'all') {
      rows = rows.filter((c) => c.category === filters.category);
    }
    if (filters?.ward_number && filters.ward_number !== 'all') {
      rows = rows.filter((c) => c.ward_number === filters.ward_number);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (c) =>
          c.reference_number.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          (c.address ?? '').toLowerCase().includes(q)
      );
    }
    return typeof filters?.limit === 'number'
      ? rows.slice(filters.offset ?? 0, (filters.offset ?? 0) + filters.limit)
      : rows;
  }

  let query = db
    .from('complaints')
    .select('*')
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });

  if (filters?.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }
  if (filters?.category && filters.category !== 'all') {
    query = query.eq('category', filters.category);
  }
  if (filters?.ward_number && filters.ward_number !== 'all') {
    query = query.eq('ward_number', filters.ward_number);
  }
  if (filters?.dateFrom) {
    query = query.gte('created_at', filters.dateFrom);
  }
  if (filters?.dateTo) {
    query = query.lte('created_at', filters.dateTo);
  }
  if (filters?.search && filters.search.trim().length > 0) {
    const term = filters.search.trim();
    query = query.or(
      `reference_number.ilike.%${term}%,description.ilike.%${term}%,address.ilike.%${term}%`
    );
  }
  if (typeof filters?.limit === 'number') {
    const offset = filters.offset ?? 0;
    query = query.range(offset, offset + filters.limit - 1);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data as Complaint[] | null) ?? [];
}

export async function getComplaintDetails(
  complaintId: string
): Promise<ComplaintDetails | null> {
  if (!isSupabaseConfigured) {
    const details = demoGetComplaintDetails(complaintId);
    if (!details) return null;
    return {
      complaint: details.complaint,
      images: details.images,
      statusHistory: details.statusHistory,
      responses: details.responses,
    };
  }

  const { data: complaintData, error: complaintError } = await db
    .from('complaints')
    .select('*')
    .eq('id', complaintId)
    .maybeSingle();

  if (complaintError) {
    throw new Error(complaintError.message);
  }
  if (!complaintData) {
    return null;
  }
  const complaint = complaintData as Complaint;

  const [imagesRes, historyRes, responsesRes] = await Promise.all([
    db
      .from('complaint_images')
      .select('*')
      .eq('complaint_id', complaintId)
      .order('uploaded_at', { ascending: true }),
    db
      .from('complaint_status_history')
      .select('*')
      .eq('complaint_id', complaintId)
      .order('created_at', { ascending: true }),
    db
      .from('complaint_responses')
      .select('*')
      .eq('complaint_id', complaintId)
      .order('created_at', { ascending: true }),
  ]);

  if (imagesRes.error) throw new Error(imagesRes.error.message);
  if (historyRes.error) throw new Error(historyRes.error.message);
  if (responsesRes.error) throw new Error(responsesRes.error.message);

  const rawImages = (imagesRes.data as ComplaintImage[] | null) ?? [];
  const signedMap = await getComplaintImageSignedUrls(
    rawImages.map((img) => img.storage_path),
    3600
  );

  const images: ComplaintImageWithUrl[] = rawImages.map((img) => ({
    ...img,
    signedUrl: signedMap[img.storage_path] ?? null,
  }));

  return {
    complaint,
    images,
    statusHistory: (historyRes.data as ComplaintStatusHistory[] | null) ?? [],
    responses: (responsesRes.data as ComplaintResponse[] | null) ?? [],
  };
}
