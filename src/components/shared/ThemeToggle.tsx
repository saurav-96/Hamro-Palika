import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';

export interface ThemeToggleProps {
  variant?: 'icon' | 'pill' | 'segmented';
  className?: string;
}

export function ThemeToggle({
  variant = 'icon',
  className = '',
}: ThemeToggleProps): React.ReactElement {
  const { theme, isDark, setTheme, toggleTheme } = useTheme();
  const { t } = useLanguage();

  const toggleLabel = isDark ? t.settings.lightMode : t.settings.darkMode;

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label={t.settings.themeSection}
        className={`inline-flex p-1 rounded-full bg-surface-container-low border border-outline-variant/40 ${className}`}
      >
        <button
          type="button"
          onClick={() => setTheme('light')}
          aria-pressed={!isDark}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-label-lg text-label-lg transition-all duration-200 active:scale-95 ${
            !isDark
              ? 'bg-primary-container text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[18px] icon-filled">
            light_mode
          </span>
          <span>{t.settings.lightMode}</span>
        </button>
        <button
          type="button"
          onClick={() => setTheme('dark')}
          aria-pressed={isDark}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-label-lg text-label-lg transition-all duration-200 active:scale-95 ${
            isDark
              ? 'bg-primary-container text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[18px] icon-filled">
            dark_mode
          </span>
          <span>{t.settings.darkMode}</span>
        </button>
      </div>
    );
  }

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={toggleLabel}
        title={toggleLabel}
        data-theme-state={theme}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container border border-outline-variant/50 dark:bg-surface-container-low/80 dark:border-white/10 dark:hover:border-primary/40 text-xs font-semibold text-on-surface transition-all duration-200 active:scale-95 ${className}`}
      >
        <span
          className={`material-symbols-outlined icon-filled text-[17px] transition-transform duration-300 ${
            isDark ? 'text-tertiary rotate-0' : 'text-primary -rotate-12'
          }`}
        >
          {isDark ? 'light_mode' : 'dark_mode'}
        </span>
        <span>{toggleLabel}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={toggleLabel}
      title={toggleLabel}
      data-theme-state={theme}
      className={`w-10 h-10 rounded-full bg-surface-container-low hover:bg-surface-container border border-outline-variant/40 dark:bg-surface-container-low/80 dark:border-white/10 dark:hover:border-primary/40 dark:shadow-[0_0_16px_rgba(45,118,246,0.16)] flex items-center justify-center transition-all duration-200 active:scale-95 ${
        isDark ? 'text-tertiary' : 'text-primary'
      } ${className}`}
    >
      <span
        className={`material-symbols-outlined icon-filled text-[20px] transition-transform duration-300 ${
          isDark ? 'rotate-0 scale-105' : '-rotate-12'
        }`}
      >
        {isDark ? 'light_mode' : 'dark_mode'}
      </span>
    </button>
  );
}

export default ThemeToggle;
