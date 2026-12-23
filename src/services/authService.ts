import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import {
  getSupabaseConfigError,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import {
  demoFetchProfile,
  demoGetStaffPermissions,
  demoSignIn,
  demoSignOut,
  demoSignUp,
  demoUpdatePassword,
  demoUpdateProfile,
  getDemoSession,
} from './localDemoStore';
import type {
  Database,
  Profile,
  StaffPermission,
} from '../types/database';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as SupabaseClient<any>;

export interface SignUpPayload {
  email: string;
  password: string;
  full_name: string;
  ward_number?: number | null;
  address?: string | null;
  phone?: string | null;
  gender?: string | null;
}

export interface AuthResult {
  user: User | null;
  session: Session | null;
}

function assertSupabaseConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      getSupabaseConfigError() ??
        'Supabase is not configured. Please check your environment variables.'
    );
  }
}

export async function signInWithPassword(
  email: string,
  password: string
): Promise<AuthResult> {
  if (!isSupabaseConfigured) {
    const demo = demoSignIn(email, password);
    return { user: demo.user, session: demo.session };
  }
  assertSupabaseConfigured();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  return {
    user: data.user,
    session: data.session,
  };
}

export async function signUp(payload: SignUpPayload): Promise<AuthResult> {
  if (!isSupabaseConfigured) {
    const demo = demoSignUp(payload);
    return { user: demo.user, session: demo.session };
  }
  assertSupabaseConfigured();

  const normalizedEmail = payload.email.trim().toLowerCase();
  const body = {
    email: normalizedEmail,
    password: payload.password,
    full_name: payload.full_name.trim(),
    ward_number: payload.ward_number ?? null,
    address: payload.address?.trim() || null,
    phone: payload.phone?.trim() || null,
    gender: payload.gender || null,
  };

  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string).replace(/\/+$/, '');
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

  // Register via register-citizen Edge Function so citizens are immediately confirmed (no OTP / no email rate limits)
  const res = await fetch(`${supabaseUrl}/functions/v1/register-citizen`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseKey,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let errMessage = 'Unable to create account. Please try again.';
    try {
      const errJson = (await res.json()) as { error?: string; message?: string };
      if (errJson.error) errMessage = errJson.error;
      else if (errJson.message) errMessage = errJson.message;
    } catch {
      // Keep fallback message
    }
    throw new Error(errMessage);
  }

  // Immediately sign in with the newly created email & password
  return signInWithPassword(normalizedEmail, payload.password);
}

export async function signOut(): Promise<void> {
  if (!isSupabaseConfigured) {
    demoSignOut();
    return;
  }
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

export async function resetPasswordForEmail(
  email: string,
  redirectTo?: string
): Promise<void> {
  if (!isSupabaseConfigured) return;
  assertSupabaseConfigured();
  const targetRedirect =
    redirectTo ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}/reset-password`
      : undefined);

  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    targetRedirect ? { redirectTo: targetRedirect } : undefined
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function updatePassword(newPassword: string): Promise<void> {
  if (!isSupabaseConfigured) {
    demoUpdatePassword(newPassword);
    return;
  }
  assertSupabaseConfigured();
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured) return getDemoSession().session;
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new Error(error.message);
  }
  return data.session;
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  if (!isSupabaseConfigured) return demoFetchProfile(userId);
  const { data, error } = await db
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data as Profile | null) ?? null;
}

export async function fetchStaffPermissions(
  staffId: string
): Promise<StaffPermission[]> {
  if (!isSupabaseConfigured) return demoGetStaffPermissions(staffId);
  const { data, error } = await db
    .from('staff_permissions')
    .select('*')
    .eq('staff_id', staffId);

  if (error) {
    throw new Error(error.message);
  }

  return (data as StaffPermission[] | null) ?? [];
}

export async function updateProfile(
  userId: string,
  updates: Database['public']['Tables']['profiles']['Update']
): Promise<Profile> {
  if (!isSupabaseConfigured) {
    return demoUpdateProfile(userId, updates);
  }
  assertSupabaseConfigured();
  const { data, error } = await db
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as Profile;
}

export async function updatePreferredLanguage(
  userId: string,
  preferred_language: 'ne' | 'en'
): Promise<void> {
  if (!isSupabaseConfigured) {
    demoUpdateProfile(userId, { preferred_language });
    return;
  }
  const { error } = await db
    .from('profiles')
    .update({ preferred_language })
    .eq('id', userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateNotificationPreferences(
  userId: string,
  preferences: {
    notify_status?: boolean;
    notify_responses?: boolean;
    notify_announcements?: boolean;
  }
): Promise<Profile> {
  return updateProfile(userId, preferences);
}
