import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  demoGetAnnouncements,
  demoGetNotifications,
  demoMarkAllNotificationsRead,
  demoMarkNotificationRead,
} from './localDemoStore';
import type { Announcement, NotificationRecord } from '../types/database';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as SupabaseClient<any>;

export async function getNotifications(
  userId: string,
  limit = 50
): Promise<NotificationRecord[]> {
  if (!isSupabaseConfigured) {
    return demoGetNotifications(userId).slice(0, limit);
  }

  const { data, error } = await db
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message);
  }

  return (data as NotificationRecord[] | null) ?? [];
}

export async function markNotificationAsRead(
  notificationId: string
): Promise<void> {
  if (!isSupabaseConfigured) {
    demoMarkNotificationRead(notificationId);
    return;
  }

  const { error } = await db
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function markAllNotificationsAsRead(userId: string): Promise<void> {
  if (!isSupabaseConfigured) {
    demoMarkAllNotificationsRead(userId);
    return;
  }

  const { error } = await db
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw new Error(error.message);
  }
}

export function subscribeToNotifications(
  userId: string,
  onInsert: (notification: NotificationRecord) => void,
  onUpdate?: (notification: NotificationRecord) => void
): () => void {
  if (!isSupabaseConfigured) {
    return () => undefined;
  }

  const channel: RealtimeChannel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.new) {
          onInsert(payload.new as NotificationRecord);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.new && onUpdate) {
          onUpdate(payload.new as NotificationRecord);
        }
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function getPublishedAnnouncements(
  wardNumber?: number | null
): Promise<Announcement[]> {
  if (!isSupabaseConfigured) {
    const published = demoGetAnnouncements().filter((a) => a.is_published);
    if (!wardNumber) return published;
    return published.filter(
      (a) => a.target_wards.length === 0 || a.target_wards.includes(wardNumber)
    );
  }

  const { data, error } = await db
    .from('announcements')
    .select('*')
    .eq('is_published', true)
    .order('published_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const announcements = (data as Announcement[] | null) ?? [];
  if (!wardNumber) {
    return announcements;
  }

  return announcements.filter(
    (a) => a.target_wards.length === 0 || a.target_wards.includes(wardNumber)
  );
}
