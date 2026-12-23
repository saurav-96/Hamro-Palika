import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { ThemeToggle } from '../../components/shared/ThemeToggle';
import { toNepaliDigits } from '../../types/database';

const ONBOARDING_SEEN_KEY = 'hamro_palika_onboarding_seen';

interface SlideSpec {
  icon: string;
  accentBg: string;
  accentColor: string;
  titleKey: 'slide1Title' | 'slide2Title' | 'slide3Title';
  descKey: 'slide1Desc' | 'slide2Desc' | 'slide3Desc';
}

const SLIDES: readonly SlideSpec[] = [
  {
    icon: 'location_city',
    accentBg: 'bg-primary-fixed',
    accentColor: 'text-primary',
    titleKey: 'slide1Title',
    descKey: 'slide1Desc',
  },
  {
    icon: 'add_a_photo',
    accentBg: 'bg-secondary-container',
    accentColor: 'text-secondary',
    titleKey: 'slide2Title',
    descKey: 'slide2Desc',
  },
  {
    icon: 'notifications_active',
    accentBg: 'bg-tertiary-fixed',
    accentColor: 'text-tertiary',
    titleKey: 'slide3Title',
    descKey: 'slide3Desc',
  },
];

export function OnboardingPage(): React.ReactElement {
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [currentSlide, setCurrentSlide] = useState(0);

  const finishOnboarding = () => {
    try {
      window.localStorage.setItem(ONBOARDING_SEEN_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    navigate('/login', { replace: true });
  };

  const handleNext = () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide((prev) => prev + 1);
    } else {
      finishOnboarding();
    }
  };

  const slide = SLIDES[currentSlide];
  const isLast = currentSlide === SLIDES.length - 1;
  const counterText =
    language === 'ne'
      ? `${toNepaliDigits(currentSlide + 1)} / ${toNepaliDigits(SLIDES.length)}`
      : `Slide ${currentSlide + 1} of ${SLIDES.length}`;

  return (
    <div className="bg-surface text-on-surface min-h-[100dvh] flex flex-col justify-between antialiased selection:bg-primary-fixed selection:text-on-primary-fixed">
      {/* Top Bar: Language Switcher & Skip */}
      <header className="w-full max-w-md mx-auto px-4 pt-5 pb-2 flex items-center justify-between">
        <div
          aria-label="Language switcher"
          className="inline-flex items-center bg-surface-container-low p-1 rounded-full border border-outline-variant/40"
          role="group"
        >
          <button
            type="button"
            onClick={() => setLanguage('ne')}
            className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md transition-all duration-200 ${
              language === 'ne'
                ? 'bg-primary-container text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            नेपाली
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md transition-all duration-200 ${
              language === 'en'
                ? 'bg-primary-container text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            English
          </button>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={finishOnboarding}
            className="px-3 py-2 rounded-xl font-label-lg text-label-lg text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-colors duration-200"
          >
            {t.common.skip}
          </button>
        </div>
      </header>

      {/* Main Onboarding Content */}
      <main className="flex-1 w-full max-w-md mx-auto px-4 py-4 flex flex-col justify-center">
        {/* Brand Identity Pill */}
        <div className="flex items-center justify-center gap-2 mb-4">
          <span className="material-symbols-outlined icon-filled text-primary-container text-[20px]">
            location_city
          </span>
          <span className="font-headline-sm text-headline-sm text-primary tracking-tight">
            {t.app.name}
          </span>
        </div>

        {/* Card */}
        <div className="bg-surface-container-lowest rounded-2xl p-5 ambient-card-shadow border border-outline-variant/25 flex flex-col items-center text-center transition-all duration-300">
          {/* Slide Step Badge */}
          <div className="w-full flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low text-primary font-label-sm text-label-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
              <span>{counterText}</span>
            </span>
            <span className="font-label-sm text-label-sm text-secondary bg-secondary-container/40 px-2.5 py-1 rounded-full">
              {t.app.initiative}
            </span>
          </div>

          {/* Civic Visual */}
          <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-gradient-to-br from-surface-container-low via-primary-fixed/40 to-secondary-container/30 mb-5 flex flex-col items-center justify-center relative p-6">
            <div className="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-primary-fixed/40" />
            <div className="absolute -bottom-8 -left-8 w-28 h-28 rounded-full bg-secondary-container/40" />
            <div
              className={`relative z-10 w-24 h-24 rounded-3xl ${slide.accentBg} ${slide.accentColor} flex items-center justify-center shadow-md`}
            >
              <span className="material-symbols-outlined icon-filled text-[48px]">
                {slide.icon}
              </span>
            </div>
            <p className="relative z-10 mt-4 text-xs font-semibold text-primary/80">
              {t.app.municipality}
            </p>
          </div>

          {/* Slide Headline & Description */}
          <div className="px-2 pb-2">
            <h1 className="font-headline-lg text-headline-lg text-on-surface mb-2">
              {t.onboarding[slide.titleKey]}
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              {t.onboarding[slide.descKey]}
            </p>
          </div>
        </div>

        {/* Slide Quick Preview Pills */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {SLIDES.map((item, idx) => (
            <button
              key={item.icon}
              type="button"
              onClick={() => setCurrentSlide(idx)}
              className={`text-left p-2.5 rounded-xl border transition-all duration-200 flex flex-col items-center text-center gap-1 ${
                idx === currentSlide
                  ? 'bg-primary-fixed/60 border-primary/30 text-primary'
                  : 'bg-surface-container-low/80 border-outline-variant/30 text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">
                {item.icon}
              </span>
              <span className="font-label-sm text-label-sm truncate w-full">
                {t.onboarding[item.titleKey]}
              </span>
            </button>
          ))}
        </div>
      </main>

      {/* Bottom Action Area */}
      <footer className="w-full max-w-md mx-auto px-4 pb-8 pt-2 flex flex-col items-center gap-5">
        <div
          aria-label="Onboarding slides"
          className="flex items-center justify-center gap-2"
          role="tablist"
        >
          {SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setCurrentSlide(idx)}
              className={`h-2.5 rounded-full transition-all duration-300 ${
                idx === currentSlide
                  ? 'w-7 bg-primary-container'
                  : 'w-2.5 bg-outline-variant/60 hover:bg-outline'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleNext}
          className="w-full min-h-[48px] px-6 py-3.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 ambient-button-shadow active:scale-[0.98] transition-all duration-200"
        >
          <span>{isLast ? t.onboarding.getStarted : t.common.next}</span>
          <span className="material-symbols-outlined text-[20px]">
            {isLast ? 'check_circle' : 'arrow_forward'}
          </span>
        </button>
      </footer>
    </div>
  );
}

export default OnboardingPage;
