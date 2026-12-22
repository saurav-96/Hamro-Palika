import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { getPublishedAnnouncements } from '../../services/notificationService';
import { toNepaliDigits, type Announcement } from '../../types/database';

type NotificationTab = 'all' | 'unread' | 'civic';

function formatTimestamp(iso: string, language: 'ne' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(language === 'ne' ? 'ne-NP' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getNotificationVisual(type: string): {
  icon: string;
  bgClass: string;
  textClass: string;
} {
  switch (type) {
    case 'admin_response':
    case 'response':
      return {
        icon: 'mark_chat_unread',
        bgClass: 'bg-secondary-container',
        textClass: 'text-on-secondary-container',
      };
    case 'announcement':
      return {
        icon: 'campaign',
        bgClass: 'bg-secondary-container',
        textClass: 'text-on-secondary-container',
      };
    case 'status_update':
      return {
        icon: 'sync',
        bgClass: 'bg-primary-fixed',
        textClass: 'text-primary',
      };
    default:
      return {
        icon: 'notifications',
        bgClass: 'bg-tertiary-fixed',
        textClass: 'text-on-tertiary-fixed-variant',
      };
  }
}

export function NotificationsPage(): React.ReactElement {
  const { profile } = useAuth();
  const { language, t } = useLanguage();
  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
  } = useNotifications();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<NotificationTab>('all');
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loadingNotices, setLoadingNotices] = useState(false);

  useEffect(() => {
    let active = true;
    const loadAnnouncements = async () => {
      setLoadingNotices(true);
      try {
        const data = await getPublishedAnnouncements(profile?.ward_number);
        if (active) setAnnouncements(data);
      } catch (err) {
        console.error('[NotificationsPage] Failed to load announcements:', err);
      } finally {
        if (active) setLoadingNotices(false);
      }
    };
    void loadAnnouncements();
    return () => {
      active = false;
    };
  }, [profile?.ward_number]);

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'unread') {
      return notifications.filter((n) => !n.is_read);
    }
    if (activeTab === 'civic') {
      return notifications.filter(
        (n) => n.notification_type === 'announcement'
      );
    }
    return notifications;
  }, [notifications, activeTab]);

  const formatNum = (n: number) =>
    language === 'ne' ? toNepaliDigits(n) : String(n);

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-6">
      {/* Header Strip */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-headline-lg text-headline-lg text-on-surface">
          {t.notifications.title}
        </h1>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllAsRead()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-surface-container-low hover:bg-surface-container text-primary font-label-md text-label-md transition-all duration-200 active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">
              done_all
            </span>
            <span>{t.notifications.markAllRead}</span>
          </button>
        )}
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-4 py-2 rounded-full font-label-md text-label-md transition-all duration-200 active:scale-95 whitespace-nowrap ${
            activeTab === 'all'
              ? 'bg-primary-container text-on-primary'
              : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container shadow-sm'
          }`}
        >
          {t.notifications.tabAll} ({formatNum(notifications.length)})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('unread')}
          className={`px-4 py-2 rounded-full font-label-md text-label-md transition-all duration-200 active:scale-95 whitespace-nowrap ${
            activeTab === 'unread'
              ? 'bg-primary-container text-on-primary'
              : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container shadow-sm'
          }`}
        >
          {t.notifications.tabUnread} ({formatNum(unreadCount)})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('civic')}
          className={`px-4 py-2 rounded-full font-label-md text-label-md transition-all duration-200 active:scale-95 whitespace-nowrap ${
            activeTab === 'civic'
              ? 'bg-primary-container text-on-primary'
              : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container shadow-sm'
          }`}
        >
          {t.notifications.tabCivic} ({formatNum(announcements.length)})
        </button>
      </div>

      {/* Content */}
      {activeTab === 'civic' ? (
        loadingNotices ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-surface-container-low animate-pulse"
              />
            ))}
          </div>
        ) : announcements.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl p-8 text-center border border-outline-variant/25 space-y-2">
            <span className="material-symbols-outlined text-primary text-[34px]">
              campaign
            </span>
            <p className="text-sm text-on-surface-variant">
              {t.notifications.empty}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {announcements.map((notice) => (
              <article
                key={notice.id}
                className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/25 flex items-start gap-3.5"
              >
                <div className="w-11 h-11 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined icon-filled">
                    campaign
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-title-lg text-title-lg text-on-surface leading-snug">
                    {notice.title}
                  </h2>
                  <p className="font-body-md text-body-md text-on-surface-variant mt-1 whitespace-pre-line">
                    {notice.description}
                  </p>
                  <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed-variant font-label-sm text-label-sm">
                      {t.notifications.tabCivic}
                    </span>
                    <span className="font-label-sm text-label-sm text-outline">
                      {formatTimestamp(
                        notice.published_at ?? notice.created_at,
                        language
                      )}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-surface-container-low animate-pulse"
            />
          ))}
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-8 text-center border border-outline-variant/25 space-y-2">
          <span className="material-symbols-outlined text-primary text-[34px]">
            notifications_none
          </span>
          <p className="text-sm text-on-surface-variant">
            {t.notifications.empty}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((item) => {
            const visual = getNotificationVisual(item.notification_type);
            return (
              <article
                key={item.id}
                onClick={() => {
                  if (!item.is_read) {
                    void markAsRead(item.id);
                  }
                  if (item.related_complaint_id) {
                    navigate(`/complaints/${item.related_complaint_id}`);
                  }
                }}
                className={`group relative rounded-2xl p-4 shadow-sm hover:shadow-md transition-all duration-200 flex items-start gap-3.5 cursor-pointer border border-outline-variant/20 ${
                  item.is_read
                    ? 'bg-surface-container-low'
                    : 'bg-surface-container-lowest'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${visual.bgClass} ${visual.textClass}`}
                >
                  <span
                    className={`material-symbols-outlined ${
                      !item.is_read ? 'icon-filled' : ''
                    }`}
                  >
                    {visual.icon}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-title-lg text-title-lg text-on-surface leading-snug">
                      {item.title}
                    </h2>
                    {!item.is_read && (
                      <span
                        aria-label="Unread"
                        className="w-2.5 h-2.5 rounded-full bg-primary-container shrink-0 mt-1.5"
                      />
                    )}
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                    {item.message}
                  </p>
                  <div className="flex items-center gap-2 mt-2.5">
                    <span className="font-label-sm text-label-sm text-outline">
                      {formatTimestamp(item.created_at, language)}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default NotificationsPage;
