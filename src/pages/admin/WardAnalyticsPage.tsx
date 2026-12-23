import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../components/shared/Toast';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  getCategoryAnalytics,
  getWardAnalytics,
  type CategoryAnalyticsRow,
  type WardAnalyticsRow,
} from '../../services/adminService';
import {
  getCategoryMeta,
  toNepaliDigits,
} from '../../types/database';

export function WardAnalyticsPage(): React.ReactElement {
  const { language, t } = useLanguage();
  const { wardOptions } = useAppSettings();
  const { showToast } = useToast();

  const [wardRows, setWardRows] = useState<WardAnalyticsRow[]>([]);
  const [categoryRows, setCategoryRows] = useState<CategoryAnalyticsRow[]>([]);
  const [selectedWard, setSelectedWard] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fmtNum = useCallback(
    (n: number) => (language === 'ne' ? toNepaliDigits(n) : n.toLocaleString()),
    [language]
  );

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [wards, cats] = await Promise.all([
          getWardAnalytics(undefined, wardOptions.length),
          getCategoryAnalytics(),
        ]);
        setWardRows(wards);
        setCategoryRows(cats);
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
  }, [showToast, t.validation.networkError, wardOptions.length]);

  const totals = useMemo(() => {
    let total = 0;
    let pending = 0;
    let resolved = 0;
    for (const r of wardRows) {
      total += r.total;
      pending += r.pending + r.reviewing + r.in_progress;
      resolved += r.resolved;
    }
    const resolutionRate =
      total > 0 ? Math.round((resolved / total) * 1000) / 10 : 0;
    return { total, pending, resolved, resolutionRate };
  }, [wardRows]);

  const topCategory = useMemo(() => {
    const top = categoryRows[0];
    if (!top || top.total === 0) return null;
    const meta = getCategoryMeta(top.category);
    const pct =
      totals.total > 0 ? Math.round((top.total / totals.total) * 100) : 0;
    return { meta, count: top.total, pct };
  }, [categoryRows, totals.total]);

  const maxWardTotal = useMemo(
    () => Math.max(1, ...wardRows.map((w) => w.total)),
    [wardRows]
  );

  const topDensityWards = useMemo(() => {
    return [...wardRows]
      .sort((a, b) => b.total - a.total)
      .slice(0, 4);
  }, [wardRows]);

  const filteredWards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wardRows.filter((row) => {
      if (selectedWard !== 'all' && row.wardNumber !== selectedWard) {
        return false;
      }
      if (!q) return true;
      return (
        String(row.wardNumber).includes(q) ||
        `ward no. ${row.wardNumber}`.includes(q) ||
        `ward ${row.wardNumber}`.includes(q)
      );
    });
  }, [wardRows, selectedWard, search]);

  return (
    <div className="space-y-5">
      {/* Header + Analytics Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-on-surface tracking-tight">
            {t.adminWards.title}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {language === 'ne'
              ? `वडा १–${toNepaliDigits(wardOptions.length)} को गोपनीयता-सुरक्षित समग्र गुनासो विश्लेषण`
              : `Privacy-safe aggregated complaint analytics across Wards 1–${wardOptions.length}`}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-surface-container self-start">
          <Link
            to="/admin/analytics/wards"
            className="px-3.5 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
          >
            {t.nav.wards}
          </Link>
          <Link
            to="/admin/analytics/categories"
            className="px-3.5 py-1.5 rounded-lg text-on-surface-variant hover:text-on-surface text-xs font-semibold"
          >
            {t.nav.categories}
          </Link>
        </div>
      </div>

      {/* Summary KPI Bento Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-on-surface-variant">
              {t.adminDashboard.totalComplaints}
            </span>
            <span className="material-symbols-outlined text-primary text-lg">
              analytics
            </span>
          </div>
          <p className="text-2xl font-bold text-on-surface">
            {loading ? '—' : fmtNum(totals.total)}
          </p>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {t.common.allWards}
          </p>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-on-surface-variant">
              {language === 'ne' ? 'सक्रिय / विचाराधीन' : 'Active Queue'}
            </span>
            <span className="material-symbols-outlined text-tertiary text-lg">
              pending_actions
            </span>
          </div>
          <p className="text-2xl font-bold text-tertiary">
            {loading ? '—' : fmtNum(totals.pending)}
          </p>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {totals.total > 0
              ? `${Math.round((totals.pending / totals.total) * 100)}%`
              : '0%'}{' '}
            {language === 'ne' ? 'बाँकी' : 'active'}
          </p>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-on-surface-variant">
              {t.statuses.resolved}
            </span>
            <span className="material-symbols-outlined text-secondary text-lg">
              task_alt
            </span>
          </div>
          <p className="text-2xl font-bold text-secondary">
            {loading ? '—' : fmtNum(totals.resolved)}
          </p>
          <p className="text-[11px] text-secondary mt-0.5">
            {totals.resolutionRate}%{' '}
            {language === 'ne' ? 'समाधान दर' : 'resolution rate'}
          </p>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-on-surface-variant">
              {t.adminWards.topCategory}
            </span>
            <span className="material-symbols-outlined text-primary text-lg">
              {topCategory?.meta.icon ?? 'category'}
            </span>
          </div>
          <p className="text-base font-bold text-on-surface truncate">
            {topCategory
              ? t.categories[topCategory.meta.id] ??
                (language === 'ne'
                  ? topCategory.meta.labelNe
                  : topCategory.meta.labelEn)
              : '—'}
          </p>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {topCategory
              ? `${topCategory.pct}% ${language === 'ne' ? 'गुनासोहरू' : 'of all reports'}`
              : t.common.noData}
          </p>
        </div>
      </section>

      {/* Bento Grid: Aggregated Density Map + Interactive 19-Ward Bar Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Privacy-Safe Aggregated Density Visualization */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-4 ambient-card flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-semibold text-on-surface">
                {t.adminWards.densityMap}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {language === 'ne'
                  ? 'वडा-स्तरको समग्र क्लस्टर • व्यक्तिगत विवरणरहित'
                  : 'Aggregated ward-level clusters • Privacy-safe'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold shrink-0">
              <span className="material-symbols-outlined text-sm">
                verified_user
              </span>
              {t.adminWards.privacySafe}
            </span>
          </div>

          <div className="relative w-full rounded-xl bg-gradient-to-br from-surface-container-low via-primary-fixed/30 to-secondary-container/20 border border-outline-variant/30 p-4 space-y-3">
            <div className="grid grid-cols-5 gap-2">
              {wardRows.map((w) => {
                const intensity =
                  maxWardTotal > 0 ? w.total / maxWardTotal : 0;
                const isSelected = selectedWard === w.wardNumber;
                const bgStyle = isSelected
                  ? 'bg-primary text-on-primary ring-2 ring-primary-fixed-dim'
                  : intensity >= 0.7
                    ? 'bg-primary-container text-on-primary'
                    : intensity >= 0.35
                      ? 'bg-primary-fixed text-on-primary-fixed'
                      : 'bg-surface-container-lowest text-on-surface';

                return (
                  <button
                    key={w.wardNumber}
                    type="button"
                    onClick={() =>
                      setSelectedWard((prev) =>
                        prev === w.wardNumber ? 'all' : w.wardNumber
                      )
                    }
                    className={`rounded-xl py-2 px-1 text-center transition-all hover:scale-105 shadow-xs ${bgStyle}`}
                  >
                    <p className="text-[10px] font-semibold opacity-80">
                      W{w.wardNumber}
                    </p>
                    <p className="text-xs font-bold">{fmtNum(w.total)}</p>
                  </button>
                );
              })}
            </div>

            <div className="bg-surface-container-lowest/90 backdrop-blur-xs rounded-xl px-3 py-2 flex items-center justify-between text-[11px]">
              <span className="text-on-surface font-medium truncate">
                {selectedWard === 'all'
                  ? language === 'ne'
                    ? `सबै ${toNepaliDigits(wardOptions.length)} वडाहरू देखाइँदैछ`
                    : `Showing all ${wardOptions.length} wards (${t.app.name})`
                  : language === 'ne'
                    ? `वडा नं. ${toNepaliDigits(selectedWard)} छानिएको छ`
                    : `Ward No. ${selectedWard} selected`}
              </span>
              {selectedWard !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedWard('all')}
                  className="text-primary font-semibold hover:underline shrink-0 ml-2"
                >
                  {t.common.reset}
                </button>
              )}
            </div>
          </div>

          {topDensityWards.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {topDensityWards.map((w) => (
                <button
                  key={w.wardNumber}
                  type="button"
                  onClick={() => setSelectedWard(w.wardNumber)}
                  className="px-2.5 py-1 rounded-full bg-surface-container text-primary text-[11px] font-semibold hover:bg-primary-fixed transition-colors"
                >
                  W{w.wardNumber} • {fmtNum(w.total)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Interactive 19-Ward Stacked Bar Chart */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-4 ambient-card flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-semibold text-on-surface">
                {t.adminWards.volumeByWard}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {language === 'ne'
                  ? 'वडा विवरण हेर्न बारमा क्लिक गर्नुहोस्'
                  : 'Tap any bar to highlight ward details below'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                {t.statuses.resolved}
              </span>
              <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-full bg-tertiary-fixed-dim" />
                {language === 'ne' ? 'बाँकी' : 'Active/Pending'}
              </span>
            </div>
          </div>

          <div className="w-full h-56 flex items-end gap-1.5 pt-6 pb-2 px-1 overflow-x-auto no-scrollbar">
            {wardRows.map((row) => {
              const totalHeight =
                row.total > 0
                  ? Math.max(10, Math.round((row.total / maxWardTotal) * 100))
                  : 4;
              const resolvedPct =
                row.total > 0 ? Math.round((row.resolved / row.total) * 100) : 0;
              const pendingPct = 100 - resolvedPct;
              const isSelected = selectedWard === row.wardNumber;

              return (
                <button
                  key={row.wardNumber}
                  type="button"
                  onClick={() =>
                    setSelectedWard((prev) =>
                      prev === row.wardNumber ? 'all' : row.wardNumber
                    )
                  }
                  title={`Ward No. ${row.wardNumber}: ${row.total} total (${row.resolved} resolved)`}
                  className={`group flex-1 min-w-[20px] flex flex-col items-center justify-end h-full focus:outline-none ${
                    isSelected ? 'opacity-100' : 'opacity-90 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold mb-1 transition-opacity ${
                      isSelected
                        ? 'opacity-100 text-primary'
                        : 'opacity-0 group-hover:opacity-100 text-on-surface-variant'
                    }`}
                  >
                    {fmtNum(row.total)}
                  </span>
                  <div
                    className={`w-2.5 sm:w-3 rounded-full overflow-hidden flex flex-col justify-end transition-all duration-300 ${
                      isSelected ? 'ring-2 ring-primary' : ''
                    }`}
                    style={{ height: `${totalHeight}%` }}
                  >
                    {row.total > 0 ? (
                      <>
                        <div
                          className="w-full bg-tertiary-fixed-dim dark:bg-tertiary"
                          style={{ height: `${pendingPct}%` }}
                        />
                        <div
                          className="w-full bg-primary dark-glow-bar-v"
                          style={{ height: `${resolvedPct}%` }}
                        />
                      </>
                    ) : (
                      <div className="w-full h-full bg-surface-container dark:bg-white/[0.07]" />
                    )}
                  </div>
                  <span
                    className={`text-[10px] mt-1.5 ${
                      isSelected
                        ? 'text-primary font-bold'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    W{row.wardNumber}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Searchable All 19 Wards Breakdown */}
      <section className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 ambient-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-base font-bold text-on-surface">
            {t.adminWards.allWardsBreakdown}
          </h3>
          <div className="relative w-full sm:w-72">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.adminWards.searchPlaceholder}
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-container-low border border-outline-variant text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant/40 text-[11px] font-semibold text-on-surface-variant">
                <th className="py-2.5 px-3">{t.common.ward}</th>
                <th className="py-2.5 px-3">{t.adminDashboard.totalComplaints}</th>
                <th className="py-2.5 px-3">{t.statuses.pending}</th>
                <th className="py-2.5 px-3">{t.statuses.in_progress}</th>
                <th className="py-2.5 px-3">{t.statuses.resolved}</th>
                <th className="py-2.5 px-3">{t.adminCategories.resolutionRate}</th>
                <th className="py-2.5 px-3 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20 text-xs">
              {filteredWards.map((row) => {
                const wardMeta = wardOptions[row.wardNumber - 1];
                return (
                  <tr
                    key={row.wardNumber}
                    className="hover:bg-surface-container-low/60 transition-colors"
                  >
                    <td className="py-3 px-3">
                      <p className="font-semibold text-on-surface">
                        {language === 'ne'
                          ? wardMeta?.labelNe ?? `वडा नं. ${toNepaliDigits(row.wardNumber)}`
                          : wardMeta?.labelEn ?? `Ward No. ${row.wardNumber}`}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-bold text-on-surface">
                      {fmtNum(row.total)}
                    </td>
                    <td className="py-3 px-3 text-tertiary font-semibold">
                      {fmtNum(row.pending + row.reviewing)}
                    </td>
                    <td className="py-3 px-3 text-primary font-semibold">
                      {fmtNum(row.in_progress)}
                    </td>
                    <td className="py-3 px-3 text-secondary font-semibold">
                      {fmtNum(row.resolved)}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-semibold">
                        {row.resolutionRate}%
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Link
                        to={`/admin/complaints?ward=${row.wardNumber}`}
                        className="text-primary font-semibold hover:underline"
                      >
                        {t.common.viewDetails}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default WardAnalyticsPage;
