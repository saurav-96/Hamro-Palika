import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';

export interface LoadingScreenProps {
  message?: string;
  fullScreen?: boolean;
}

export function LoadingScreen({
  message,
  fullScreen = true,
}: LoadingScreenProps): React.ReactElement {
  const { t } = useLanguage();

  return (
    <div
      className={`flex flex-col items-center justify-center bg-surface text-on-surface px-6 ${
        fullScreen ? 'min-h-[100dvh] w-full' : 'py-16 w-full'
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-primary text-on-primary ambient-button-shadow mb-6">
        <div className="absolute inset-0 rounded-2xl bg-primary animate-soft-pulse" />
        <span className="material-symbols-outlined icon-filled text-[40px] relative z-10">
          location_city
        </span>
      </div>

      <h1 className="text-xl font-bold tracking-tight text-primary mb-1">
        {t.app.name}
      </h1>
      <p className="text-xs text-on-surface-variant mb-6">
        {t.app.municipality}
      </p>

      <div className="w-48 h-1.5 rounded-full bg-surface-container-high overflow-hidden mb-3">
        <div className="h-full w-1/2 rounded-full bg-primary animate-progress-slide" />
      </div>

      <p className="text-sm text-on-surface-variant text-center">
        {message ?? t.app.loadingServices}
      </p>
    </div>
  );
}

export default LoadingScreen;
