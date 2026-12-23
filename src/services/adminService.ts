import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getSupabaseConfigError,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import {
  demoAddComplaintResponse,
  demoAddInternalNote,
  demoAssignComplaintStaff,
  demoGetAnnouncements,
  demoGetAuditLogs,
  demoGetComplaintDetails,
  demoGetComplaints,
  demoGetProfiles,
  demoGetStaffPermissions,
  demoPublishAnnouncement,
  demoUpdateComplaintStatus,
  demoUpdateProfile,
  demoUpsertAnnouncement,
} from './localDemoStore';
import {
  COMPLAINT_CATEGORIES,
  type Announcement,
  type AuditLog,
  type Complaint,
  type ComplaintCategory,
  type ComplaintImage,
  type ComplaintResponse,
  type ComplaintStatus,
  type ComplaintStatusHistory,
  type InternalNote,
  type Profile,
  type StaffPermission,
  type StaffPermissionType,
  type UserRole,
} from '../types/database';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as SupabaseClient<any>;
import type { ComplaintImageWithUrl } from './complaintService';
import { getComplaintImageSignedUrls } from './storageService';

export interface DateRangeFilter {
  from?: string;
  to?: string;
}

export interface AdminDashboardStats {
  total: number;
  pending: number;
  reviewing: number;
  in_progress: number;
  resolved: number;
  rejected: number;
  resolutionRate: number;
  byCategory: Array<{ category: ComplaintCategory; count: number }>;
  byWard: Array<{ wardNumber: number; count: number }>;
  recentComplaints: Complaint[];
}

export interface AdminComplaintFilters {
  status?: ComplaintStatus | 'all';
  category?: ComplaintCategory | 'all';
  ward_number?: number | 'all';
  assigned_staff_id?: string | 'all' | 'unassigned';
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  offset?: number;
}

export interface AdminComplaintDetails {
  complaint: Complaint;
  citizen: Profile | null;
  assignedStaff: Profile | null;
  images: ComplaintImageWithUrl[];
  statusHistory: ComplaintStatusHistory[];
  responses: ComplaintResponse[];
  internalNotes: InternalNote[];
}

export interface CitizenFilters {
  search?: string;
  ward_number?: number | 'all';
  is_active?: boolean | 'all';
  limit?: number;
  offset?: number;
}

export interface StaffMemberWithPermissions extends Profile {
  permissions: StaffPermission[];
}

export interface StaffPermissionInput {
  permission: StaffPermissionType;
  ward_number?: number | null;
  category?: ComplaintCategory | null;
}

export interface CreateStaffUserPayload {
  email: string;
  password: string;
  full_name: string;
  phone?: string | null;
  ward_number?: number | null;
  permissions?: StaffPermissionInput[];
}

export interface AnnouncementFilters {
  is_published?: boolean | 'all';
  search?: string;
}

export interface UpsertAnnouncementPayload {
  id?: string;
  title: string;
  description: string;
  image_path?: string | null;
  target_wards?: number[];
  created_by?: string | null;
  is_published?: boolean;
}

export interface AuditLogFilters {
  action?: string;
  entity_type?: string;
  actor_id?: string;
  limit?: number;
  offset?: number;
}

export interface WardAnalyticsRow {
  wardNumber: number;
  total: number;
  pending: number;
  reviewing: number;
  in_progress: number;
  resolved: number;
  rejected: number;
  resolutionRate: number;
}

export interface CategoryAnalyticsRow {
  category: ComplaintCategory;
  total: number;
  pending: number;
  reviewing: number;
  in_progress: number;
  resolved: number;
  rejected: number;
  resolutionRate: number;
}

function assertSupabaseConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      getSupabaseConfigError() ??
        'Supabase is not configured. Admin operations are unavailable.'
    );
  }
}

