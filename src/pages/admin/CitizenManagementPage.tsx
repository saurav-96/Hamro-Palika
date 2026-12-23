import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { useToast } from '../../components/shared/Toast';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  getAllComplaints,
  getCitizens,
  toggleCitizenActive,
  updateUserRole,
} from '../../services/adminService';
import {
  getCategoryMeta,
  toNepaliDigits,
  type Complaint,
  type Profile,
} from '../../types/database';

type ActiveFilter = 'all' | 'active' | 'restricted';

export function CitizenManagementPage(): React.ReactElement {
  const { profile } = useAuth();
  const { language, t } = useLanguage();
  const { wardOptions } = useAppSettings();
  const { showToast } = useToast();

  const isSuperAdmin = profile?.role === 'super_admin';

  const [citizens, setCitizens] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ActiveFilter>('all');
  const [wardFilter, setWardFilter] = useState<number | 'all'>('all');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [promoteTarget, setPromoteTarget] = useState<Profile | null>(null);
  const [promoteRole, setPromoteRole] = useState<'staff' | 'super_admin'>('staff');
  const [promoting, setPromoting] = useState(false);

  const [profileModalCitizen, setProfileModalCitizen] =
    useState<Profile | null>(null);
  const [historyModalCitizen, setHistoryModalCitizen] =
    useState<Profile | null>(null);
  const [citizenComplaints, setCitizenComplaints] = useState<Complaint[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fmtNum = useCallback(
    (n: number) => (language === 'ne' ? toNepaliDigits(n) : n.toLocaleString()),
    [language]
  );

  const loadCitizens = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getCitizens({ limit: 1000 });
      setCitizens(res.citizens);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast, t.validation.networkError]);

  useEffect(() => {
    void loadCitizens();
  }, [loadCitizens]);

  const stats = useMemo(() => {
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let active = 0;
    let restricted = 0;
    let newThisWeek = 0;

    for (const c of citizens) {
      if (c.is_active) active += 1;
      else restricted += 1;
      if (new Date(c.created_at).getTime() >= oneWeekAgo) {
        newThisWeek += 1;
      }
    }

    return {
      total: citizens.length,
      active,
      restricted,
      newThisWeek,
    };
  }, [citizens]);

  const filteredCitizens = useMemo(() => {
    const q = search.trim().toLowerCase();
    return citizens.filter((c) => {
      if (wardFilter !== 'all' && c.ward_number !== wardFilter) return false;
      if (statusFilter === 'active' && !c.is_active) return false;
      if (statusFilter === 'restricted' && c.is_active) return false;
      if (q) {
        const matchName = c.full_name.toLowerCase().includes(q);
        const matchEmail = c.email.toLowerCase().includes(q);
        const matchPhone = (c.phone ?? '').toLowerCase().includes(q);
        const matchWard =
          c.ward_number !== null &&
          (`ward ${c.ward_number}`.includes(q) ||
            String(c.ward_number) === q);
        if (!matchName && !matchEmail && !matchPhone && !matchWard) {
          return false;
        }
      }
      return true;
    });
  }, [citizens, wardFilter, statusFilter, search]);

  const handleToggleActive = async (citizen: Profile) => {
    setTogglingId(citizen.id);
    try {
      const updated = await toggleCitizenActive(citizen.id, !citizen.is_active);
      setCitizens((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      showToast(
        updated.is_active
          ? language === 'ne'
            ? 'नागरिक खाता सक्रिय गरियो।'
            : 'Citizen account activated.'
          : language === 'ne'
            ? 'नागरिक खाता प्रतिबन्धित गरियो।'
            : 'Citizen account restricted.',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update status.',
        'error'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handlePromoteCitizen = async () => {
    if (!promoteTarget) return;
    setPromoting(true);
    try {
      await updateUserRole(promoteTarget.id, promoteRole, {
        wardNumber: promoteTarget.ward_number,
      });
      setCitizens((prev) => prev.filter((c) => c.id !== promoteTarget.id));
      showToast(
        promoteRole === 'super_admin'
          ? language === 'ne'
            ? `${promoteTarget.full_name} लाई सुपर एडमिन बनाइयो। अब उहाँले /admin/login बाट लगइन गर्न सक्नुहुन्छ।`
            : `${promoteTarget.full_name} is now a Super Admin and can sign in at /admin/login.`
          : language === 'ne'
            ? `${promoteTarget.full_name} लाई अधिकृत (Staff) बनाइयो। अब उहाँले /admin/login बाट लगइन गर्न सक्नुहुन्छ।`
            : `${promoteTarget.full_name} is now an Officer (Staff) and can sign in at /admin/login.`,
        'success'
      );
      setPromoteTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to promote user.',
        'error'
      );
    } finally {
      setPromoting(false);
    }
  };

  const openComplaintHistory = async (citizen: Profile) => {
    setHistoryModalCitizen(citizen);
    setHistoryLoading(true);
    try {
      const { complaints } = await getAllComplaints({ limit: 500 });
      setCitizenComplaints(
        complaints.filter((item) => item.citizen_id === citizen.id)
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
      setCitizenComplaints([]);
    } finally {
      setHistoryLoading(false);
    }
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
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-on-surface tracking-tight">
          {t.adminCitizens.title}
        </h2>
        <p className="text-xs text-on-surface-variant mt-0.5">
          {language === 'ne'
            ? 'दर्ता भएका नागरिकहरूको विवरण, गुनासो इतिहास र खाता अवस्था व्यवस्थापन'
            : 'Manage registered citizens, view complaint history, and control account access'}
        </p>
      </div>

      {/* Overview Bento Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {language === 'ne' ? 'जम्मा दर्ता' : 'Total Registered'}
            </p>
            <p className="text-2xl font-bold text-on-surface mt-0.5">
              {loading ? '—' : fmtNum(stats.total)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center">
            <span className="material-symbols-outlined">group</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {language === 'ne' ? 'सक्रिय नागरिक' : 'Active Citizens'}
            </p>
            <p className="text-2xl font-bold text-secondary mt-0.5">
              {loading ? '—' : fmtNum(stats.active)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
            <span className="material-symbols-outlined">verified_user</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.adminCitizens.restrictedBadge}
            </p>
            <p className="text-2xl font-bold text-error mt-0.5">
              {loading ? '—' : fmtNum(stats.restricted)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-error-container text-on-error-container flex items-center justify-center">
            <span className="material-symbols-outlined">gpp_bad</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {language === 'ne' ? 'यो हप्ता नयाँ' : 'New This Week'}
            </p>
            <p className="text-2xl font-bold text-primary-container mt-0.5">
              {loading ? '—' : `+${fmtNum(stats.newThisWeek)}`}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-surface-container text-primary flex items-center justify-center">
            <span className="material-symbols-outlined">person_add</span>
          </div>
        </div>
      </section>

      {/* Search & Ward Filter Chips */}
      <section className="bg-surface-container-lowest rounded-2xl p-4 ambient-card space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.adminCitizens.searchPlaceholder}
              className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-container-low text-on-surface placeholder:text-outline text-sm border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-all"
            />
          </div>

          <select
            aria-label={t.common.status}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ActiveFilter)}
            className="h-12 px-4 rounded-xl bg-surface-container-low text-on-surface text-sm font-semibold border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          >
            <option value="all">
              {t.common.status}: {t.common.all}
            </option>
            <option value="active">
              {language === 'ne' ? 'सक्रिय मात्र' : 'Active Only'}
            </option>
            <option value="restricted">
              {language === 'ne' ? 'प्रतिबन्धित मात्र' : 'Restricted Only'}
            </option>
          </select>
        </div>

        {/* Ward Filter Chips (All Wards, Ward 1–19) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setWardFilter('all')}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all active:scale-95 ${
              wardFilter === 'all'
                ? 'bg-primary-container text-on-primary'
                : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
            }`}
          >
            {t.common.allWards}
          </button>
          {wardOptions.map((w) => (
            <button
              key={w.wardNumber}
              type="button"
              onClick={() => setWardFilter(w.wardNumber)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all active:scale-95 ${
                wardFilter === w.wardNumber
                  ? 'bg-primary-container text-on-primary'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {language === 'ne' ? w.labelNe : w.labelEn}
            </button>
          ))}
        </div>
      </section>

      {/* Results Header */}
      <div className="flex items-center justify-between px-1">
        <p className="text-xs font-semibold text-on-surface-variant">
          {language === 'ne'
            ? `${fmtNum(filteredCitizens.length)} जना नागरिक देखाइँदै`
            : `Showing ${fmtNum(filteredCitizens.length)} registered citizens`}
        </p>
        <span className="text-[11px] font-medium text-outline">
          {t.app.municipality}
        </span>
      </div>

      {/* Citizen Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="bg-surface-container-lowest rounded-2xl p-4 h-40 animate-pulse"
            />
          ))}
        </div>
      ) : filteredCitizens.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-10 ambient-card text-center space-y-2">
          <span className="material-symbols-outlined text-4xl text-outline">
            group_off
          </span>
          <p className="text-sm font-semibold text-on-surface">
            {t.adminCitizens.emptyTitle}
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCitizens.map((citizen) => {
            const initials = citizen.full_name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return (
              <article
                key={citizen.id}
                className="bg-surface-container-lowest rounded-2xl p-4 ambient-card hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-4 border border-outline-variant/20"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-full bg-primary-fixed text-primary font-bold flex items-center justify-center shrink-0 overflow-hidden">
                      {citizen.profile_image ? (
                        <img
                          src={citizen.profile_image}
                          alt={citizen.full_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{initials}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-on-surface truncate">
                        {citizen.full_name}
                      </h3>
                      <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-0.5 truncate">
                        <span className="material-symbols-outlined text-[15px] text-outline shrink-0">
                          mail
                        </span>
                        <span className="truncate">{citizen.email}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        {citizen.ward_number && (
                          <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold">
                            {language === 'ne'
                              ? `वडा ${toNepaliDigits(citizen.ward_number)}`
                              : `Ward ${citizen.ward_number}`}
                          </span>
                        )}
                        <span className="text-[11px] text-outline flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">
                            calendar_today
                          </span>
                          {formatDate(citizen.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold ${
                      citizen.is_active
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-error-container text-on-error-container'
                    }`}
                  >
                    {citizen.is_active
                      ? language === 'ne'
                        ? 'सक्रिय'
                        : 'Active'
                      : t.adminCitizens.restrictedBadge}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 bg-surface-container-low/60 -mx-4 -mb-4 px-4 py-3 rounded-b-2xl">
                  <button
                    type="button"
                    onClick={() => setProfileModalCitizen(citizen)}
                    className="flex-1 min-w-[100px] h-10 px-3 rounded-xl bg-surface-container-lowest text-primary text-xs font-semibold hover:bg-primary-fixed active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      person
                    </span>
                    <span>{t.adminCitizens.viewProfile}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void openComplaintHistory(citizen)}
                    className="flex-1 min-w-[120px] h-10 px-3 rounded-xl bg-surface-container-lowest text-on-surface-variant text-xs font-semibold hover:bg-surface-container active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      history
                    </span>
                    <span>{t.adminCitizens.complaintHistory}</span>
                  </button>

                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setPromoteTarget(citizen);
                        setPromoteRole('staff');
                      }}
                      className="h-10 px-3 rounded-xl bg-primary-fixed text-primary text-xs font-semibold hover:bg-primary-container hover:text-on-primary active:scale-95 transition-all flex items-center justify-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        admin_panel_settings
                      </span>
                      <span>
                        {language === 'ne' ? 'एडमिन बनाउनुहोस्' : 'Make Admin'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={togglingId === citizen.id}
                    onClick={() => void handleToggleActive(citizen)}
                    className={`h-10 px-3 rounded-xl text-xs font-semibold active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                      citizen.is_active
                        ? 'bg-error-container/70 text-on-error-container hover:bg-error-container'
                        : 'bg-secondary-container text-on-secondary-container hover:opacity-90'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {citizen.is_active ? 'block' : 'check_circle'}
                    </span>
                    <span>
                      {citizen.is_active
                        ? t.adminCitizens.restrict
                        : t.adminCitizens.activate}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Citizen Profile Modal */}
      {profileModalCitizen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setProfileModalCitizen(null)}
        >
          <div
            className="w-full max-w-md bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface">
                {t.adminComplaintDetail.citizenProfile}
              </h3>
              <button
                type="button"
                onClick={() => setProfileModalCitizen(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <p className="text-[11px] text-on-surface-variant">
                  {t.auth.fullName}
                </p>
                <p className="font-semibold text-on-surface">
                  {profileModalCitizen.full_name}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-on-surface-variant">
                  {t.auth.email}
                </p>
                <p className="text-on-surface">{profileModalCitizen.email}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[11px] text-on-surface-variant">
                    {t.common.ward}
                  </p>
                  <p className="font-semibold text-on-surface">
                    {profileModalCitizen.ward_number
                      ? language === 'ne'
                        ? `वडा ${toNepaliDigits(profileModalCitizen.ward_number)}`
                        : `Ward ${profileModalCitizen.ward_number}`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-on-surface-variant">
                    {t.auth.mobile}
                  </p>
                  <p className="text-on-surface">
                    {profileModalCitizen.phone ?? '—'}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-[11px] text-on-surface-variant">
                  {t.auth.address}
                </p>
                <p className="text-on-surface">
                  {profileModalCitizen.address ?? '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Citizen Complaint History Modal */}
      {historyModalCitizen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setHistoryModalCitizen(null)}
        >
          <div
            className="w-full max-w-lg bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-on-surface">
                  {t.adminCitizens.complaintHistory}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {historyModalCitizen.full_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModalCitizen(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {historyLoading ? (
                <p className="text-xs text-on-surface-variant py-6 text-center">
                  {t.common.loading}
                </p>
              ) : citizenComplaints.length === 0 ? (
                <p className="text-xs text-on-surface-variant py-6 text-center">
                  {t.common.noData}
                </p>
              ) : (
                citizenComplaints.map((c) => {
                  const cat = getCategoryMeta(c.category);
                  return (
                    <Link
                      key={c.id}
                      to={`/admin/complaints/${c.id}`}
                      onClick={() => setHistoryModalCitizen(null)}
                      className="block p-3.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-semibold text-primary">
                          #{c.reference_number}
                        </span>
                        <StatusBadge status={c.status} size="sm" />
                      </div>
                      <p className="text-xs font-semibold text-on-surface">
                        {language === 'ne' ? cat.labelNe : cat.labelEn}
                      </p>
                      <p className="text-xs text-on-surface-variant line-clamp-2">
                        {c.description}
                      </p>
                      <p className="text-[11px] text-outline">
                        {formatDate(c.created_at)}
                      </p>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
      {/* Promote Citizen to Admin Modal (Super Admin Only) */}
      {promoteTarget && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPromoteTarget(null)}
        >
          <div
            className="w-full max-w-md bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-on-surface">
                  {language === 'ne'
                    ? 'प्रयोगकर्तालाई एडमिन बनाउनुहोस्'
                    : 'Make User Admin / Officer'}
                </h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {promoteTarget.full_name} ({promoteTarget.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromoteTarget(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => setPromoteRole('staff')}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 ${
                  promoteRole === 'staff'
                    ? 'bg-primary-fixed/70 border-primary'
                    : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container'
                }`}
              >
                <span className="material-symbols-outlined text-primary mt-0.5">
                  badge
                </span>
                <div>
                  <p className="text-xs font-bold text-on-surface">
                    {t.adminStaff.wardOfficer}
                  </p>
                  <p className="text-[11px] text-on-surface-variant mt-0.5">
                    {language === 'ne'
                      ? 'गुनासो व्यवस्थापन, जवाफ र विश्लेषण पहुँच (स्टाफ पेजबाट अनुमति परिमार्जन गर्न सकिन्छ)'
                      : 'Manage complaints, respond to citizens, and view analytics (permissions customizable in Staff page)'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPromoteRole('super_admin')}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 ${
                  promoteRole === 'super_admin'
                    ? 'bg-tertiary-fixed/80 border-tertiary'
                    : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container'
                }`}
              >
                <span className="material-symbols-outlined text-tertiary mt-0.5">
                  shield_person
                </span>
                <div>
                  <p className="text-xs font-bold text-on-surface">
                    {t.app.superAdmin}
                  </p>
                  <p className="text-[11px] text-on-surface-variant mt-0.5">
                    {language === 'ne'
                      ? 'पूर्ण प्रशासनिक अधिकार, कर्मचारी र एप सेटिङ व्यवस्थापन'
                      : 'Full administrative access including Staff Management and App Settings'}
                  </p>
                </div>
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPromoteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:bg-surface-container"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={promoting}
                onClick={() => void handlePromoteCitizen()}
                className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary disabled:opacity-50"
              >
                {promoting
                  ? t.common.loading
                  : language === 'ne'
                    ? 'एडमिन बनाउनुहोस्'
                    : 'Confirm & Promote'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CitizenManagementPage;
