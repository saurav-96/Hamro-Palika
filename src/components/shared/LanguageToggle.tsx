import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';

export interface LanguageToggleProps {
  className?: string;
  compact?: boolean;
}

export function LanguageToggle({
  className = '',
  compact = false,
}: LanguageToggleProps): React.ReactElement {
  const { language, toggleLanguage } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={
        language === 'ne' ? 'Switch language to English' : 'भाषा नेपालीमा बदल्नुहोस्'
      }
      className={`inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container-low transition-colors ${className}`}
    >
      <span className="material-symbols-outlined text-[16px] text-primary">
        translate
      </span>
      {compact ? (
        <span>{language === 'ne' ? 'EN' : 'ने'}</span>
      ) : (
        <span>{language === 'ne' ? 'English' : 'नेपाली'}</span>
      )}
    </button>
  );
}

export default LanguageToggle;