export async function getAdminDashboardStats(
  dateRange?: DateRangeFilter
): Promise<AdminDashboardStats> {
  if (!isSupabaseConfigured) {
    let rows = demoGetComplaints();
    if (dateRange?.from) rows = rows.filter((r) => r.created_at >= dateRange.from!);
    if (dateRange?.to) rows = rows.filter((r) => r.created_at <= dateRange.to!);
    const counts: Record<ComplaintStatus, number> = {
      pending: 0,
      reviewing: 0,
      in_progress: 0,
      resolved: 0,
      rejected: 0,
    };
    const categoryMap = new Map<ComplaintCategory, number>();
    const wardMap = new Map<number, number>();
    for (const row of rows) {
      counts[row.status] += 1;
      categoryMap.set(row.category, (categoryMap.get(row.category) ?? 0) + 1);
      wardMap.set(row.ward_number, (wardMap.get(row.ward_number) ?? 0) + 1);
    }
    const total = rows.length;
    return {
      total,
      pending: counts.pending,
      reviewing: counts.reviewing,
      in_progress: counts.in_progress,
      resolved: counts.resolved,
      rejected: counts.rejected,
      resolutionRate: total > 0 ? Math.round((counts.resolved / total) * 1000) / 10 : 0,
      byCategory: Array.from(categoryMap.entries())
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count),
      byWard: Array.from(wardMap.entries())
        .map(([wardNumber, count]) => ({ wardNumber, count }))
        .sort((a, b) => a.wardNumber - b.wardNumber),
      recentComplaints: rows.slice(0, 10),
    };
  }

  let query = db
    .from('complaints')
    .select('*')
    .order('created_at', { ascending: false });

  if (dateRange?.from) {
    query = query.gte('created_at', dateRange.from);
  }
  if (dateRange?.to) {
    query = query.lte('created_at', dateRange.to);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const rows = (data as Complaint[] | null) ?? [];
  const counts: Record<ComplaintStatus, number> = {
    pending: 0,
    reviewing: 0,
    in_progress: 0,
    resolved: 0,
    rejected: 0,
  };
  const categoryMap = new Map<ComplaintCategory, number>();
  const wardMap = new Map<number, number>();

  for (const row of rows) {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    categoryMap.set(row.category, (categoryMap.get(row.category) ?? 0) + 1);
    wardMap.set(row.ward_number, (wardMap.get(row.ward_number) ?? 0) + 1);
  }

  const total = rows.length;
  const resolutionRate =
    total > 0 ? Math.round((counts.resolved / total) * 1000) / 10 : 0;

  const byCategory = Array.from(categoryMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const byWard = Array.from(wardMap.entries())
    .map(([wardNumber, count]) => ({ wardNumber, count }))
    .sort((a, b) => a.wardNumber - b.wardNumber);

  return {
    total,
    pending: counts.pending,
    reviewing: counts.reviewing,
    in_progress: counts.in_progress,
    resolved: counts.resolved,
    rejected: counts.rejected,
    resolutionRate,
    byCategory,
    byWard,
    recentComplaints: rows.slice(0, 10),
  };
}

export async function getAllComplaints(
  filters?: AdminComplaintFilters
): Promise<{ complaints: Complaint[]; count: number }> {
  if (!isSupabaseConfigured) {
    let rows = demoGetComplaints();
    if (filters?.status && filters.status !== 'all') {
      rows = rows.filter((r) => r.status === filters.status);
    }
    if (filters?.category && filters.category !== 'all') {
      rows = rows.filter((r) => r.category === filters.category);
    }
    if (filters?.ward_number && filters.ward_number !== 'all') {
      rows = rows.filter((r) => r.ward_number === filters.ward_number);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.reference_number.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          (r.address ?? '').toLowerCase().includes(q)
      );
    }
    const count = rows.length;
    if (typeof filters?.limit === 'number') {
      const offset = filters.offset ?? 0;
      rows = rows.slice(offset, offset + filters.limit);
    }
    return { complaints: rows, count };
  }

  let query = db
    .from('complaints')
    .select('*', { count: 'exact' })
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
  if (filters?.assigned_staff_id === 'unassigned') {
    query = query.is('assigned_staff_id', null);
  } else if (
    filters?.assigned_staff_id &&
    filters.assigned_staff_id !== 'all'
  ) {
    query = query.eq('assigned_staff_id', filters.assigned_staff_id);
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

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return {
    complaints: (data as Complaint[] | null) ?? [],
    count: count ?? (data?.length ?? 0),
  };
}

export async function getAdminComplaintDetails(
  id: string
): Promise<AdminComplaintDetails | null> {
  if (!isSupabaseConfigured) return demoGetComplaintDetails(id);

  const { data: complaintData, error: complaintError } = await db
    .from('complaints')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (complaintError) {
    throw new Error(complaintError.message);
  }
  if (!complaintData) {
    return null;
  }
  const complaint = complaintData as Complaint;

  const [
    citizenRes,
    staffRes,
    imagesRes,
    historyRes,
    responsesRes,
    notesRes,
  ] = await Promise.all([
    db
      .from('profiles')
      .select('*')
      .eq('id', complaint.citizen_id)
      .maybeSingle(),
    complaint.assigned_staff_id
      ? db
          .from('profiles')
          .select('*')
          .eq('id', complaint.assigned_staff_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    db
      .from('complaint_images')
      .select('*')
      .eq('complaint_id', id)
      .order('uploaded_at', { ascending: true }),
    db
      .from('complaint_status_history')
      .select('*')
      .eq('complaint_id', id)
      .order('created_at', { ascending: true }),
    db
      .from('complaint_responses')
      .select('*')
      .eq('complaint_id', id)
      .order('created_at', { ascending: true }),
    db
      .from('internal_notes')
      .select('*')
      .eq('complaint_id', id)
      .order('created_at', { ascending: true }),
  ]);

  if (citizenRes.error) throw new Error(citizenRes.error.message);
  if (staffRes.error) throw new Error(staffRes.error.message);
  if (imagesRes.error) throw new Error(imagesRes.error.message);
  if (historyRes.error) throw new Error(historyRes.error.message);
  if (responsesRes.error) throw new Error(responsesRes.error.message);
  if (notesRes.error) throw new Error(notesRes.error.message);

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
    citizen: (citizenRes.data as Profile | null) ?? null,
    assignedStaff: (staffRes.data as Profile | null) ?? null,
    images,
    statusHistory: (historyRes.data as ComplaintStatusHistory[] | null) ?? [],
    responses: (responsesRes.data as ComplaintResponse[] | null) ?? [],
    internalNotes: (notesRes.data as InternalNote[] | null) ?? [],
  };
}

export async function updateComplaintStatus(
  complaintId: string,
  newStatus: ComplaintStatus,
  note?: string | null,
  rejectionReason?: string | null
): Promise<Complaint> {
  if (!isSupabaseConfigured) {
    return demoUpdateComplaintStatus(complaintId, newStatus, note, rejectionReason);
  }
  assertSupabaseConfigured();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)('update_complaint_status', {
    p_complaint_id: complaintId,
    p_new_status: newStatus,
    p_note: note?.trim() || null,
    p_rejection_reason: rejectionReason?.trim() || null,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data as Complaint;
}

export async function assignComplaintStaff(
  complaintId: string,
  staffId: string | null
): Promise<Complaint> {
  if (!isSupabaseConfigured) {
    return demoAssignComplaintStaff(complaintId, staffId);
  }
  assertSupabaseConfigured();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)('assign_complaint_staff', {
    p_complaint_id: complaintId,
    p_staff_id: staffId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data as Complaint;
}

export async function sendComplaintResponse(
  complaintId: string,
  adminId: string,
  message: string
): Promise<ComplaintResponse> {
  if (!isSupabaseConfigured) {
    return demoAddComplaintResponse(complaintId, adminId, message);
  }
  assertSupabaseConfigured();

  const { data, error } = await db
    .from('complaint_responses')
    .insert({
      complaint_id: complaintId,
      admin_id: adminId,
      message: message.trim(),
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to send complaint response.');
  }

  return data as ComplaintResponse;
}

export async function addInternalNote(
  complaintId: string,
  adminId: string,
  note: string
): Promise<InternalNote> {
  if (!isSupabaseConfigured) {
    return demoAddInternalNote(complaintId, adminId, note);
  }
  assertSupabaseConfigured();

  const { data, error } = await db
    .from('internal_notes')
    .insert({
      complaint_id: complaintId,
      admin_id: adminId,
      note: note.trim(),
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to add internal note.');
  }

  return data as InternalNote;
}

export async function getCitizens(
  filters?: CitizenFilters
): Promise<{ citizens: Profile[]; count: number }> {
  if (!isSupabaseConfigured) {
    let rows = demoGetProfiles().filter((p) => p.role === 'citizen');
    if (filters?.ward_number && filters.ward_number !== 'all') {
      rows = rows.filter((r) => r.ward_number === filters.ward_number);
    }
    if (typeof filters?.is_active === 'boolean') {
      rows = rows.filter((r) => r.is_active === filters.is_active);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.full_name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q)
      );
    }
    return { citizens: rows, count: rows.length };
  }

  let query = db
    .from('profiles')
    .select('*', { count: 'exact' })
    .eq('role', 'citizen')
    .order('created_at', { ascending: false });

  if (filters?.ward_number && filters.ward_number !== 'all') {
    query = query.eq('ward_number', filters.ward_number);
  }
  if (typeof filters?.is_active === 'boolean') {
    query = query.eq('is_active', filters.is_active);
  }
  if (filters?.search && filters.search.trim().length > 0) {
    const term = filters.search.trim();
    query = query.or(
      `full_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`
    );
  }
  if (typeof filters?.limit === 'number') {
    const offset = filters.offset ?? 0;
    query = query.range(offset, offset + filters.limit - 1);
  }

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return {
    citizens: (data as Profile[] | null) ?? [],
    count: count ?? (data?.length ?? 0),
  };
}

export async function toggleCitizenActive(
  id: string,
  isActive: boolean
): Promise<Profile> {
  if (!isSupabaseConfigured) {
    return demoUpdateProfile(id, { is_active: isActive });
  }
  assertSupabaseConfigured();

  const { data, error } = await db
    .from('profiles')
    .update({ is_active: isActive })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to update citizen status.');
  }

  return data as Profile;
}

export async function getStaffList(): Promise<StaffMemberWithPermissions[]> {
  if (!isSupabaseConfigured) {
    return demoGetProfiles()
      .filter((p) => p.role === 'staff' || p.role === 'super_admin')
      .map((p) => ({
        ...p,
        permissions: demoGetStaffPermissions(p.id),
      }));
  }

  const { data: staffProfiles, error: staffError } = await db
    .from('profiles')
    .select('*')
    .in('role', ['staff', 'super_admin'])
    .order('created_at', { ascending: false });

  if (staffError) {
    throw new Error(staffError.message);
  }

  const profiles = (staffProfiles as Profile[] | null) ?? [];
  if (profiles.length === 0) return [];

  const staffIds = profiles.map((p) => p.id);
  const { data: perms, error: permError } = await db
    .from('staff_permissions')
    .select('*')
    .in('staff_id', staffIds);

  if (permError) {
    throw new Error(permError.message);
  }

  const permMap = new Map<string, StaffPermission[]>();
  for (const perm of (perms as StaffPermission[] | null) ?? []) {
    const list = permMap.get(perm.staff_id) ?? [];
    list.push(perm);
    permMap.set(perm.staff_id, list);
  }

  return profiles.map((profile) => ({
    ...profile,
    permissions: permMap.get(profile.id) ?? [],
  }));
}

export async function createStaffUser(
  payload: CreateStaffUserPayload
): Promise<{ user: Profile; permissions: StaffPermission[] }> {
  assertSupabaseConfigured();

  const { data, error } = await supabase.functions.invoke('create-staff-user', {
    body: payload,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String(data.error));
  }

  return data as { user: Profile; permissions: StaffPermission[] };
}

export async function updateUserRole(
  userId: string,
  newRole: UserRole,
  options?: {
    permissions?: StaffPermissionType[];
    wardNumber?: number | null;
  }
): Promise<Profile> {
  if (!isSupabaseConfigured) {
    return demoUpdateProfile(userId, {
      role: newRole,
      ...(options?.wardNumber !== undefined
        ? { ward_number: options.wardNumber }
        : {}),
      ...(newRole === 'staff' || newRole === 'super_admin'
        ? { is_active: true }
        : {}),
    });
  }
  assertSupabaseConfigured();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)('set_user_role', {
    p_user_id: userId,
    p_new_role: newRole,
    p_permissions:
      newRole === 'staff' && options?.permissions ? options.permissions : null,
    p_ward_number: options?.wardNumber ?? null,
  });

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to update user role.');
  }

  return data as Profile;
}

