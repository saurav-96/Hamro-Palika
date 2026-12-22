import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  subscribeToNotifications,
} from '../services/notificationService';
import type { NotificationRecord } from '../types/database';
import { useAuth } from './AuthContext';

export interface NotificationContextValue {
  notifications: NotificationRecord[];
  unreadCount: number;
  loading: boolean;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(
  null
);

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const refreshNotifications = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setNotifications([]);
      return;
    }
    setLoading(true);
    try {
      const data = await getNotifications(user.id, 50);
      setNotifications(data);
    } catch (err) {
      console.error('[NotificationContext] Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured) {
      setNotifications([]);
      return;
    }

    void refreshNotifications();

    const unsubscribe = subscribeToNotifications(
      user.id,
      (inserted) => {
        setNotifications((prev) => {
          if (prev.some((item) => item.id === inserted.id)) {
            return prev;
          }
          return [inserted, ...prev];
        });
      },
      (updated) => {
        setNotifications((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
      }
    );

    return unsubscribe;
  }, [user, refreshNotifications]);

  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, is_read: true } : item))
    );
    try {
      await markNotificationAsRead(id);
    } catch (err) {
      console.error('[NotificationContext] Failed to mark as read:', err);
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (!user) return;
    setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
    try {
      await markAllNotificationsAsRead(user.id);
    } catch (err) {
      console.error('[NotificationContext] Failed to mark all as read:', err);
    }
  }, [user]);

  const unreadCount = useMemo(
    () => notifications.reduce((acc, item) => acc + (item.is_read ? 0 : 1), 0),
    [notifications]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      notifications,
      unreadCount,
      loading,
      markAsRead,
      markAllAsRead,
      refreshNotifications,
    }),
    [
      notifications,
      unreadCount,
      loading,
      markAsRead,
      markAllAsRead,
      refreshNotifications,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      'useNotifications must be used within a NotificationProvider'
    );
  }
  return ctx;
}
