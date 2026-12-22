import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { useToast } from '../../components/shared/Toast';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  getAllComplaints,
  getCitizens,
} from '../../services/adminService';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  getCategoryMeta,
  toNepaliDigits,
  type Complaint,
  type ComplaintCategory,
  type ComplaintStatus,
  type Profile,
} from '../../types/database';

type DateRangePreset = 'all' | '7d' | '30d' | 'year';

export function ComplaintManagementPage(): React.ReactElement {
  const { language, t } = useLanguage();
  const { wardOptions } = useAppSettings();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialWard = searchParams.get('ward');
  const initialStatus = searchParams.get('status') as ComplaintStatus | null;

  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState<number | 'all'>(
    initialWard && !Number.isNaN(Number(initialWard)) ? Number(initialWard) : 'all'
  );
  const [categoryFilter, setCategoryFilter] = useState<ComplaintCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'all'>(
    initialStatus && COMPLAINT_STATUSES.some((s) => s.id === initialStatus)
      ? initialStatus
      : 'all'
  );
  const [datePreset, setDatePreset] = useState<DateRangePreset>('30d');

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [citizensMap, setCitizensMap] = useState<Map<string, Profile>>(new Map());
  const [loading, setLoading] = useState(true);

  const fmtNum = useCallback(
    (n: number) => (language === 'ne' ? toNepaliDigits(n) : n.toLocaleString()),
    [language]
  );

  const dateRangeIso = useMemo(() => {
    if (datePreset === 'all') return { from: undefined, to: undefined };
    const now = new Date();
    const from = new Date(now);
    if (datePreset === '7d') {
      from.setDate(now.getDate() - 7);
    } else if (datePreset === '30d') {
      from.setDate(now.getDate() - 30);
    } else if (datePreset === 'year') {
      from.setMonth(0, 1);
      from.setHours(0, 0, 0, 0);
    }
    return { from: from.toISOString(), to: now.toISOString() };
  }, [datePreset]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [complaintsRes, citizensRes] = await Promise.all([
        getAllComplaints({
          ward_number: wardFilter,
          category: categoryFilter,
          status: statusFilter,
          dateFrom: dateRangeIso.from,
          dateTo: dateRangeIso.to,
          limit: 300,
        }),
        getCitizens({ limit: 1000 }),
      ]);

      setComplaints(complaintsRes.complaints);
      const map = new Map<string, Profile>();
      for (const c of citizensRes.citizens) {
        map.set(c.id, c);
      }
      setCitizensMap(map);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [
    wardFilter,
    categoryFilter,
    statusFilter,
    dateRangeIso.from,
    dateRangeIso.to,
    showToast,
    t.validation.networkError,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Keep URL query params clean when filters change
  useEffect(() => {
    const next = new URLSearchParams();
    if (wardFilter !== 'all') next.set('ward', String(wardFilter));
    if (statusFilter !== 'all') next.set('status', statusFilter);
    setSearchParams(next, { replace: true });
  }, [wardFilter, statusFilter, setSearchParams]);

  const filteredComplaints = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return complaints;
    return complaints.filter((c) => {
      const citizen = citizensMap.get(c.citizen_id);
      const citizenName = citizen?.full_name.toLowerCase() ?? '';
      return (
        c.reference_number.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        (c.address ?? '').toLowerCase().includes(q) ||
        citizenName.includes(q)
      );
    });
  }, [complaints, citizensMap, search]);

  const summary = useMemo(() => {
    let pendingReview = 0;
    let inProgress = 0;
    let resolved = 0;
    for (const c of complaints) {
      if (c.status === 'pending' || c.status === 'reviewing') pendingReview += 1;
      else if (c.status === 'in_progress') inProgress += 1;
      else if (c.status === 'resolved') resolved += 1;
    }
    return {
      total: complaints.length,
      pendingReview,
      inProgress,
      resolved,
    };
  }, [complaints]);

  const dateLabels: Record<DateRangePreset, string> = {
    '7d': language === 'ne' ? 'पछिल्लो ७ दिन' : 'Last 7 Days',
    '30d': language === 'ne' ? 'पछिल्लो ३० दिन' : 'Last 30 Days',
    year: language === 'ne' ? 'यो वर्ष' : 'This Year',
    all: language === 'ne' ? 'सबै समय' : 'All Time',
  };

  const cycleDatePreset = () => {
    const order: DateRangePreset[] = ['30d', '7d', 'year', 'all'];
    const next = order[(order.indexOf(datePreset) + 1) % order.length];
    setDatePreset(next);
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(
        language === 'ne' ? 'ne-NP' : 'en-GB',
        { year: 'numeric', month: 'short', day: 'numeric' }
      );
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-on-surface tracking-tight">
            {t.adminComplaints.title}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {language === 'ne'
              ? 'नागरिक गुनासोहरूको खोजी, छनोट र व्यवस्थापन गर्नुहोस्'
              : 'Search, filter, assign, and resolve citizen complaints'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSearch('');
            setWardFilter('all');
            setCategoryFilter('all');
            setStatusFilter('all');
            setDatePreset('30d');
          }}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container text-on-surface-variant hover:text-on-surface text-xs font-semibold transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]">
            restart_alt
          </span>
          <span>{t.common.reset}</span>
        </button>
      </div>

      {/* Summary Bento Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.adminDashboard.totalComplaints}
            </p>
            <p className="text-2xl font-bold text-on-surface mt-0.5">
              {loading ? '—' : fmtNum(summary.total)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center">
            <span className="material-symbols-outlined">assignment</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {language === 'ne' ? 'विचाराधीन / समीक्षा' : 'Pending Review'}
            </p>
            <p className="text-2xl font-bold text-tertiary mt-0.5">
              {loading ? '—' : fmtNum(summary.pendingReview)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center">
            <span className="material-symbols-outlined">pending_actions</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.statuses.in_progress}
            </p>
            <p className="text-2xl font-bold text-primary mt-0.5">
              {loading ? '—' : fmtNum(summary.inProgress)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-surface-container-high text-primary flex items-center justify-center">
            <span className="material-symbols-outlined">engineering</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.statuses.resolved}
            </p>
            <p className="text-2xl font-bold text-secondary mt-0.5">
              {loading ? '—' : fmtNum(summary.resolved)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
            <span className="material-symbols-outlined">task_alt</span>
          </div>
        </div>
      </section>

      {/* Search & Filter Controls */}
      <section className="bg-surface-container-lowest rounded-xl p-4 ambient-card space-y-3">
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.adminComplaints.searchPlaceholder}
            className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface border border-outline-variant text-on-surface text-sm placeholder:text-outline focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
          />
        </div>

        {/* Filter Chips Row */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <select
            aria-label={t.common.ward}
            value={wardFilter === 'all' ? 'all' : String(wardFilter)}
            onChange={(e) =>
              setWardFilter(
                e.target.value === 'all' ? 'all' : Number(e.target.value)
              )
            }
            className="h-9 pl-3 pr-8 rounded-full bg-surface-container-low text-on-surface text-xs font-semibold border border-outline-variant focus:border-primary focus:ring-0 cursor-pointer shrink-0"
          >
            <option value="all">{t.common.allWards}</option>
            {wardOptions.map((w) => (
              <option key={w.wardNumber} value={w.wardNumber}>
                {language === 'ne' ? w.labelNe : w.labelEn}
              </option>
            ))}
          </select>

          <select
            aria-label={t.common.category}
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as ComplaintCategory | 'all')
            }
            className="h-9 pl-3 pr-8 rounded-full bg-surface-container-low text-on-surface text-xs font-semibold border border-outline-variant focus:border-primary focus:ring-0 cursor-pointer shrink-0"
          >
            <option value="all">
              {t.common.category}: {t.common.all}
            </option>
            {COMPLAINT_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {language === 'ne' ? cat.labelNe : cat.labelEn}
              </option>
            ))}
          </select>

          <select
            aria-label={t.common.status}
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as ComplaintStatus | 'all')
            }
            className="h-9 pl-3 pr-8 rounded-full bg-surface-container-low text-on-surface text-xs font-semibold border border-outline-variant focus:border-primary focus:ring-0 cursor-pointer shrink-0"
          >
            <option value="all">
              {t.common.status}: {t.common.all}
            </option>
            {COMPLAINT_STATUSES.map((st) => (
              <option key={st.id} value={st.id}>
                {language === 'ne' ? st.labelNe : st.labelEn}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={cycleDatePreset}
            className="shrink-0 h-9 px-3.5 rounded-full bg-surface-container-low text-on-surface text-xs font-semibold border border-outline-variant flex items-center gap-1.5 hover:bg-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">
              calendar_today
            </span>
            <span>{dateLabels[datePreset]}</span>
          </button>
        </div>
      </section>

      {/* Complaints Grid */}
      <section aria-label="Citizen Complaints List">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-on-surface">
            {language === 'ne'
              ? 'नागरिक गुनासोहरू'
              : 'Citizen Complaints'}
          </h3>
          <span className="text-xs font-semibold text-on-surface-variant">
            {language === 'ne'
              ? `${fmtNum(filteredComplaints.length)} वटा गुनासो`
              : `Showing ${fmtNum(filteredComplaints.length)} complaints`}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-surface-container-lowest rounded-xl p-4 h-44 animate-pulse border border-outline-variant/20"
              />
            ))}
          </div>
        ) : filteredComplaints.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-xl p-10 ambient-card text-center space-y-2">
            <span className="material-symbols-outlined text-4xl text-outline">
              inbox
            </span>
            <p className="text-sm font-semibold text-on-surface">
              {t.adminComplaints.emptyTitle}
            </p>
            <p className="text-xs text-on-surface-variant">
              {t.myComplaints.emptySubtitle}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredComplaints.map((complaint) => {
              const citizen = citizensMap.get(complaint.citizen_id);
              const cat = getCategoryMeta(complaint.category);
              return (
                <article
                  key={complaint.id}
                  className="bg-surface-container-lowest rounded-xl p-4 ambient-card hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-3 border border-outline-variant/20"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold font-mono text-primary bg-primary-fixed px-2.5 py-1 rounded-full">
                        {complaint.reference_number}
                      </span>
                      <StatusBadge status={complaint.status} size="sm" />
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-on-surface truncate">
                        {citizen?.full_name ??
                          (language === 'ne' ? 'नागरिक' : 'Citizen')}
                      </h4>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="text-[11px] font-medium bg-surface-container-low text-on-surface-variant px-2 py-0.5 rounded-lg inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[13px]">
                            location_on
                          </span>
                          {language === 'ne'
                            ? `वडा ${toNepaliDigits(complaint.ward_number)}`
                            : `Ward ${complaint.ward_number}`}
                        </span>
                        <span className="text-[11px] font-medium bg-surface-container-low text-on-surface-variant px-2 py-0.5 rounded-lg inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[13px]">
                            {cat.icon}
                          </span>
                          {language === 'ne' ? cat.labelNe : cat.labelEn}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-on-surface-variant line-clamp-2 leading-relaxed">
                      {complaint.description}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-surface-container flex items-center justify-between">
                    <span className="text-[11px] text-outline inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">
                        schedule
                      </span>
                      {formatDate(complaint.created_at)}
                    </span>
                    <Link
                      to={`/admin/complaints/${complaint.id}`}
                      className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
                    >
                      <span>{t.common.manage}</span>
                      <span className="material-symbols-outlined text-[16px]">
                        arrow_forward
                      </span>
                    </Link>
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

export default ComplaintManagementPage;
