import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNotifications } from '../contexts/NotificationContext';
import { LanguageToggle } from '../components/shared/LanguageToggle';
import { NetworkBanner } from '../components/shared/NetworkBanner';
import { ThemeToggle } from '../components/shared/ThemeToggle';

export interface CitizenLayoutProps {
  children?: React.ReactNode;
}

interface NavTabItem {
  to: string;
  icon: string;
  label: string;
  isSubmit?: boolean;
  badgeCount?: number;
}

export function CitizenLayout({
  children,
}: CitizenLayoutProps): React.ReactElement {
  const { profile } = useAuth();
  const { isCitizenNavVisible } = useAppSettings();
  const { language, t } = useLanguage();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();

  const firstName =
    profile?.full_name?.trim().split(/\s+/)[0] ||
    (language === 'ne' ? 'नागरिक' : 'Citizen');

  const navItems: NavTabItem[] = (
    [
      { key: 'home' as const, to: '/home', icon: 'home', label: t.nav.home },
      { key: 'complaints' as const, to: '/complaints', icon: 'assignment', label: t.nav.complaints },
      { key: 'submit' as const, to: '/submit', icon: 'add_circle', label: t.nav.submit, isSubmit: true },
      {
        key: 'alerts' as const,
        to: '/alerts',
        icon: 'notifications',
        label: t.nav.alerts,
        badgeCount: unreadCount,
      },
      { key: 'profile' as const, to: '/profile', icon: 'person', label: t.nav.profile },
    ]
  ).filter((item) => isCitizenNavVisible(item.key));

  return (
    <div className="min-h-[100dvh] bg-background text-on-background flex flex-col pb-24 md:pb-10 antialiased">
      <NetworkBanner />

      {/* Top Sticky Header */}
      <header className="sticky top-0 z-40 w-full bg-surface shadow-sm">
        <div className="max-w-6xl mx-auto flex justify-between items-center w-full px-4 py-3 gap-3">
          {/* Brand & Greeting */}
          <Link to="/home" className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary-fixed flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined icon-filled">
                location_city
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-headline-md font-headline-md font-extrabold tracking-tight text-primary block leading-none truncate">
                {t.app.name}
              </span>
              <span className="text-body-sm text-on-surface-variant block truncate mt-0.5">
                {t.citizenHome.greeting}, {firstName}!
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Cluster */}
          <nav
            aria-label="Citizen desktop navigation"
            className="hidden md:flex items-center gap-1.5"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative px-3 py-2 rounded-xl font-label-lg text-label-lg flex items-center gap-2 transition-all duration-200 active:scale-95 ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        isActive || item.isSubmit ? 'icon-filled' : ''
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                    {item.badgeCount && item.badgeCount > 0 ? (
                      <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error text-[10px] font-bold flex items-center justify-center">
                        {item.badgeCount > 99 ? '99+' : item.badgeCount}
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Trailing Actions: Theme Toggle, Language Toggle, Notification Bell, User Avatar */}
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <LanguageToggle compact className="hidden sm:inline-flex" />

            <button
              type="button"
              onClick={() => navigate('/alerts')}
              aria-label={t.nav.alerts}
              className="relative w-10 h-10 rounded-full bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface transition-all duration-200 active:scale-95"
            >
              <span className="material-symbols-outlined">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[10px] h-2.5 px-1 rounded-full bg-error ring-2 ring-surface flex items-center justify-center text-[9px] font-bold text-on-error" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/profile')}
              aria-label={t.nav.profile}
              className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-primary-fixed shadow-sm bg-surface-container flex items-center justify-center text-primary hover:ring-primary-container transition-all"
            >
              {profile?.profile_image ? (
                <img
                  src={profile.profile_image}
                  alt={profile.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="material-symbols-outlined icon-filled text-[22px]">
                  person
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 pt-5">
        {children ?? <Outlet />}
      </main>

      {/* BottomNavBar (Mobile Only — 5 tabs) */}
      <nav
        aria-label="Citizen bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 w-full z-50 flex justify-around items-center px-2 py-2 bg-surface-container-lowest shadow-md border-t border-outline-variant/20 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center rounded-2xl px-2 py-1.5 active:scale-95 transition-all duration-200 flex-1 min-h-[52px] touch-manipulation select-none ${
                isActive
                  ? 'bg-primary-container text-on-primary-container'
                  : item.isSubmit
                    ? 'text-primary hover:bg-surface-container'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="relative flex items-center justify-center">
                  <span
                    className={`material-symbols-outlined ${
                      item.isSubmit ? 'text-[28px]' : 'text-[22px]'
                    } ${isActive || item.isSubmit ? 'icon-filled' : ''}`}
                  >
                    {item.icon}
                  </span>
                  {item.badgeCount && item.badgeCount > 0 ? (
                    <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-error text-on-error text-[10px] font-bold flex items-center justify-center ring-2 ring-surface-container-lowest">
                      {item.badgeCount > 9 ? '9+' : item.badgeCount}
                    </span>
                  ) : null}
                </div>
                <span
                  className={`font-label-sm text-label-sm mt-0.5 truncate max-w-full ${
                    item.isSubmit ? 'font-semibold' : ''
                  }`}
                >
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default CitizenLayout;
