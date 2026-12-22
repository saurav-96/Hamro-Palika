import {
  getSupabaseConfigError,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_COMPLAINT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MiB
export const MAX_AVATAR_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MiB
export const MAX_ANNOUNCEMENT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MiB

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

function assertSupabaseConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      getSupabaseConfigError() ??
        'Supabase is not configured. Storage operations are unavailable.'
    );
  }
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getFileExtension(file: File): string {
  const mimeMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  if (mimeMap[file.type]) {
    return mimeMap[file.type];
  }
  const parts = file.name.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : 'jpg';
}

export function validateImageFile(
  file: File,
  maxBytes: number = MAX_COMPLAINT_IMAGE_BYTES
): FileValidationResult {
  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error: `Unsupported file type "${file.type || file.name}". Only JPEG, PNG, and WebP images are allowed.`,
    };
  }

  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return {
      valid: false,
      error: `File "${file.name}" exceeds the ${maxMb}MB size limit.`,
    };
  }

  return { valid: true };
}

export async function uploadComplaintImage(
  citizenId: string,
  complaintId: string,
  file: File
): Promise<string> {
  assertSupabaseConfigured();
  const validation = validateImageFile(file, MAX_COMPLAINT_IMAGE_BYTES);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const ext = getFileExtension(file);
  const storagePath = `${citizenId}/${complaintId}/${generateUuid()}.${ext}`;

  const { error } = await supabase.storage
    .from('complaint-images')
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    throw new Error(`Failed to upload image "${file.name}": ${error.message}`);
  }

  return storagePath;
}

export async function getComplaintImageSignedUrl(
  storagePath: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!isSupabaseConfigured || !storagePath) return null;

  const { data, error } = await supabase.storage
    .from('complaint-images')
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error) {
    return null;
  }

  return data.signedUrl;
}

export async function getComplaintImageSignedUrls(
  storagePaths: string[],
  expiresInSeconds = 3600
): Promise<Record<string, string>> {
  if (!isSupabaseConfigured || storagePaths.length === 0) return {};

  const { data, error } = await supabase.storage
    .from('complaint-images')
    .createSignedUrls(storagePaths, expiresInSeconds);

  if (error || !data) {
    return {};
  }

  const map: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      map[item.path] = item.signedUrl;
    }
  }
  return map;
}

export async function uploadAvatar(
  userId: string,
  file: File
): Promise<string> {
  assertSupabaseConfigured();
  const validation = validateImageFile(file, MAX_AVATAR_IMAGE_BYTES);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const ext = getFileExtension(file);
  const storagePath = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('avatars')
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: true,
    });

  if (error) {
    throw new Error(`Failed to upload avatar: ${error.message}`);
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(storagePath);
  return data.publicUrl;
}

export async function uploadAnnouncementImage(
  file: File
): Promise<{ path: string; publicUrl: string }> {
  assertSupabaseConfigured();
  const validation = validateImageFile(file, MAX_ANNOUNCEMENT_IMAGE_BYTES);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const ext = getFileExtension(file);
  const storagePath = `banners/${generateUuid()}.${ext}`;

  const { error } = await supabase.storage
    .from('announcements')
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    throw new Error(`Failed to upload announcement image: ${error.message}`);
  }

  const { data } = supabase.storage
    .from('announcements')
    .getPublicUrl(storagePath);

  return {
    path: storagePath,
    publicUrl: data.publicUrl,
  };
}
