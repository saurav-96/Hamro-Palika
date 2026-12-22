import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { useToast } from '../../components/shared/Toast';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { getAllComplaints } from '../../services/adminService';
import {
  exportComplaintsToCSV,
  exportComplaintsToExcel,
  exportComplaintsToPDF,
} from '../../services/reportExportService';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  getCategoryMeta,
  toNepaliDigits,
  type Complaint,
  type ComplaintCategory,
  type ComplaintStatus,
} from '../../types/database';

type Timeframe = 'daily' | 'weekly' | 'monthly' | 'custom';

export function AdminReportsPage(): React.ReactElement {
  const { language, t } = useLanguage();
  const { wardOptions } = useAppSettings();
  const { showToast } = useToast();

  const [timeframe, setTimeframe] = useState<Timeframe>('monthly');
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [customTo, setCustomTo] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [wardFilter, setWardFilter] = useState<number | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<
    ComplaintCategory | 'all'
  >('all');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'all'>(
    'all'
  );

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);

  const fmtNum = useCallback(
    (n: number) => (language === 'ne' ? toNepaliDigits(n) : n.toLocaleString()),
    [language]
  );

  const dateRange = useMemo(() => {
    const now = new Date();
    if (timeframe === 'custom') {
      return {
        from: customFrom ? `${customFrom}T00:00:00.000Z` : undefined,
        to: customTo ? `${customTo}T23:59:59.999Z` : undefined,
      };
    }
    const from = new Date(now);
    if (timeframe === 'daily') {
      from.setHours(0, 0, 0, 0);
    } else if (timeframe === 'weekly') {
      from.setDate(now.getDate() - 7);
    } else {
      from.setDate(1);
      from.setHours(0, 0, 0, 0);
    }
    return { from: from.toISOString(), to: now.toISOString() };
  }, [timeframe, customFrom, customTo]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await getAllComplaints({
          ward_number: wardFilter,
          category: categoryFilter,
          status: statusFilter,
          dateFrom: dateRange.from,
          dateTo: dateRange.to,
          limit: 1000,
        });
        setComplaints(res.complaints);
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
  }, [
    wardFilter,
    categoryFilter,
    statusFilter,
    dateRange.from,
    dateRange.to,
    showToast,
    t.validation.networkError,
  ]);

  const metrics = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === 'resolved').length;
    const active = complaints.filter(
      (c) =>
        c.status === 'pending' ||
        c.status === 'reviewing' ||
        c.status === 'in_progress'
    ).length;
    const rate = total > 0 ? Math.round((resolved / total) * 1000) / 10 : 0;
    const wardSet = new Set(complaints.map((c) => c.ward_number));
    return {
      total,
      resolved,
      active,
      rate,
      wardsCovered: wardSet.size,
    };
  }, [complaints]);

  const handleExport = (format: 'pdf' | 'excel' | 'csv') => {
    if (complaints.length === 0) {
      showToast(
        language === 'ne'
          ? 'निर्यात गर्नका लागि कुनै रेकर्ड छैन।'
          : 'No records to export for the selected filters.',
        'warning'
      );
      return;
    }

    try {
      if (format === 'pdf') {
        exportComplaintsToPDF(complaints, {
          title: `${t.app.name} — ${t.adminReports.title}`,
          subtitle: t.app.municipality,
          language,
        });
      } else if (format === 'excel') {
        exportComplaintsToExcel(complaints);
      } else {
        exportComplaintsToCSV(complaints);
      }
      showToast(
        language === 'ne'
          ? `${format.toUpperCase()} प्रतिवेदन सफलतापूर्वक डाउनलोड भयो।`
          : `${format.toUpperCase()} report exported successfully.`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Export failed.',
        'error'
      );
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(
        language === 'ne' ? 'ne-NP' : 'en-GB',
        { month: 'short', day: '2-digit', year: 'numeric' }
      );
    } catch {
      return iso;
    }
  };

  const timeframeTabs: Array<{ key: Timeframe; label: string }> = [
    { key: 'daily', label: t.adminReports.daily },
    { key: 'weekly', label: t.adminReports.weekly },
    { key: 'monthly', label: t.adminReports.monthly },
    { key: 'custom', label: t.adminReports.customRange },
  ];

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Page Title */}
      <div>
        <h2 className="text-2xl font-bold text-on-surface tracking-tight">
          {t.adminReports.title}
        </h2>
        <p className="text-xs text-on-surface-variant mt-0.5">
          {language === 'ne'
            ? 'समयावधि र नगर फिल्टर छनोट गरी PDF, Excel वा CSV प्रतिवेदन डाउनलोड गर्नुहोस्'
            : 'Configure timeframe and municipal filters to preview and export reports'}
        </p>
      </div>

      {/* Report Configuration Card */}
      <section className="bg-surface-container-lowest rounded-xl p-4 sm:p-5 ambient-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-on-surface">
              {t.adminReports.configTitle}
            </h3>
            <p className="text-xs text-on-surface-variant">
              {language === 'ne'
                ? 'प्रतिवेदन तयार गर्न समय र फिल्टर छान्नुहोस्'
                : 'Select timeframe and municipal filters to generate report'}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[11px] font-semibold">
            Live Sync
          </span>
        </div>

        {/* Timeframe Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {timeframeTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTimeframe(tab.key)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all active:scale-95 ${
                timeframe === tab.key
                  ? 'bg-primary-container text-on-primary shadow-xs'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Custom Date Range Inputs */}
        {timeframe === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-surface-container-low">
            <div>
              <label className="block text-[11px] font-medium text-on-surface-variant mb-1">
                {t.adminReports.fromDate}
              </label>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest text-sm text-on-surface px-3 py-2 focus:border-primary-container focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-on-surface-variant mb-1">
                {t.adminReports.toDate}
              </label>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest text-sm text-on-surface px-3 py-2 focus:border-primary-container focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              className="block text-xs font-semibold text-on-surface-variant mb-1.5"
              htmlFor="report-ward-filter"
            >
              {t.common.ward}
            </label>
            <select
              id="report-ward-filter"
              value={wardFilter === 'all' ? 'all' : String(wardFilter)}
              onChange={(e) =>
                setWardFilter(
                  e.target.value === 'all' ? 'all' : Number(e.target.value)
                )
              }
              className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest text-sm text-on-surface py-2.5 px-3 focus:border-primary-container focus:outline-none"
            >
              <option value="all">{t.common.allWards}</option>
              {wardOptions.map((w) => (
                <option key={w.wardNumber} value={w.wardNumber}>
                  {language === 'ne' ? w.labelNe : w.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="block text-xs font-semibold text-on-surface-variant mb-1.5"
              htmlFor="report-category-filter"
            >
              {t.common.category}
            </label>
            <select
              id="report-category-filter"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as ComplaintCategory | 'all')
              }
              className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest text-sm text-on-surface py-2.5 px-3 focus:border-primary-container focus:outline-none"
            >
              <option value="all">{t.common.all}</option>
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {t.categories[c.id] ?? (language === 'ne' ? c.labelNe : c.labelEn)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="block text-xs font-semibold text-on-surface-variant mb-1.5"
              htmlFor="report-status-filter"
            >
              {t.common.status}
            </label>
            <select
              id="report-status-filter"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as ComplaintStatus | 'all')
              }
              className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest text-sm text-on-surface py-2.5 px-3 focus:border-primary-container focus:outline-none"
            >
              <option value="all">{t.common.all}</option>
              {COMPLAINT_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {t.statuses[s.id] ?? (language === 'ne' ? s.labelNe : s.labelEn)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Report Preview Card */}
      <section className="bg-surface-container-lowest rounded-xl p-4 sm:p-5 ambient-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary-fixed flex items-center justify-center text-primary">
              <span className="material-symbols-outlined">summarize</span>
            </div>
            <div>
              <h3 className="text-base font-semibold text-on-surface">
                {t.adminReports.previewTitle}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {fmtNum(metrics.total)}{' '}
                {language === 'ne' ? 'रेकर्डहरू फेला परे' : 'records matched'}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
            {language === 'ne' ? 'निर्यातको लागि तयार' : 'Ready to Export'}
          </span>
        </div>

        {/* Summary Metrics Bento Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-surface-container-low space-y-1">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="text-[11px] font-medium">
                {t.adminDashboard.totalComplaints}
              </span>
              <span className="material-symbols-outlined text-primary text-[18px]">
                assignment
              </span>
            </div>
            <p className="text-xl font-bold text-on-surface">
              {loading ? '—' : fmtNum(metrics.total)}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-container-low space-y-1">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="text-[11px] font-medium">
                {t.adminCategories.resolutionRate}
              </span>
              <span className="material-symbols-outlined text-secondary text-[18px]">
                task_alt
              </span>
            </div>
            <p className="text-xl font-bold text-secondary">
              {loading ? '—' : `${metrics.rate}%`}
            </p>
            <span className="text-[11px] text-on-surface-variant">
              {fmtNum(metrics.resolved)} {t.statuses.resolved}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-container-low space-y-1">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="text-[11px] font-medium">
                {language === 'ne' ? 'बाँकी / प्रगतिमा' : 'Active Queue'}
              </span>
              <span className="material-symbols-outlined text-tertiary text-[18px]">
                schedule
              </span>
            </div>
            <p className="text-xl font-bold text-on-surface">
              {loading ? '—' : fmtNum(metrics.active)}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-container-low space-y-1">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="text-[11px] font-medium">
                {language === 'ne' ? 'वडा कभरेज' : 'Active Wards'}
              </span>
              <span className="material-symbols-outlined text-primary text-[18px]">
                map
              </span>
            </div>
            <p className="text-xl font-bold text-on-surface">
              {loading
                ? '—'
                : `${fmtNum(metrics.wardsCovered)} / ${fmtNum(wardOptions.length)}`}
            </p>
          </div>
        </div>

        {/* Table Preview */}
        <div className="overflow-x-auto rounded-xl border border-outline-variant/40">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-on-surface-variant text-xs font-semibold">
                <th className="py-3 px-3">ID</th>
                <th className="py-3 px-3">{t.common.ward}</th>
                <th className="py-3 px-3">{t.common.category}</th>
                <th className="py-3 px-3">{t.common.status}</th>
                <th className="py-3 px-3 text-right">{t.common.date}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30 text-xs">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-on-surface-variant"
                  >
                    {t.common.loading}
                  </td>
                </tr>
              ) : complaints.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-on-surface-variant"
                  >
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                complaints.slice(0, 15).map((c) => {
                  const cat = getCategoryMeta(c.category);
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-surface-container-low/60 transition-colors"
                    >
                      <td className="py-3 px-3 font-mono font-semibold text-primary whitespace-nowrap">
                        #{c.reference_number}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {language === 'ne'
                          ? `वडा नं. ${toNepaliDigits(c.ward_number)}`
                          : `Ward No. ${c.ward_number}`}
                      </td>
                      <td className="py-3 px-3 text-on-surface max-w-xs truncate">
                        <span className="font-semibold">
                          {t.categories[c.category] ?? (language === 'ne' ? cat.labelNe : cat.labelEn)}
                        </span>{' '}
                        • {c.description}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge status={c.status} size="sm" />
                      </td>
                      <td className="py-3 px-3 text-right text-on-surface-variant whitespace-nowrap">
                        {formatDate(c.created_at)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {complaints.length > 15 && (
          <p className="text-[11px] text-on-surface-variant text-center">
            {language === 'ne'
              ? `पूर्वावलोकनमा १५ रेकर्ड देखाइएको छ। निर्यात गर्दा सबै ${fmtNum(complaints.length)} रेकर्ड समावेश हुनेछन्।`
              : `Showing first 15 rows in preview. All ${fmtNum(complaints.length)} records will be included in the export.`}
          </p>
        )}

        {/* Prominent Export Buttons */}
        <div className="pt-2">
          <p className="text-xs font-semibold text-on-surface-variant mb-2.5">
            {language === 'ne' ? 'प्रतिवेदन निर्यात गर्नुहोस्' : 'Export Report As'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-primary-container text-on-primary text-sm font-semibold shadow-xs hover:bg-primary active:scale-95 transition-all duration-150"
            >
              <span className="material-symbols-outlined">picture_as_pdf</span>
              <span>{t.adminReports.exportPdf}</span>
            </button>

            <button
              type="button"
              onClick={() => handleExport('excel')}
              className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-secondary-container text-on-secondary-fixed-variant text-sm font-semibold hover:bg-secondary-fixed-dim active:scale-95 transition-all duration-150"
            >
              <span className="material-symbols-outlined">table_view</span>
              <span>{t.adminReports.exportExcel}</span>
            </button>

            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-surface-container text-primary text-sm font-semibold hover:bg-surface-container-high active:scale-95 transition-all duration-150"
            >
              <span className="material-symbols-outlined">download</span>
              <span>{t.adminReports.exportCsv}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export default AdminReportsPage;