export async function updateStaffPermissions(
  staffId: string,
  permissions: StaffPermissionInput[]
): Promise<StaffPermission[]> {
  assertSupabaseConfigured();

  const { error: deleteError } = await db
    .from('staff_permissions')
    .delete()
    .eq('staff_id', staffId);

  if (deleteError) {
    throw new Error(deleteError.message);
  }

  if (permissions.length === 0) {
    return [];
  }

  const rows = permissions.map((p) => ({
    staff_id: staffId,
    permission: p.permission,
    ward_number: p.ward_number ?? null,
    category: p.category ?? null,
  }));

  const { data, error: insertError } = await db
    .from('staff_permissions')
    .insert(rows)
    .select('*');

  if (insertError) {
    throw new Error(insertError.message);
  }

  return (data as StaffPermission[] | null) ?? [];
}

export async function getAnnouncements(
  filters?: AnnouncementFilters
): Promise<Announcement[]> {
  if (!isSupabaseConfigured) {
    let rows = demoGetAnnouncements();
    if (typeof filters?.is_published === 'boolean') {
      rows = rows.filter((a) => a.is_published === filters.is_published);
    }
    return rows;
  }

  let query = db
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });

  if (typeof filters?.is_published === 'boolean') {
    query = query.eq('is_published', filters.is_published);
  }
  if (filters?.search && filters.search.trim().length > 0) {
    const term = filters.search.trim();
    query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data as Announcement[] | null) ?? [];
}

