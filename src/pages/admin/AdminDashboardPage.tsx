import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { useToast } from '../../components/shared/Toast';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  getAdminDashboardStats,
  getAllComplaints,
  getCitizens,
  type AdminDashboardStats,
  type DateRangeFilter,
} from '../../services/adminService';
import {
  getCategoryMeta,
  toNepaliDigits,
  type Complaint,
  type Profile,
} from '../../types/database';

type PeriodKey = 'month' | '7d' | 'quarter' | 'year' | 'all';

function getDateRangeForPeriod(period: PeriodKey): DateRangeFilter {
  const now = new Date();
  if (period === 'all') return {};

  const from = new Date(now);
  if (period === '7d') {
    from.setDate(now.getDate() - 7);
  } else if (period === 'month') {
    from.setDate(1);
    from.setHours(0, 0, 0, 0);
  } else if (period === 'quarter') {
    const qMonth = Math.floor(now.getMonth() / 3) * 3;
    from.setMonth(qMonth, 1);
    from.setHours(0, 0, 0, 0);
  } else if (period === 'year') {
    from.setMonth(0, 1);
    from.setHours(0, 0, 0, 0);
  }
  return { from: from.toISOString(), to: now.toISOString() };
}

function formatRelativeTime(iso: string, language: 'ne' | 'en'): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) {
    return language === 'ne'
      ? `${toNepaliDigits(mins)} मिनेट अघि`
      : `${mins}m ago`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return language === 'ne'
      ? `${toNepaliDigits(hours)} घण्टा अघि`
      : `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  return language === 'ne'
    ? `${toNepaliDigits(days)} दिन अघि`
    : `${days}d ago`;
}

export function AdminDashboardPage(): React.ReactElement {
  const { profile } = useAuth();
  const { language, t } = useLanguage();
  const { isDark } = useTheme();
  const { wardOptions } = useAppSettings();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const isSuperAdmin = profile?.role === 'super_admin';

  const [period, setPeriod] = useState<PeriodKey>('month');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<AdminDashboardStats>({
    total: 0,
    pending: 0,
    reviewing: 0,
    in_progress: 0,
    resolved: 0,
    rejected: 0,
    resolutionRate: 0,
    byCategory: [],
    byWard: [],
    recentComplaints: [],
  });
  const [totalCitizens, setTotalCitizens] = useState(0);
  const [recentCitizens, setRecentCitizens] = useState<Profile[]>([]);
  const [periodComplaints, setPeriodComplaints] = useState<Complaint[]>([]);

  const fmtNum = useCallback(
    (n: number) => (language === 'ne' ? toNepaliDigits(n) : n.toLocaleString()),
    [language]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const range = getDateRangeForPeriod(period);
      const [dashStats, citizensRes, complaintsRes] = await Promise.all([
        getAdminDashboardStats(range),
        getCitizens({ limit: 5 }),
        getAllComplaints({
          dateFrom: range.from,
          dateTo: range.to,
          limit: 500,
        }),
      ]);

      setStats(dashStats);
      setTotalCitizens(citizensRes.count);
      setRecentCitizens(citizensRes.citizens);
      setPeriodComplaints(complaintsRes.complaints);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [period, showToast, t.validation.networkError]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const periodOptions: Array<{ key: PeriodKey; label: string }> = [
    { key: 'month', label: t.adminDashboard.periodThisMonth },
    { key: '7d', label: t.adminDashboard.periodLast7Days },
    { key: 'quarter', label: t.adminDashboard.periodThisQuarter },
    { key: 'year', label: t.adminDashboard.periodThisYear },
    {
      key: 'all',
      label: language === 'ne' ? 'सबै समय' : 'All Time',
    },
  ];

  const currentPeriodLabel =
    periodOptions.find((p) => p.key === period)?.label ??
    t.adminDashboard.periodThisMonth;

  const cyclePeriod = () => {
    const idx = periodOptions.findIndex((p) => p.key === period);
    const next = periodOptions[(idx + 1) % periodOptions.length];
    setPeriod(next.key);
  };

  // Compute CSS conic-gradient for Status Distribution donut chart
  const donutBackground = useMemo(() => {
    if (stats.total === 0) {
      return isDark
        ? 'conic-gradient(rgba(38, 49, 74, 0.85) 0% 100%)'
        : 'conic-gradient(#e6eeff 0% 100%)';
    }
    const total = stats.total;
    const pResolved = (stats.resolved / total) * 100;
    const pProgress = (stats.in_progress / total) * 100;
    const pPending = (stats.pending / total) * 100;
    const pReviewing = (stats.reviewing / total) * 100;

    const s1 = pResolved;
    const s2 = s1 + pProgress;
    const s3 = s2 + pPending;
    const s4 = s3 + pReviewing;

    if (isDark) {
      return `conic-gradient(
        #34d399 0% ${s1.toFixed(1)}%,
        #3b82f6 ${s1.toFixed(1)}% ${s2.toFixed(1)}%,
        #f59e42 ${s2.toFixed(1)}% ${s3.toFixed(1)}%,
        #a78bfa ${s3.toFixed(1)}% ${s4.toFixed(1)}%,
        #fb7185 ${s4.toFixed(1)}% 100%
      )`;
    }

    return `conic-gradient(
      #006d3e 0% ${s1.toFixed(1)}%,
      #0261a2 ${s1.toFixed(1)}% ${s2.toFixed(1)}%,
      #734200 ${s2.toFixed(1)}% ${s3.toFixed(1)}%,
      #955700 ${s3.toFixed(1)}% ${s4.toFixed(1)}%,
      #ba1a1a ${s4.toFixed(1)}% 100%
    )`;
  }, [stats, isDark]);

  // Top ward calculation
  const wardCountsMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const w of stats.byWard) {
      m.set(w.wardNumber, w.count);
    }
    return m;
  }, [stats.byWard]);

  const topWard = useMemo(() => {
    let bestWard = 1;
    let bestCount = 0;
    for (const [w, c] of wardCountsMap.entries()) {
      if (c > bestCount) {
        bestCount = c;
        bestWard = w;
      }
    }
    return { wardNumber: bestWard, count: bestCount };
  }, [wardCountsMap]);

  // Weekly submission trend buckets (4 buckets across the selected period)
  const weeklyBuckets = useMemo(() => {
    const buckets = [0, 0, 0, 0];
    if (periodComplaints.length === 0) return buckets;

    const now = Date.now();
    const spanDays = period === '7d' ? 7 : period === 'year' ? 365 : 28;
    const bucketMs = (spanDays * 24 * 60 * 60 * 1000) / 4;

    for (const c of periodComplaints) {
      const ageMs = Math.max(0, now - new Date(c.created_at).getTime());
      const reverseIdx = Math.min(3, Math.floor(ageMs / bucketMs));
      const idx = 3 - reverseIdx;
      buckets[idx] += 1;
    }
    return buckets;
  }, [periodComplaints, period]);

  const maxBucket = Math.max(1, ...weeklyBuckets);

  const categoryBarColors = [
    'bg-primary-container',
    'bg-surface-tint',
    'bg-secondary',
    'bg-tertiary-container',
    'bg-outline',
  ];

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Status Banner */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-on-background tracking-tight">
            {t.adminDashboard.title}
          </h2>
          <p className="text-sm text-on-surface-variant mt-0.5">
            {language === 'ne'
              ? `${t.app.municipality} का वडा १–${toNepaliDigits(wardOptions.length)} को वास्तविक-समय प्रशासनिक विवरण`
              : `Real-time governance metrics for ${t.app.municipality} across Wards 1–${wardOptions.length}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={cyclePeriod}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container text-primary text-xs font-semibold hover:bg-surface-container-high transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-[16px]">
              calendar_month
            </span>
            <span>{currentPeriodLabel}</span>
            <span className="material-symbols-outlined text-[16px]">
              expand_more
            </span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary-container text-on-secondary-fixed-variant text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
            {language === 'ne'
              ? `${toNepaliDigits(wardOptions.length)} वडा सक्रिय`
              : `System Healthy • ${wardOptions.length} Wards Online`}
          </span>
        </div>
      </section>

      {/* 1) KPI Statistics Grid */}
      <section
        aria-label="Key Performance Indicators"
        className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3"
      >
        {/* Total Citizens */}
        <div className="col-span-2 sm:col-span-2 lg:col-span-1 bg-surface-container-lowest rounded-xl p-4 ambient-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-lg bg-primary-fixed text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                groups
              </span>
            </span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-on-surface">
              {loading ? '—' : fmtNum(totalCitizens)}
            </p>
            <p className="text-xs font-semibold text-on-surface-variant">
              {t.adminDashboard.totalCitizens}
            </p>
          </div>
        </div>

        {/* Total Complaints */}
        <div className="admin-kpi-featured col-span-2 sm:col-span-2 lg:col-span-1 bg-primary-container text-on-primary rounded-xl p-4 ambient-card flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="w-9 h-9 rounded-lg bg-surface-container-lowest/20 dark:bg-primary/20 text-on-primary dark:text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">
                assignment
              </span>
            </span>
            <span className="text-[11px] font-medium bg-surface-container-lowest/20 dark:bg-primary/15 dark:text-primary dark:border dark:border-primary/25 px-2 py-0.5 rounded-full truncate max-w-[92px]">
              {currentPeriodLabel}
            </span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-on-primary dark:text-on-surface">
              {loading ? '—' : fmtNum(stats.total)}
            </p>
            <p className="text-xs font-semibold text-on-primary-container dark:text-on-surface-variant">
              {t.adminDashboard.totalComplaints}
            </p>
          </div>
        </div>

        {/* Pending */}
        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 rounded-lg bg-tertiary-fixed text-tertiary flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">
                hourglass_top
              </span>
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xl font-bold text-on-surface">
              {loading ? '—' : fmtNum(stats.pending)}
            </p>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.statuses.pending}
            </p>
          </div>
        </div>

        {/* Reviewing */}
        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 rounded-lg bg-surface-container text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">
                fact_check
              </span>
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xl font-bold text-on-surface">
              {loading ? '—' : fmtNum(stats.reviewing)}
            </p>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.statuses.reviewing}
            </p>
          </div>
        </div>

        {/* In Progress */}
        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 rounded-lg bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">
                engineering
              </span>
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xl font-bold text-on-surface">
              {loading ? '—' : fmtNum(stats.in_progress)}
            </p>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.statuses.in_progress}
            </p>
          </div>
        </div>

        {/* Resolved */}
        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 rounded-lg bg-secondary-container text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">
                check_circle
              </span>
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xl font-bold text-secondary">
              {loading ? '—' : fmtNum(stats.resolved)}
            </p>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.statuses.resolved}
            </p>
          </div>
        </div>

        {/* Rejected */}
        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 rounded-lg bg-error-container text-error flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">
                cancel
              </span>
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xl font-bold text-error">
              {loading ? '—' : fmtNum(stats.rejected)}
            </p>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.statuses.rejected}
            </p>
          </div>
        </div>
      </section>

      {/* 2) Data Visualization Bento Grid */}
      <section
        aria-label="Analytics and Visualizations"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4"
      >
        {/* Complaints by Category (Bar Chart) */}
        <div className="lg:col-span-6 bg-surface-container-lowest rounded-xl p-5 ambient-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-on-surface">
                {t.adminDashboard.byCategory}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {language === 'ne'
                  ? 'नगरपालिकाका विभागहरू अनुसार वितरण'
                  : 'Distribution across municipal departments'}
              </p>
            </div>
            <Link
              to="/admin/analytics/categories"
              className="w-9 h-9 rounded-lg bg-surface-container-low text-primary flex items-center justify-center hover:bg-surface-container"
              title={t.adminCategories.title}
            >
              <span className="material-symbols-outlined">bar_chart</span>
            </Link>
          </div>

          {stats.byCategory.length === 0 ? (
            <div className="py-10 text-center text-xs text-on-surface-variant">
              {t.common.noData}
            </div>
          ) : (
            <div className="space-y-3.5">
              {stats.byCategory.slice(0, 5).map((item, idx) => {
                const meta = getCategoryMeta(item.category);
                const pct =
                  stats.total > 0
                    ? Math.round((item.count / stats.total) * 1000) / 10
                    : 0;
                const barColor =
                  categoryBarColors[idx % categoryBarColors.length];
                return (
                  <div key={item.category}>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-on-surface">
                        {t.categories[item.category] ?? (language === 'ne' ? meta.labelNe : meta.labelEn)}
                      </span>
                      <span className="text-primary">
                        {fmtNum(item.count)} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-surface-container rounded-full overflow-hidden">
                      <div
                        className={`h-full ${barColor} dark-glow-bar-h rounded-full transition-all duration-500`}
                        style={{ width: `${Math.max(pct, 2)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Status Distribution (CSS Donut Chart) */}
        <div className="lg:col-span-6 bg-surface-container-lowest rounded-xl p-5 ambient-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-on-surface">
                {t.adminDashboard.statusDistribution}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {fmtNum(stats.total)}{' '}
                {language === 'ne' ? 'जम्मा गुनासोहरू' : 'total reports'}
              </p>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant">
              donut_large
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div
              className="dark-glow-ring relative w-36 h-36 rounded-full shrink-0 flex items-center justify-center transition-all duration-500"
              style={{ background: donutBackground }}
            >
              <div className="w-[112px] h-[112px] rounded-full bg-surface-container-lowest dark:bg-[#080d1b] flex flex-col items-center justify-center shadow-sm">
                <span className="text-xl font-bold text-on-surface">
                  {Math.round(stats.resolutionRate)}%
                </span>
                <span className="text-[11px] font-medium text-secondary">
                  {t.statuses.resolved}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-1 gap-2.5 w-full">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-secondary" />
                  {t.statuses.resolved}
                </span>
                <span className="text-on-surface">{fmtNum(stats.resolved)}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-surface-tint" />
                  {t.statuses.in_progress}
                </span>
                <span className="text-on-surface">
                  {fmtNum(stats.in_progress)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-tertiary" />
                  {t.statuses.pending}
                </span>
                <span className="text-on-surface">{fmtNum(stats.pending)}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-tertiary-container" />
                  {t.statuses.reviewing}
                </span>
                <span className="text-on-surface">
                  {fmtNum(stats.reviewing)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-error" />
                  {t.statuses.rejected}
                </span>
                <span className="text-on-surface">{fmtNum(stats.rejected)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Complaints by Ward (1-19) Summary */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl p-5 ambient-card">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div>
              <h3 className="text-base font-semibold text-on-surface">
                {t.adminDashboard.byWard}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {language === 'ne'
                  ? 'सबै वडाहरूमा सक्रिय गुनासो घनत्व'
                  : 'Active issue density across all wards'}
              </p>
            </div>
            {topWard.count > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-surface-container text-primary text-[11px] font-semibold shrink-0">
                Top: {language === 'ne' ? `वडा नं. ${toNepaliDigits(topWard.wardNumber)}` : `Ward No. ${topWard.wardNumber}`} ({fmtNum(topWard.count)})
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {wardOptions.map((w) => {
              const count = wardCountsMap.get(w.wardNumber) ?? 0;
              const isHigh = topWard.count > 0 && count >= topWard.count * 0.75;
              return (
                <button
                  key={w.wardNumber}
                  type="button"
                  onClick={() =>
                    navigate(`/admin/complaints?ward=${w.wardNumber}`)
                  }
                  className={`rounded-lg p-2 text-center transition-colors ${
                    isHigh
                      ? 'bg-primary-fixed hover:bg-primary-fixed-dim'
                      : 'bg-surface-container-low hover:bg-surface-container'
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      isHigh ? 'text-primary' : 'text-on-surface-variant'
                    }`}
                  >
                    W{w.wardNumber}
                  </p>
                  <p
                    className={`text-sm font-bold ${
                      isHigh ? 'text-primary' : 'text-on-surface'
                    }`}
                  >
                    {fmtNum(count)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Submission Trends */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-5 ambient-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-on-surface">
                {t.adminDashboard.submissionTrends}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {currentPeriodLabel}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-fixed text-primary text-[11px] font-semibold">
              <span className="material-symbols-outlined text-[14px]">
                trending_up
              </span>
              {fmtNum(stats.total)}{' '}
              {language === 'ne' ? 'दर्ता' : 'total'}
            </span>
          </div>

          <div className="flex items-end justify-around gap-3 h-40 pt-3 px-2">
            {weeklyBuckets.map((val, idx) => {
              const heightPct = val > 0 ? Math.max(16, Math.round((val / maxBucket) * 100)) : 8;
              const isPeak = val > 0 && val === maxBucket;
              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                >
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      isPeak
                        ? 'text-primary bg-primary-fixed/80'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {fmtNum(val)}
                  </span>
                  <div className="w-3.5 sm:w-4 h-24 rounded-full bg-surface-container/60 dark:bg-white/[0.05] flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-full transition-all duration-500 ${
                        val > 0
                          ? isPeak
                            ? 'bg-primary-container dark-glow-bar-v'
                            : 'bg-primary-fixed-dim dark-glow-bar-v opacity-80'
                          : 'bg-surface-container-high dark:bg-white/[0.08]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      isPeak ? 'text-primary font-bold' : 'text-on-surface-variant'
                    }`}
                  >
                    {language === 'ne' ? `हप्ता ${toNepaliDigits(idx + 1)}` : `Wk ${idx + 1}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3) Quick Management Actions & Recent Complaints */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Quick Management Actions + Recent Registrations */}
        <div className="lg:col-span-4 space-y-4">
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-on-surface">
              {t.adminDashboard.quickActions}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/admin/announcements"
                className="bg-surface-container-lowest rounded-xl p-4 ambient-card text-left hover:bg-surface-container-low transition-all duration-150 active:scale-95"
              >
                <span className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center mb-3">
                  <span className="material-symbols-outlined">campaign</span>
                </span>
                <p className="text-sm font-semibold text-on-surface">
                  {t.adminDashboard.broadcastNotice}
                </p>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {language === 'ne' ? 'वडा सूचना पठाउनुहोस्' : 'Send ward-wide alert'}
                </p>
              </Link>

              <Link
                to={
                  isSuperAdmin
                    ? '/admin/staff?action=promote'
                    : '/admin/complaints?status=pending'
                }
                className="bg-surface-container-lowest rounded-xl p-4 ambient-card text-left hover:bg-surface-container-low transition-all duration-150 active:scale-95"
              >
                <span className="w-10 h-10 rounded-xl bg-secondary-container text-secondary flex items-center justify-center mb-3">
                  <span className="material-symbols-outlined">person_add</span>
                </span>
                <p className="text-sm font-semibold text-on-surface">
                  {t.adminDashboard.assignOfficer}
                </p>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {isSuperAdmin
                    ? language === 'ne'
                      ? 'प्रयोगकर्तालाई एडमिन/अधिकृत बनाउनुहोस्'
                      : 'Promote users & manage officers'
                    : language === 'ne'
                      ? 'विचाराधीन कार्य तोक्नुहोस्'
                      : 'Route pending tasks'}
                </p>
              </Link>

              <Link
                to="/admin/reports"
                className="bg-surface-container-lowest rounded-xl p-4 ambient-card text-left hover:bg-surface-container-low transition-all duration-150 active:scale-95"
              >
                <span className="w-10 h-10 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center mb-3">
                  <span className="material-symbols-outlined">download</span>
                </span>
                <p className="text-sm font-semibold text-on-surface">
                  {t.adminDashboard.exportReport}
                </p>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {language === 'ne' ? 'PDF / Excel / CSV' : 'Monthly CSV / PDF'}
                </p>
              </Link>

              <Link
                to="/admin/analytics/wards"
                className="bg-surface-container-lowest rounded-xl p-4 ambient-card text-left hover:bg-surface-container-low transition-all duration-150 active:scale-95"
              >
                <span className="w-10 h-10 rounded-xl bg-surface-container text-primary flex items-center justify-center mb-3">
                  <span className="material-symbols-outlined">map</span>
                </span>
                <p className="text-sm font-semibold text-on-surface">
                  {t.adminDashboard.wardDirectory}
                </p>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {language === 'ne'
                    ? `${toNepaliDigits(wardOptions.length)} वडा विश्लेषण`
                    : `Analyze ${wardOptions.length} wards`}
                </p>
              </Link>
            </div>
          </div>

          {/* Recent Citizen Registrations */}
          <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-on-surface">
                {language === 'ne'
                  ? 'नयाँ नागरिक दर्ता'
                  : 'Recent Registrations'}
              </h4>
              <Link
                to="/admin/citizens"
                className="text-xs font-semibold text-primary hover:underline"
              >
                {t.common.all}
              </Link>
            </div>
            {recentCitizens.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-3 text-center">
                {t.common.noData}
              </p>
            ) : (
              <div className="space-y-2.5">
                {recentCitizens.slice(0, 4).map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-primary-fixed text-primary font-bold flex items-center justify-center shrink-0">
                        {c.full_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-on-surface truncate">
                          {c.full_name}
                        </p>
                        <p className="text-[11px] text-on-surface-variant truncate">
                          {c.ward_number
                            ? language === 'ne'
                              ? `वडा नं. ${toNepaliDigits(c.ward_number)}`
                              : `Ward No. ${c.ward_number}`
                            : c.email}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] text-outline shrink-0">
                      {formatRelativeTime(c.created_at, language)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Complaints */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-on-surface">
              {t.adminDashboard.recentComplaints}
            </h3>
            <Link
              to="/admin/complaints"
              className="text-xs font-semibold text-primary hover:underline"
            >
              {language === 'ne'
                ? `सबै हेर्नुहोस् (${fmtNum(stats.total)})`
                : `View All (${fmtNum(stats.total)})`}
            </Link>
          </div>

          {stats.recentComplaints.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-xl p-8 ambient-card text-center text-sm text-on-surface-variant">
              {t.common.noData}
            </div>
          ) : (
            <div className="space-y-3">
              {stats.recentComplaints.slice(0, 5).map((complaint) => {
                const cat = getCategoryMeta(complaint.category);
                return (
                  <div
                    key={complaint.id}
                    className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={complaint.status} size="sm" />
                        <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-medium">
                          {language === 'ne'
                            ? `वडा नं. ${toNepaliDigits(complaint.ward_number)}`
                            : `Ward No. ${complaint.ward_number}`}
                          {complaint.address ? ` • ${complaint.address}` : ''}
                        </span>
                        <span className="text-[11px] text-outline">
                          {formatRelativeTime(complaint.created_at, language)}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-on-surface truncate">
                        {t.categories[complaint.category] ?? (language === 'ne' ? cat.labelNe : cat.labelEn)} —{' '}
                        {complaint.description}
                      </h4>
                      <p className="text-xs text-on-surface-variant font-mono">
                        #{complaint.reference_number}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/admin/complaints/${complaint.id}`}
                        className="px-3.5 py-2 rounded-xl bg-primary-container text-on-primary text-xs font-semibold hover:opacity-90 transition-all active:scale-95"
                      >
                        {t.common.manage}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default AdminDashboardPage;
