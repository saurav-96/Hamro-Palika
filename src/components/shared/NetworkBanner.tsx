import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

export function NetworkBanner(): React.ReactElement | null {
  const { isOnline } = useNetworkStatus();
  const { t } = useLanguage();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="alert"
      className="w-full bg-error text-on-error px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-2 z-50"
    >
      <span className="material-symbols-outlined text-[18px] shrink-0">
        wifi_off
      </span>
      <span>{t.app.offlineNotice}</span>
    </div>
  );
}

export default NetworkBanner;