export async function createOrUpdateAnnouncement(
  payload: UpsertAnnouncementPayload
): Promise<Announcement> {
  if (!isSupabaseConfigured) {
    return demoUpsertAnnouncement(payload);
  }
  assertSupabaseConfigured();

  if (payload.id) {
    const { data, error } = await db
      .from('announcements')
      .update({
        title: payload.title.trim(),
        description: payload.description.trim(),
        image_path: payload.image_path ?? null,
        target_wards: payload.target_wards ?? [],
        is_published: payload.is_published ?? false,
      })
      .eq('id', payload.id)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to update announcement.');
    }
    return data as Announcement;
  }

  const { data, error } = await db
    .from('announcements')
    .insert({
      title: payload.title.trim(),
      description: payload.description.trim(),
      image_path: payload.image_path ?? null,
      target_wards: payload.target_wards ?? [],
      created_by: payload.created_by ?? null,
      is_published: payload.is_published ?? false,
      published_at: payload.is_published ? new Date().toISOString() : null,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to create announcement.');
  }

  return data as Announcement;
}

export async function publishAnnouncement(
  announcementId: string
): Promise<Announcement> {
  if (!isSupabaseConfigured) {
    return demoPublishAnnouncement(announcementId);
  }
  assertSupabaseConfigured();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)(
    'publish_announcement_with_notifications',
    {
      p_announcement_id: announcementId,
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  return data as Announcement;
}

export async function getAuditLogs(
  filters?: AuditLogFilters
): Promise<AuditLog[]> {
  if (!isSupabaseConfigured) {
    let rows = demoGetAuditLogs();
    if (filters?.actor_id) rows = rows.filter((l) => l.actor_id === filters.actor_id);
    return rows.slice(0, filters?.limit ?? 100);
  }

  let query = db
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false });

  if (filters?.action) {
    query = query.eq('action', filters.action);
  }
  if (filters?.entity_type) {
    query = query.eq('entity_type', filters.entity_type);
  }
  if (filters?.actor_id) {
    query = query.eq('actor_id', filters.actor_id);
  }

  const limit = filters?.limit ?? 100;
  const offset = filters?.offset ?? 0;
  query = query.range(offset, offset + limit - 1);

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data as AuditLog[] | null) ?? [];
}

