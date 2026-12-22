import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { getMyComplaints } from '../../services/complaintService';
import { CategoryIcon } from '../../components/shared/CategoryIcon';
import { StatusBadge } from '../../components/shared/StatusBadge';
import {
  COMPLAINT_STATUSES,
  toNepaliDigits,
  type Complaint,
  type ComplaintStatus,
} from '../../types/database';

type FilterStatus = 'all' | ComplaintStatus;

const CHIP_STYLES: Record<FilterStatus, string> = {
  all: 'bg-primary-container text-on-primary shadow-sm',
  pending: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  reviewing: 'bg-primary-fixed text-on-primary-fixed-variant',
  in_progress: 'bg-surface-container-high text-primary',
  resolved: 'bg-secondary-container text-on-secondary-fixed-variant',
  rejected: 'bg-error-container text-on-error-container',
};

function formatDate(iso: string, language: 'ne' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(language === 'ne' ? 'ne-NP' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function MyComplaintsPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');

  useEffect(() => {
    let active = true;

    const loadComplaints = async () => {
      if (!user) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await getMyComplaints(user.id);
        if (active) {
          setComplaints(data);
        }
      } catch (err) {
        console.error('[MyComplaintsPage] Failed to load complaints:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadComplaints();
    return () => {
      active = false;
    };
  }, [user]);

  const filteredComplaints = useMemo(() => {
    const term = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) {
        return false;
      }
      if (!term) return true;
      return (
        c.reference_number.toLowerCase().includes(term) ||
        c.description.toLowerCase().includes(term) ||
        (c.address?.toLowerCase().includes(term) ?? false)
      );
    });
  }, [complaints, statusFilter, search]);

  const formatNum = (n: number) =>
    language === 'ne' ? toNepaliDigits(n) : String(n);

  return (
    <div className="space-y-5 pb-6">
      {/* Page Title & Citizen Badge */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-headline-lg text-on-surface">
            {t.myComplaints.title}
          </h1>
          <p className="text-body-sm font-body-sm text-on-surface-variant mt-0.5">
            {language === 'ne'
              ? 'तपाईंले दर्ता गर्नुभएका गुनासोहरूको स्थिति यहाँ हेर्नुहोस्'
              : 'Track and review all complaints you have submitted'}
          </p>
        </div>
        {profile && (
          <div className="inline-flex items-center gap-2 self-start sm:self-auto bg-surface-container-lowest px-3.5 py-2 rounded-full shadow-sm border border-outline-variant/25">
            <span className="material-symbols-outlined icon-filled text-primary text-lg">
              verified_user
            </span>
            <span className="text-label-md font-label-md text-on-surface">
              {profile.ward_number
                ? `${t.common.ward} ${formatNum(profile.ward_number)} • `
                : ''}
              {profile.full_name}
            </span>
          </div>
        )}
      </section>

      {/* Search Bar */}
      <section>
        <div className="relative">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline pointer-events-none">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.myComplaints.searchPlaceholder}
            className="w-full h-12 pl-12 pr-10 bg-surface-container-lowest text-body-md font-body-md text-on-surface placeholder:text-outline rounded-xl border border-outline-variant focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 outline-none transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t.common.reset}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[18px]">
                close
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Horizontal Scrollable Status Filter Chips */}
      <section aria-label={t.common.filter}>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`shrink-0 h-9 px-4 rounded-full text-label-md font-label-md transition-all active:scale-95 ${
              statusFilter === 'all'
                ? 'bg-primary-container text-on-primary shadow-sm ring-2 ring-primary-fixed'
                : 'bg-surface-container-lowest text-on-surface-variant border border-outline-variant/40 hover:bg-surface-container'
            }`}
          >
            {t.common.all} ({formatNum(complaints.length)})
          </button>

          {COMPLAINT_STATUSES.map((st) => {
            const count = complaints.filter((c) => c.status === st.id).length;
            const label = language === 'ne' ? st.labelNe : st.labelEn;
            const isSelected = statusFilter === st.id;

            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`shrink-0 h-9 px-4 rounded-full text-label-md font-label-md transition-all active:scale-95 ${
                  CHIP_STYLES[st.id]
                } ${
                  isSelected
                    ? 'ring-2 ring-primary shadow-sm'
                    : 'opacity-85 hover:opacity-100'
                }`}
              >
                {label} ({formatNum(count)})
              </button>
            );
          })}
        </div>
      </section>

      {/* Complaints Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-surface-container-low animate-pulse"
            />
          ))}
        </div>
      ) : filteredComplaints.length === 0 ? (
        <section className="bg-surface-container-lowest rounded-2xl p-8 text-center border border-outline-variant/30 space-y-3">
          <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center mx-auto text-primary">
            <span className="material-symbols-outlined text-[26px]">
              assignment
            </span>
          </div>
          <h2 className="text-title-lg font-title-lg text-on-surface">
            {t.myComplaints.emptyTitle}
          </h2>
          <p className="text-body-sm font-body-sm text-on-surface-variant">
            {t.myComplaints.emptySubtitle}
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            {(search || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                }}
                className="px-4 py-2 rounded-xl border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container-low"
              >
                {t.common.reset}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/submit')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary text-sm font-semibold hover:bg-primary"
            >
              <span className="material-symbols-outlined text-[18px]">
                add_circle
              </span>
              <span>{t.citizenHome.submitCta}</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredComplaints.map((complaint) => (
            <article
              key={complaint.id}
              onClick={() => navigate(`/complaints/${complaint.id}`)}
              className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm hover:shadow-md border border-outline-variant/25 transition-all flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-label-md font-label-md text-primary bg-surface-container-low px-2.5 py-1 rounded-lg font-mono">
                    {complaint.reference_number}
                  </span>
                  <StatusBadge
                    status={complaint.status}
                    size="sm"
                    showIcon={false}
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <CategoryIcon
                    category={complaint.category}
                    size="sm"
                    showLabel
                  />
                  <span className="text-label-sm font-label-sm text-outline">
                    • {t.common.ward} {formatNum(complaint.ward_number)}
                  </span>
                </div>

                <p className="text-body-md font-body-md text-on-surface line-clamp-2 leading-snug">
                  {complaint.description}
                </p>
              </div>

              <div className="pt-3 border-t border-surface-container flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-body-sm font-body-sm text-on-surface-variant">
                  <span className="material-symbols-outlined text-base text-outline">
                    calendar_today
                  </span>
                  <span>{formatDate(complaint.created_at, language)}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-label-md font-label-md text-primary-container">
                  <span>{t.common.viewDetails}</span>
                  <span className="material-symbols-outlined text-base">
                    arrow_forward
                  </span>
                </span>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

export default MyComplaintsPage;
