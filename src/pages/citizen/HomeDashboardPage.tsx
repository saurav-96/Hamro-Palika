import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { getMyComplaints } from '../../services/complaintService';
import { getPublishedAnnouncements } from '../../services/notificationService';
import { CategoryIcon } from '../../components/shared/CategoryIcon';
import { StatusBadge } from '../../components/shared/StatusBadge';
import {
  getCategoryMeta,
  toNepaliDigits,
  type Announcement,
  type Complaint,
} from '../../types/database';

function formatDisplayDate(iso: string, language: 'ne' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(language === 'ne' ? 'ne-NP' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function HomeDashboardPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const { language, t } = useLanguage();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadDashboardData = async () => {
      if (!user) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [myComplaints, publishedNotices] = await Promise.all([
          getMyComplaints(user.id),
          getPublishedAnnouncements(profile?.ward_number),
        ]);
        if (!active) return;
        setComplaints(myComplaints);
        setAnnouncements(publishedNotices.slice(0, 3));
      } catch (err) {
        console.error('[HomeDashboardPage] Failed to load dashboard:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadDashboardData();
    return () => {
      active = false;
    };
  }, [user, profile?.ward_number]);

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter(
      (c) =>
        c.status === 'pending' ||
        c.status === 'reviewing' ||
        c.status === 'in_progress'
    ).length;
    const resolved = complaints.filter((c) => c.status === 'resolved').length;
    return { total, pending, resolved };
  }, [complaints]);

  const recentComplaints = useMemo(() => complaints.slice(0, 4), [complaints]);

  const formatNum = (n: number) =>
    language === 'ne' ? toNepaliDigits(n) : String(n);

  const wardBadgeText = profile?.ward_number
    ? `${t.app.municipality} • ${t.common.ward} ${formatNum(profile.ward_number)}`
    : t.app.municipality;

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Banner */}
      <section className="citizen-hero-card relative overflow-hidden rounded-2xl bg-primary-container text-on-primary shadow-md">
        <div className="citizen-hero-gradient absolute inset-0 bg-gradient-to-br from-primary via-primary-container/95 to-secondary/85 transition-opacity duration-300" />
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-surface-container-lowest/10 dark:bg-primary/20 dark:blur-2xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-16 w-40 h-40 rounded-full bg-secondary-container/15 dark:bg-tertiary/15 dark:blur-2xl pointer-events-none" />

        {/* Luminous Obsidian Wave Accent (Dark Mode Only) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 120"
          preserveAspectRatio="none"
          className="hidden dark:block absolute inset-x-0 bottom-0 w-full h-24 pointer-events-none opacity-80"
        >
          <defs>
            <linearGradient id="hpHeroWaveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.05" />
              <stop offset="35%" stopColor="#60a5ff" stopOpacity="0.95" />
              <stop offset="72%" stopColor="#818cf8" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#f59e42" stopOpacity="0.5" />
            </linearGradient>
            <linearGradient id="hpHeroWaveFill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
            <filter id="hpWaveGlow" x="-10%" y="-40%" width="120%" height="180%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path
            d="M0,96 C80,88 125,102 195,78 C265,54 315,74 395,46 C460,24 525,52 600,20 L600,120 L0,120 Z"
            fill="url(#hpHeroWaveFill)"
          />
          <path
            d="M0,96 C80,88 125,102 195,78 C265,54 315,74 395,46 C460,24 525,52 600,20"
            fill="none"
            stroke="url(#hpHeroWaveStroke)"
            strokeWidth="2.4"
            filter="url(#hpWaveGlow)"
          />
          <circle cx="195" cy="78" r="3" fill="#93c5fd" filter="url(#hpWaveGlow)" />
          <circle cx="395" cy="46" r="3.5" fill="#60a5ff" filter="url(#hpWaveGlow)" />
        </svg>

        <div className="relative z-10 p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-lowest/20 dark:bg-primary/15 dark:border dark:border-primary/30 backdrop-blur-sm text-on-primary dark:text-primary font-label-sm text-label-sm">
              <span className="material-symbols-outlined text-[16px]">
                water
              </span>
              <span>{wardBadgeText}</span>
            </div>
            <h1 className="font-title-lg text-headline-lg md:text-display-lg text-on-primary dark:text-on-surface leading-snug">
              {t.citizenHome.heroSubtitle}
            </h1>
            <p className="font-body-md text-body-md text-on-primary-container dark:text-on-surface-variant">
              {t.app.tagline}
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => navigate('/submit')}
              className="citizen-hero-cta w-full md:w-auto min-h-[48px] px-6 py-3.5 rounded-xl bg-surface-container-lowest text-primary hover:bg-primary-fixed dark:bg-primary-container dark:text-white dark:hover:brightness-110 font-label-lg text-label-lg shadow-md flex items-center justify-center gap-2.5 transition-all duration-200 active:scale-95"
            >
              <span className="material-symbols-outlined icon-filled">
                add_circle
              </span>
              <span>{t.citizenHome.submitCta}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3 Summary Stat Cards (Real Supabase Data) */}
      <section
        aria-label="My Complaint Summary"
        className="grid grid-cols-3 gap-3 md:gap-4"
      >
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/30 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="w-9 h-9 rounded-lg bg-primary-fixed text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                folder_open
              </span>
            </span>
          </div>
          <div>
            <p className="font-display-lg text-headline-lg md:text-display-lg text-on-surface">
              {loading ? '—' : formatNum(stats.total)}
            </p>
            <p className="font-title-md text-body-sm md:text-title-md text-on-surface-variant mt-0.5">
              {t.citizenHome.totalComplaints}
            </p>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/30 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="w-9 h-9 rounded-lg bg-tertiary-fixed text-on-tertiary-fixed-variant flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                hourglass_top
              </span>
            </span>
          </div>
          <div>
            <p className="font-display-lg text-headline-lg md:text-display-lg text-tertiary">
              {loading ? '—' : formatNum(stats.pending)}
            </p>
            <p className="font-title-md text-body-sm md:text-title-md text-on-surface-variant mt-0.5">
              {t.citizenHome.pendingComplaints}
            </p>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/30 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="w-9 h-9 rounded-lg bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <span className="material-symbols-outlined icon-filled text-[20px]">
                check_circle
              </span>
            </span>
          </div>
          <div>
            <p className="font-display-lg text-headline-lg md:text-display-lg text-secondary">
              {loading ? '—' : formatNum(stats.resolved)}
            </p>
            <p className="font-title-md text-body-sm md:text-title-md text-on-surface-variant mt-0.5">
              {t.citizenHome.resolvedComplaints}
            </p>
          </div>
        </div>
      </section>

      {/* 4 Quick Access Icon Cards */}
      <section aria-label={t.citizenHome.quickAccess} className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">
            {t.citizenHome.quickAccess}
          </h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          <button
            type="button"
            onClick={() => navigate('/submit')}
            className="bg-surface-container-lowest hover:bg-surface-container-low rounded-xl p-4 shadow-sm border border-outline-variant/30 flex flex-col items-start gap-3 text-left transition-all duration-200 active:scale-95"
          >
            <div className="w-11 h-11 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center">
              <span className="material-symbols-outlined">edit_document</span>
            </div>
            <div>
              <p className="font-title-md text-title-md text-on-surface">
                {t.citizenHome.quickSubmit}
              </p>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {t.nav.submit}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/complaints')}
            className="bg-surface-container-lowest hover:bg-surface-container-low rounded-xl p-4 shadow-sm border border-outline-variant/30 flex flex-col items-start gap-3 text-left transition-all duration-200 active:scale-95"
          >
            <div className="w-11 h-11 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <span className="material-symbols-outlined">assignment</span>
            </div>
            <div>
              <p className="font-title-md text-title-md text-on-surface">
                {t.citizenHome.quickMyComplaints}
              </p>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {formatNum(stats.total)} {t.nav.complaints}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/alerts')}
            className="bg-surface-container-lowest hover:bg-surface-container-low rounded-xl p-4 shadow-sm border border-outline-variant/30 flex flex-col items-start gap-3 text-left transition-all duration-200 active:scale-95"
          >
            <div className="relative w-11 h-11 rounded-xl bg-tertiary-fixed text-on-tertiary-fixed-variant flex items-center justify-center">
              <span className="material-symbols-outlined">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </div>
            <div>
              <p className="font-title-md text-title-md text-on-surface">
                {t.citizenHome.quickNotifications}
              </p>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {unreadCount > 0
                  ? `${formatNum(unreadCount)} ${t.notifications.tabUnread}`
                  : t.nav.alerts}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="bg-surface-container-lowest hover:bg-surface-container-low rounded-xl p-4 shadow-sm border border-outline-variant/30 flex flex-col items-start gap-3 text-left transition-all duration-200 active:scale-95"
          >
            <div className="w-11 h-11 rounded-xl bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center">
              <span className="material-symbols-outlined">person</span>
            </div>
            <div>
              <p className="font-title-md text-title-md text-on-surface">
                {t.citizenHome.quickProfile}
              </p>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {t.nav.settings}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Published Civic Announcements */}
      {announcements.length > 0 && (
        <section aria-label={t.notifications.tabCivic} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">
              {t.notifications.tabCivic}
            </h2>
            <Link
              to="/alerts"
              className="font-label-lg text-label-lg text-primary hover:underline"
            >
              {t.common.all}
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {announcements.map((notice) => (
              <article
                key={notice.id}
                className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-primary/15 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-label-sm">
                      <span className="material-symbols-outlined text-[14px]">
                        campaign
                      </span>
                      <span>{t.nav.announcements}</span>
                    </span>
                    <span className="text-[11px] text-on-surface-variant">
                      {formatDisplayDate(
                        notice.published_at ?? notice.created_at,
                        language
                      )}
                    </span>
                  </div>
                  <h3 className="font-title-md text-title-md text-on-surface line-clamp-2">
                    {notice.title}
                  </h3>
                  <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-2">
                    {notice.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Recent Activity */}
      <section aria-label={t.citizenHome.recentActivity} className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">
            {t.citizenHome.recentActivity}
          </h2>
          {complaints.length > 0 && (
            <Link
              to="/complaints"
              className="font-label-lg text-label-lg text-primary hover:underline"
            >
              {t.common.all}
            </Link>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-44 rounded-xl bg-surface-container-low animate-pulse"
              />
            ))}
          </div>
        ) : recentComplaints.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-xl p-8 text-center border border-outline-variant/30 space-y-3">
            <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center mx-auto text-primary">
              <span className="material-symbols-outlined text-[26px]">
                inbox
              </span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant">
              {t.citizenHome.noRecentComplaints}
            </p>
            <button
              type="button"
              onClick={() => navigate('/submit')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-label-md text-label-md hover:bg-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">
                add_circle
              </span>
              <span>{t.citizenHome.submitCta}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentComplaints.map((complaint) => {
              const catMeta = getCategoryMeta(complaint.category);
              const catLabel =
                language === 'ne' ? catMeta.labelNe : catMeta.labelEn;

              return (
                <article
                  key={complaint.id}
                  className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/30 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <CategoryIcon
                        category={complaint.category}
                        size="sm"
                        showLabel
                      />
                      <StatusBadge
                        status={complaint.status}
                        size="sm"
                        showIcon={false}
                      />
                    </div>

                    <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                      <span className="font-mono">
                        {complaint.reference_number}
                      </span>
                      <span>•</span>
                      <span>
                        {t.common.ward} {formatNum(complaint.ward_number)}
                      </span>
                    </div>

                    <h3 className="font-title-md text-title-md text-on-surface line-clamp-1">
                      {catLabel}
                      {complaint.address ? ` — ${complaint.address}` : ''}
                    </h3>
                    <p className="font-body-md text-body-md text-on-surface-variant line-clamp-2">
                      {complaint.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-outline-variant/30">
                    <div className="flex items-center gap-1.5 text-on-surface-variant font-label-sm text-label-sm">
                      <span className="material-symbols-outlined text-[16px]">
                        calendar_today
                      </span>
                      <span>
                        {formatDisplayDate(complaint.created_at, language)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/complaints/${complaint.id}`)}
                      className="px-4 py-2 rounded-xl bg-primary-fixed text-on-primary-fixed-variant hover:bg-primary-container hover:text-on-primary-container font-label-md text-label-md transition-all duration-200 active:scale-95"
                    >
                      {t.common.viewDetails}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default HomeDashboardPage;