export async function getWardAnalytics(
  dateRange?: DateRangeFilter,
  wardCount = 19
): Promise<WardAnalyticsRow[]> {
  const safeCount = Math.max(1, Math.min(35, Math.floor(wardCount || 19)));
  const rows: WardAnalyticsRow[] = Array.from({ length: safeCount }, (_, idx) => ({
    wardNumber: idx + 1,
    total: 0,
    pending: 0,
    reviewing: 0,
    in_progress: 0,
    resolved: 0,
    rejected: 0,
    resolutionRate: 0,
  }));

  if (!isSupabaseConfigured) {
    for (const item of demoGetComplaints()) {
      const wardRow = rows[item.ward_number - 1];
      if (!wardRow) continue;
      wardRow.total += 1;
      wardRow[item.status] += 1;
    }
    for (const row of rows) {
      row.resolutionRate =
        row.total > 0 ? Math.round((row.resolved / row.total) * 1000) / 10 : 0;
    }
    return rows;
  }

  let query = db
    .from('complaints')
    .select('ward_number, status, created_at');

  if (dateRange?.from) {
    query = query.gte('created_at', dateRange.from);
  }
  if (dateRange?.to) {
    query = query.lte('created_at', dateRange.to);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  for (const item of (data as Array<{ ward_number: number; status: ComplaintStatus }> | null) ?? []) {
    const wardRow = rows[item.ward_number - 1];
    if (!wardRow) continue;
    wardRow.total += 1;
    wardRow[item.status as ComplaintStatus] += 1;
  }

  for (const row of rows) {
    row.resolutionRate =
      row.total > 0 ? Math.round((row.resolved / row.total) * 1000) / 10 : 0;
  }

  return rows;
}

export async function getCategoryAnalytics(
  dateRange?: DateRangeFilter
): Promise<CategoryAnalyticsRow[]> {
  const map = new Map<ComplaintCategory, CategoryAnalyticsRow>();
  for (const meta of COMPLAINT_CATEGORIES) {
    map.set(meta.id, {
      category: meta.id,
      total: 0,
      pending: 0,
      reviewing: 0,
      in_progress: 0,
      resolved: 0,
      rejected: 0,
      resolutionRate: 0,
    });
  }

  if (!isSupabaseConfigured) {
    for (const item of demoGetComplaints()) {
      const row = map.get(item.category);
      if (!row) continue;
      row.total += 1;
      row[item.status] += 1;
    }
    for (const row of map.values()) {
      row.resolutionRate =
        row.total > 0 ? Math.round((row.resolved / row.total) * 1000) / 10 : 0;
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }

  let query = db
    .from('complaints')
    .select('category, status, created_at');

  if (dateRange?.from) {
    query = query.gte('created_at', dateRange.from);
  }
  if (dateRange?.to) {
    query = query.lte('created_at', dateRange.to);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  for (const item of (data as Array<{ category: ComplaintCategory; status: ComplaintStatus }> | null) ?? []) {
    const row = map.get(item.category);
    if (!row) continue;
    row.total += 1;
    row[item.status as ComplaintStatus] += 1;
  }

  for (const row of map.values()) {
    row.resolutionRate =
      row.total > 0 ? Math.round((row.resolved / row.total) * 1000) / 10 : 0;
  }

  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}
