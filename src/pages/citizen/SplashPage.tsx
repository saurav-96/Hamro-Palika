import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';

const ONBOARDING_SEEN_KEY = 'hamro_palika_onboarding_seen';

export function SplashPage(): React.ReactElement {
  const { user, profile, loading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;

    const timer = window.setTimeout(() => {
      if (user) {
        if (profile?.role === 'staff' || profile?.role === 'super_admin') {
          navigate('/admin/dashboard', { replace: true });
        } else {
          navigate('/home', { replace: true });
        }
        return;
      }

      let hasSeenOnboarding = false;
      try {
        hasSeenOnboarding =
          window.localStorage.getItem(ONBOARDING_SEEN_KEY) === 'true';
      } catch {
        hasSeenOnboarding = false;
      }

      navigate(hasSeenOnboarding ? '/login' : '/onboarding', { replace: true });
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [loading, user, profile, navigate]);

  return (
    <div className="bg-surface text-on-surface min-h-[100dvh] flex flex-col justify-between overflow-hidden relative select-none">
      {/* Atmospheric tonal background */}
      <div className="absolute inset-0 bg-gradient-to-b from-surface-container-low via-surface to-surface-container-lowest pointer-events-none" />

      {/* Top decorative civic accent */}
      <div className="relative z-10 w-full pt-8 px-6 flex justify-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-secondary-container/50 text-on-secondary-fixed-variant">
          <span className="w-2 h-2 rounded-full bg-secondary" />
          <span className="font-label-sm text-label-sm">
            {t.app.initiative}
          </span>
        </div>
      </div>

      {/* Centered App Logo & Identity */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center max-w-md mx-auto w-full">
        <div className="relative mb-6">
          <div className="w-24 h-24 rounded-3xl bg-primary-container shadow-lg flex items-center justify-center relative overflow-hidden">
            <div className="absolute -bottom-4 -right-4 w-14 h-14 rounded-full bg-secondary/30" />
            <div className="absolute -top-3 -left-3 w-10 h-10 rounded-full bg-primary-fixed/20" />
            <span className="material-symbols-outlined icon-filled text-on-primary text-5xl">
              location_city
            </span>
          </div>
          <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-xl bg-secondary-container border-2 border-surface flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined icon-filled text-on-secondary-fixed-variant text-base">
              water_drop
            </span>
          </div>
        </div>

        <h1 className="font-display-lg text-display-lg text-primary tracking-tight">
          {t.app.nameEn}
        </h1>
        <p className="font-title-lg text-title-lg text-on-surface mt-1">
          {t.app.name}
        </p>

        <div className="mt-6 space-y-1.5">
          <p className="font-title-md text-title-md text-secondary">
            {t.app.tagline}
          </p>
          <p className="font-label-lg text-label-lg text-on-surface-variant">
            {t.app.municipality}
          </p>
        </div>
      </main>

      {/* Footer: Civic Landscape Illustration + Loading Indicator */}
      <footer className="relative z-10 w-full flex flex-col items-center">
        <div className="w-full max-w-lg px-4 mb-2">
          <div className="w-full h-32 rounded-2xl bg-gradient-to-t from-primary-fixed/40 via-secondary-container/25 to-transparent overflow-hidden relative flex items-end justify-center">
            <svg
              viewBox="0 0 400 110"
              className="w-full h-full"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0,85 Q75,35 165,68 T320,52 T400,72 L400,110 L0,110 Z"
                fill="#91f8b6"
                opacity="0.45"
              />
              <path
                d="M0,92 Q95,55 200,82 T400,68 L400,110 L0,110 Z"
                fill="#006d3e"
                opacity="0.18"
              />
              <path
                d="M0,98 Q120,86 240,98 T400,90 L400,110 L0,110 Z"
                fill="#1769aa"
                opacity="0.22"
              />
            </svg>
          </div>
        </div>

        <div className="w-full max-w-xs px-6 pb-10 pt-3 flex flex-col items-center gap-3">
          <div className="w-36 h-1.5 bg-surface-container-high rounded-full overflow-hidden relative">
            <div className="w-16 h-full bg-primary-container rounded-full animate-progress-slide" />
          </div>
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            {t.app.loadingServices}
          </span>
        </div>
      </footer>
    </div>
  );
}

export default SplashPage;
