import React, { useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toNepaliDigits } from '../types/database';
import { LanguageToggle } from '../components/shared/LanguageToggle';
import { ThemeToggle } from '../components/shared/ThemeToggle';
import { useToast } from '../components/shared/Toast';
import { useAuth } from '../contexts/AuthContext';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { useLanguage } from '../contexts/LanguageContext';

export interface AdminLayoutProps {
  children?: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps): React.ReactElement {
  const { profile, signOut, hasPermission } = useAuth();
  const { isAdminNavVisible, wardOptions } = useAppSettings();
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [moreOpen, setMoreOpen] = useState(false);

  const isSuperAdmin = profile?.role === 'super_admin';
  const canViewComplaints =
    isAdminNavVisible('complaints') &&
    (isSuperAdmin ||
      hasPermission('view_complaints') ||
      hasPermission('manage_complaints'));
  const canViewCitizens =
    isAdminNavVisible('citizens') &&
    (isSuperAdmin || hasPermission('view_citizens'));
  const canViewAnalytics =
    isAdminNavVisible('analytics') &&
    (isSuperAdmin || hasPermission('access_analytics'));
  const canExportReports =
    isAdminNavVisible('reports') &&
    (isSuperAdmin || hasPermission('export_reports'));
  const canManageAnnouncements =
    isAdminNavVisible('announcements') &&
    (isSuperAdmin || hasPermission('manage_announcements'));

  const isActive = (pathPrefix: string) => {
    if (pathPrefix === '/admin/dashboard') {
      return location.pathname === '/admin/dashboard' || location.pathname === '/admin';
    }
    return location.pathname.startsWith(pathPrefix);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      showToast(
        language === 'ne' ? 'सफलतापूर्वक लगआउट भयो।' : 'Signed out successfully.',
        'success'
      );
      navigate('/admin/login', { replace: true });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to sign out.',
        'error'
      );
    }
  };

  const moreLinks = useMemo(() => {
    const items: Array<{
      to: string;
      icon: string;
      label: string;
      desc: string;
      visible: boolean;
    }> = [
      {
        to: '/admin/analytics/wards',
        icon: 'map',
        label: t.adminWards.title,
        desc:
          language === 'ne'
            ? `वडा १–${toNepaliDigits(wardOptions.length)} को गुनासो घनत्व`
            : `All ${wardOptions.length} wards density & breakdown`,
        visible: canViewAnalytics && isAdminNavVisible('wards'),
      },
      {
        to: '/admin/analytics/categories',
        icon: 'donut_large',
        label: t.adminCategories.title,
        desc:
          language === 'ne'
            ? 'विभाग र श्रेणी अनुसार विश्लेषण'
            : 'Category share & resolution rates',
        visible: canViewAnalytics && isAdminNavVisible('categories'),
      },
      {
        to: '/admin/reports',
        icon: 'summarize',
        label: t.adminReports.title,
        desc:
          language === 'ne'
            ? 'PDF, Excel र CSV निर्यात'
            : 'Filter & export PDF, Excel, CSV',
        visible: canExportReports,
      },
      {
        to: '/admin/announcements',
        icon: 'campaign',
        label: t.adminAnnouncements.title,
        desc:
          language === 'ne'
            ? 'नागरिक सूचना सिर्जना र प्रकाशन'
            : 'Create & publish civic notices',
        visible: canManageAnnouncements,
      },
      {
        to: '/admin/staff',
        icon: 'badge',
        label: t.adminStaff.title,
        desc:
          language === 'ne'
            ? 'कर्मचारी र अनुमति व्यवस्थापन'
            : 'Staff accounts, permissions & audit logs',
        visible: isSuperAdmin && isAdminNavVisible('staff'),
      },
      {
        to: '/admin/settings',
        icon: 'tune',
        label: t.adminSettings.title,
        desc: t.adminSettings.subtitle,
        visible: isSuperAdmin,
      },
    ];
    return items.filter((item) => item.visible);
  }, [
    canExportReports,
    canManageAnnouncements,
    canViewAnalytics,
    isAdminNavVisible,
    isSuperAdmin,
    language,
    t,
    wardOptions.length,
  ]);

  const roleBadgeLabel =
    profile?.role === 'super_admin'
      ? language === 'ne'
        ? 'सुपर एडमिन'
        : 'Super Admin'
      : language === 'ne'
        ? 'कर्मचारी'
        : 'Staff';

  const initials = (profile?.full_name ?? 'AD')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background text-on-background pb-24 md:pb-8 flex flex-col">
      {/* Sticky TopAppBar */}
      <header className="sticky top-0 z-40 w-full bg-surface/95 backdrop-blur-md shadow-sm border-b border-outline-variant/30 h-16 flex items-center">
        <div className="flex justify-between items-center w-full px-4 max-w-7xl mx-auto gap-3">
          {/* Leading Brand */}
          <Link
            to="/admin/dashboard"
            className="flex items-center gap-3 shrink-0 group"
          >
            <div className="w-10 h-10 rounded-xl bg-primary-fixed flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-on-primary transition-colors">
              <span className="material-symbols-outlined icon-filled text-[22px]">
                location_city
              </span>
            </div>
            <div>
              <h1 className="font-headline-md text-base sm:text-lg font-extrabold tracking-tight text-primary leading-none">
                {t.app.name}
              </h1>
              <p className="text-[11px] sm:text-xs text-on-surface-variant mt-0.5">
                {t.app.name} • {t.app.adminPortal}
              </p>
            </div>
          </Link>

          {/* Desktop Navigation Cluster */}
          <nav
            aria-label="Admin Desktop Navigation"
            className="hidden md:flex items-center gap-1"
          >
            <Link
              to="/admin/dashboard"
              className={`px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-150 active:scale-95 ${
                isActive('/admin/dashboard')
                  ? 'bg-primary-container text-on-primary font-bold'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              {t.nav.dashboard}
            </Link>

            {canViewComplaints && (
              <Link
                to="/admin/complaints"
                className={`px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-150 active:scale-95 ${
                  isActive('/admin/complaints')
                    ? 'bg-primary-container text-on-primary font-bold'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                {t.nav.complaints}
              </Link>
            )}

            {canViewCitizens && (
              <Link
                to="/admin/citizens"
                className={`px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-150 active:scale-95 ${
                  isActive('/admin/citizens')
                    ? 'bg-primary-container text-on-primary font-bold'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                {t.nav.citizens}
              </Link>
            )}

            {canViewAnalytics && (
              <Link
                to="/admin/analytics/wards"
                className={`px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-150 active:scale-95 ${
                  isActive('/admin/analytics')
                    ? 'bg-primary-container text-on-primary font-bold'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                {t.nav.analytics}
              </Link>
            )}

            {moreLinks.length > 0 && (
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-150 active:scale-95 ${
                  isActive('/admin/reports') ||
                  isActive('/admin/announcements') ||
                  isActive('/admin/staff') ||
                  isActive('/admin/settings')
                    ? 'bg-primary-container text-on-primary font-bold'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <span>{t.nav.more}</span>
                <span className="material-symbols-outlined text-[18px]">
                  expand_more
                </span>
              </button>
            )}
          </nav>

          {/* Trailing Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <ThemeToggle className="w-9 h-9" />
            <LanguageToggle compact />

            <div className="hidden sm:flex items-center gap-2 pl-1">
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-on-surface max-w-[120px] truncate">
                  {profile?.full_name ?? 'Administrator'}
                </p>
                <p className="text-[10px] font-semibold text-primary">
                  {roleBadgeLabel}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-primary-fixed bg-primary-container text-on-primary flex items-center justify-center text-xs font-bold shrink-0">
                {profile?.profile_image ? (
                  <img
                    src={profile.profile_image}
                    alt={profile.full_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              title={t.auth.logout}
              aria-label={t.auth.logout}
              className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">
                logout
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 pt-5">
        {children ?? <Outlet />}
      </main>

      {/* Mobile 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Admin Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex justify-around items-center px-2 py-2 bg-surface-container-lowest shadow-md border-t border-outline-variant/30 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <Link
          to="/admin/dashboard"
          className={`flex flex-col items-center justify-center rounded-2xl px-2 py-1.5 transition-all duration-150 active:scale-95 flex-1 min-h-[52px] ${
            isActive('/admin/dashboard')
              ? 'bg-primary-container text-on-primary'
              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[22px] ${
              isActive('/admin/dashboard') ? 'icon-filled' : ''
            }`}
          >
            dashboard
          </span>
          <span className="text-[11px] font-medium mt-0.5 truncate">
            {t.nav.dashboard}
          </span>
        </Link>

        {canViewComplaints && (
          <Link
            to="/admin/complaints"
            className={`flex flex-col items-center justify-center rounded-2xl px-2 py-1.5 transition-all duration-150 active:scale-95 flex-1 min-h-[52px] ${
              isActive('/admin/complaints')
                ? 'bg-primary-container text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[22px] ${
                isActive('/admin/complaints') ? 'icon-filled' : ''
              }`}
            >
              assignment
            </span>
            <span className="text-[11px] font-medium mt-0.5 truncate">
              {t.nav.complaints}
            </span>
          </Link>
        )}

        {canViewCitizens && (
          <Link
            to="/admin/citizens"
            className={`flex flex-col items-center justify-center rounded-2xl px-2 py-1.5 transition-all duration-150 active:scale-95 flex-1 min-h-[52px] ${
              isActive('/admin/citizens')
                ? 'bg-primary-container text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[22px] ${
                isActive('/admin/citizens') ? 'icon-filled' : ''
              }`}
            >
              groups
            </span>
            <span className="text-[11px] font-medium mt-0.5 truncate">
              {t.nav.citizens}
            </span>
          </Link>
        )}

        {canViewAnalytics && (
          <Link
            to="/admin/analytics/wards"
            className={`flex flex-col items-center justify-center rounded-2xl px-2 py-1.5 transition-all duration-150 active:scale-95 flex-1 min-h-[52px] ${
              isActive('/admin/analytics')
                ? 'bg-primary-container text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[22px] ${
                isActive('/admin/analytics') ? 'icon-filled' : ''
              }`}
            >
              analytics
            </span>
            <span className="text-[11px] font-medium mt-0.5 truncate">
              {t.nav.analytics}
            </span>
          </Link>
        )}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center justify-center rounded-2xl px-2 py-1.5 transition-all duration-150 active:scale-95 flex-1 min-h-[52px] ${
            moreOpen ||
            isActive('/admin/reports') ||
            isActive('/admin/announcements') ||
            isActive('/admin/staff') ||
            isActive('/admin/settings')
              ? 'bg-primary-container text-on-primary'
              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[22px]">
            more_horiz
          </span>
          <span className="text-[11px] font-medium mt-0.5 truncate">
            {t.nav.more}
          </span>
        </button>
      </nav>

      {/* More Drawer / Modal */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full md:max-w-lg bg-surface-container-lowest rounded-t-3xl md:rounded-2xl p-5 ambient-float border border-outline-variant/40 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-fixed text-primary flex items-center justify-center font-bold text-sm">
                  {initials}
                </div>
                <div>
                  <p className="text-sm font-bold text-on-surface">
                    {profile?.full_name ?? 'Administrator'}
                  </p>
                  <p className="text-xs text-primary font-semibold">
                    {roleBadgeLabel} • {profile?.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={t.common.close}
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-2">
              {moreLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMoreOpen(false)}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                    isActive(item.to)
                      ? 'bg-primary-fixed/60 border-primary/30 text-primary'
                      : 'bg-surface-container-low/60 border-outline-variant/30 text-on-surface hover:bg-surface-container'
                  }`}
                >
                  <span className="w-10 h-10 rounded-xl bg-surface-container-lowest text-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">
                      {item.icon}
                    </span>
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-on-surface">
                      {item.label}
                    </p>
                    <p className="text-xs text-on-surface-variant truncate">
                      {item.desc}
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-outline text-[20px]">
                    chevron_right
                  </span>
                </Link>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-outline-variant/40 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ThemeToggle variant="pill" />
                <LanguageToggle />
              </div>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  void handleSignOut();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-error-container text-on-error-container text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                <span className="material-symbols-outlined text-[18px]">
                  logout
                </span>
                <span>{t.auth.logout}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminLayout;
