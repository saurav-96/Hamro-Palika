import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../components/shared/Toast';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  getCategoryAnalytics,
  type CategoryAnalyticsRow,
  type DateRangeFilter,
} from '../../services/adminService';
import { getCategoryMeta, toNepaliDigits } from '../../types/database';

type RangeKey = '30d' | '7d' | '90d' | 'all';

const DONUT_COLORS_LIGHT = ['#1769aa', '#006d3e', '#955700', '#75db9b', '#9dcaff'];
const DONUT_COLORS_DARK = ['#3b82f6', '#34d399', '#f59e42', '#a78bfa', '#60a5ff'];

function getRange(key: RangeKey): DateRangeFilter {
  if (key === 'all') return {};
  const now = new Date();
  const from = new Date(now);
  const days = key === '7d' ? 7 : key === '90d' ? 90 : 30;
  from.setDate(now.getDate() - days);
  return { from: from.toISOString(), to: now.toISOString() };
}

export function CategoryAnalyticsPage(): React.ReactElement {
  const { language, t } = useLanguage();
  const { isDark } = useTheme();
  const { showToast } = useToast();

  const [rangeKey, setRangeKey] = useState<RangeKey>('30d');
  const [rows, setRows] = useState<CategoryAnalyticsRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fmtNum = useCallback(
    (n: number) => (language === 'ne' ? toNepaliDigits(n) : n.toLocaleString()),
    [language]
  );

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await getCategoryAnalytics(getRange(rangeKey));
        setRows(data);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : t.validation.networkError,
          'error'
        );
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [rangeKey, showToast, t.validation.networkError]);

  const summary = useMemo(() => {
    let total = 0;
    let resolved = 0;
    let active = 0;
    for (const r of rows) {
      total += r.total;
      resolved += r.resolved;
      active += r.pending + r.reviewing + r.in_progress;
    }
    const resolutionRate =
      total > 0 ? Math.round((resolved / total) * 1000) / 10 : 0;
    const top = rows[0] && rows[0].total > 0 ? rows[0] : null;
    return { total, resolved, active, resolutionRate, top };
  }, [rows]);

  // Build SVG Donut slices (top 4 categories + Others)
  const donutSlices = useMemo(() => {
    const circumference = 2 * Math.PI * 40; // ~251.33
    if (summary.total === 0) return [];

    const nonZero = rows.filter((r) => r.total > 0);
    const topFour = nonZero.slice(0, 4);
    const restCount = nonZero
      .slice(4)
      .reduce((acc, item) => acc + item.total, 0);

    const palette = isDark ? DONUT_COLORS_DARK : DONUT_COLORS_LIGHT;

    const groups: Array<{ label: string; count: number; color: string }> =
      topFour.map((item, idx) => {
        const meta = getCategoryMeta(item.category);
        return {
          label: language === 'ne' ? meta.labelNe : meta.labelEn,
          count: item.total,
          color: palette[idx],
        };
      });

    if (restCount > 0) {
      groups.push({
        label: language === 'ne' ? 'अन्य वर्गहरू' : 'Other Categories',
        count: restCount,
        color: palette[4],
      });
    }

    let offset = 0;
    return groups.map((g) => {
      const pct = Math.round((g.count / summary.total) * 100);
      const dash = (g.count / summary.total) * circumference;
      const slice = {
        ...g,
        pct,
        dashArray: `${dash.toFixed(2)} ${circumference.toFixed(2)}`,
        dashOffset: -offset,
      };
      offset += dash;
      return slice;
    });
  }, [rows, summary.total, language, isDark]);

  const maxCategoryTotal = Math.max(1, rows[0]?.total ?? 1);

  const filterButtons: Array<{ key: RangeKey; label: string }> = [
    { key: '30d', label: language === 'ne' ? 'पछिल्लो ३० दिन' : 'Last 30 Days' },
    { key: '7d', label: t.adminDashboard.periodLast7Days },
    { key: '90d', label: t.adminDashboard.periodThisQuarter },
    { key: 'all', label: language === 'ne' ? 'सबै समय' : 'All Time' },
  ];

  const topMeta = summary.top ? getCategoryMeta(summary.top.category) : null;

  return (
    <div className="space-y-5">
      {/* Header + Analytics Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-on-surface tracking-tight">
            {t.adminCategories.title}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {language === 'ne'
              ? 'नगरपालिकाका ११ गुनासो वर्गहरूको विस्तृत विश्लेषण'
              : 'Detailed breakdown across all 11 civic complaint categories'}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-surface-container self-start">
          <Link
            to="/admin/analytics/wards"
            className="px-3.5 py-1.5 rounded-lg text-on-surface-variant hover:text-on-surface text-xs font-semibold"
          >
            {t.nav.wards}
          </Link>
          <Link
            to="/admin/analytics/categories"
            className="px-3.5 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
          >
            {t.nav.categories}
          </Link>
        </div>
      </div>

      {/* Filter & Date Range Bar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          {filterButtons.map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => setRangeKey(btn.key)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all active:scale-95 ${
                rangeKey === btn.key
                  ? 'bg-primary-container text-on-primary'
                  : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low text-primary text-xs font-semibold self-start">
          <span className="material-symbols-outlined text-base">
            location_on
          </span>
          {t.common.allWards}
        </span>
      </section>

      {/* Trend Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-on-surface-variant">
              {t.adminDashboard.totalComplaints}
            </span>
            <span className="w-9 h-9 rounded-xl bg-primary-fixed text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-xl">
                analytics
              </span>
            </span>
          </div>
          <div>
            <p className="text-3xl font-bold text-on-surface">
              {loading ? '—' : fmtNum(summary.total)}
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              {language === 'ne' ? 'सबै वर्गहरू' : 'Across 11 categories'}
            </p>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-on-surface-variant">
              {t.adminWards.topCategory}
            </span>
            <span className="w-9 h-9 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center">
              <span className="material-symbols-outlined text-xl">
                {topMeta?.icon ?? 'category'}
              </span>
            </span>
          </div>
          <div>
            <p className="text-lg font-bold text-on-surface truncate">
              {topMeta
                ? language === 'ne'
                  ? topMeta.labelNe
                  : topMeta.labelEn
                : '—'}
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              {summary.top
                ? `${fmtNum(summary.top.total)} (${Math.round((summary.top.total / Math.max(1, summary.total)) * 100)}%)`
                : t.common.noData}
            </p>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-on-surface-variant">
              {t.adminCategories.resolutionRate}
            </span>
            <span className="w-9 h-9 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-xl">
                task_alt
              </span>
            </span>
          </div>
          <div>
            <p className="text-3xl font-bold text-secondary">
              {loading ? '—' : `${summary.resolutionRate}%`}
            </p>
            <p className="text-xs text-secondary mt-1">
              {fmtNum(summary.resolved)} {t.statuses.resolved}
            </p>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-on-surface-variant">
              {language === 'ne' ? 'सक्रिय गुनासो' : 'Active Queue'}
            </span>
            <span className="w-9 h-9 rounded-xl bg-surface-container text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-xl">
                schedule
              </span>
            </span>
          </div>
          <div>
            <p className="text-3xl font-bold text-on-surface">
              {loading ? '—' : fmtNum(summary.active)}
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              {language === 'ne'
                ? 'विचाराधीन / प्रगतिमा'
                : 'Pending, Reviewing & In Progress'}
            </p>
          </div>
        </div>
      </section>

      {/* Charts Bento Grid: SVG Donut Chart + Category Breakdown Bars */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* SVG Donut Chart */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-5 ambient-card flex flex-col justify-between">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-on-surface">
                {t.adminCategories.categoryShare}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {language === 'ne'
                  ? 'वर्ग अनुसार गुनासो वितरण'
                  : 'Complaint distribution by category'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-surface-container-low text-primary text-[11px] font-semibold">
              {fmtNum(summary.total)} {t.common.all}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-2">
            <div className="relative w-48 h-48 shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                {donutSlices.length === 0 ? (
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke="#e6eeff"
                    strokeWidth="16"
                  />
                ) : (
                  donutSlices.map((slice, idx) => (
                    <circle
                      key={idx}
                      cx="50"
                      cy="50"
                      r="40"
                      fill="transparent"
                      stroke={slice.color}
                      strokeWidth="16"
                      strokeDasharray={slice.dashArray}
                      strokeDashoffset={slice.dashOffset}
                    />
                  ))
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-on-surface">
                  {fmtNum(summary.total)}
                </span>
                <span className="text-[11px] font-medium text-on-surface-variant">
                  {t.nav.complaints}
                </span>
              </div>
            </div>

            <div className="w-full space-y-2.5">
              {donutSlices.length === 0 ? (
                <p className="text-xs text-on-surface-variant text-center">
                  {t.common.noData}
                </p>
              ) : (
                donutSlices.map((slice, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="text-on-surface truncate">
                        {slice.label}
                      </span>
                    </div>
                    <span className="font-semibold text-on-surface ml-2 shrink-0">
                      {slice.pct}%
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Most Frequently Reported Categories */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-5 ambient-card flex flex-col justify-between">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-on-surface">
                {t.adminCategories.mostReported}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {language === 'ne'
                  ? 'सबै ११ वर्गहरूको तुलनात्मक विवरण'
                  : 'Comparative volume & resolution across all 11 categories'}
              </p>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant">
              bar_chart
            </span>
          </div>

          <div className="space-y-3.5">
            {rows.map((row) => {
              const meta = getCategoryMeta(row.category);
              const widthPct =
                row.total > 0
                  ? Math.max(4, Math.round((row.total / maxCategoryTotal) * 100))
                  : 0;
              return (
                <div key={row.category} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`material-symbols-outlined text-lg ${meta.colorClass}`}
                      >
                        {meta.icon}
                      </span>
                      <span className="text-xs font-semibold text-on-surface truncate">
                        {language === 'ne' ? meta.labelNe : meta.labelEn}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-secondary font-semibold">
                        {row.resolutionRate}% {t.statuses.resolved}
                      </span>
                      <span className="text-xs font-bold text-primary">
                        {fmtNum(row.total)}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-surface-container-low rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-container rounded-full transition-all duration-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

export default CategoryAnalyticsPage;
