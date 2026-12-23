import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../components/shared/Toast';
import { NetworkBanner } from '../../components/shared/NetworkBanner';
import { ThemeToggle } from '../../components/shared/ThemeToggle';
import { updateNotificationPreferences } from '../../services/authService';

type LegalModalType = 'privacy' | 'terms' | null;

export function SettingsPage(): React.ReactElement {
  const { user, profile, refreshProfile } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifyStatus, setNotifyStatus] = useState(
    profile?.notify_status ?? true
  );
  const [notifyResponses, setNotifyResponses] = useState(
    profile?.notify_responses ?? true
  );
  const [notifyAnnouncements, setNotifyAnnouncements] = useState(
    profile?.notify_announcements ?? true
  );
  const [savingPref, setSavingPref] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);

  useEffect(() => {
    if (!profile) return;
    setNotifyStatus(profile.notify_status);
    setNotifyResponses(profile.notify_responses);
    setNotifyAnnouncements(profile.notify_announcements);
  }, [profile]);

  const handleTogglePref = async (
    key: 'notify_status' | 'notify_responses' | 'notify_announcements',
    nextValue: boolean
  ) => {
    if (key === 'notify_status') setNotifyStatus(nextValue);
    if (key === 'notify_responses') setNotifyResponses(nextValue);
    if (key === 'notify_announcements') setNotifyAnnouncements(nextValue);

    if (!user) return;
    setSavingPref(true);
    try {
      await updateNotificationPreferences(user.id, { [key]: nextValue });
      await refreshProfile();
      showToast(
        language === 'ne'
          ? 'प्राथमिकता सुरक्षित गरियो।'
          : 'Preference saved.',
        'success',
        2000
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setSavingPref(false);
    }
  };

  return (
    <div className="bg-surface text-on-surface min-h-[100dvh] antialiased">
      <NetworkBanner />

      {/* TopAppBar */}
      <header className="sticky top-0 z-40 w-full bg-surface shadow-sm">
        <div className="flex justify-between items-center w-full px-4 h-16 max-w-3xl mx-auto">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label={t.common.back}
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-200"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <h1 className="font-headline-md text-headline-md font-bold tracking-tight text-primary truncate">
              {t.settings.title}
            </h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-5 pb-12">
        {/* 1) Language Selection Toggle */}
        <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-fixed flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined">translate</span>
              </div>
              <div>
                <h2 className="font-title-lg text-title-lg text-on-surface">
                  {t.settings.languageSection}
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {t.common.language}
                </p>
              </div>
            </div>

            <div
              aria-label={t.settings.languageSection}
              className="inline-flex p-1 rounded-full bg-surface-container-low self-start sm:self-auto"
              role="group"
            >
              <button
                type="button"
                onClick={() => setLanguage('ne')}
                className={`px-4 py-2 rounded-full font-label-lg text-label-lg transition-all duration-200 active:scale-95 ${
                  language === 'ne'
                    ? 'bg-primary-container text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.common.nepali}
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-4 py-2 rounded-full font-label-lg text-label-lg transition-all duration-200 active:scale-95 ${
                  language === 'en'
                    ? 'bg-primary-container text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.common.english}
              </button>
            </div>
          </div>
        </section>

        {/* 1.5) Appearance & Theme Toggle */}
        <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-tertiary-fixed flex items-center justify-center text-tertiary shrink-0">
                <span className="material-symbols-outlined icon-filled">
                  contrast
                </span>
              </div>
              <div>
                <h2 className="font-title-lg text-title-lg text-on-surface">
                  {t.settings.themeSection}
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {t.settings.themeDesc}
                </p>
              </div>
            </div>

            <ThemeToggle variant="segmented" className="self-start sm:self-auto" />
          </div>
        </section>

        {/* 2) Notification Preferences */}
        <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25 space-y-3">
          <div className="flex items-center gap-2 pb-1">
            <span className="material-symbols-outlined text-primary">
              notifications_active
            </span>
            <h2 className="font-title-lg text-title-lg text-on-surface">
              {t.settings.notificationPrefs}
            </h2>
          </div>

          <div className="divide-y divide-surface-container">
            <div className="flex items-center justify-between py-3 gap-4">
              <div>
                <p className="font-title-md text-title-md text-on-surface">
                  {t.settings.prefStatusUpdates}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifyStatus}
                disabled={savingPref}
                onClick={() =>
                  void handleTogglePref('notify_status', !notifyStatus)
                }
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                  notifyStatus
                    ? 'bg-primary-container'
                    : 'bg-surface-container-high'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-sm transition duration-200 ease-in-out mt-1 ml-1 ${
                    notifyStatus
                      ? 'translate-x-5 bg-on-primary'
                      : 'translate-x-0 bg-outline'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between py-3 gap-4">
              <div>
                <p className="font-title-md text-title-md text-on-surface">
                  {t.settings.prefAdminResponses}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifyResponses}
                disabled={savingPref}
                onClick={() =>
                  void handleTogglePref('notify_responses', !notifyResponses)
                }
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                  notifyResponses
                    ? 'bg-primary-container'
                    : 'bg-surface-container-high'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-sm transition duration-200 ease-in-out mt-1 ml-1 ${
                    notifyResponses
                      ? 'translate-x-5 bg-on-primary'
                      : 'translate-x-0 bg-outline'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between py-3 gap-4">
              <div>
                <p className="font-title-md text-title-md text-on-surface">
                  {t.settings.prefCivicNotices}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifyAnnouncements}
                disabled={savingPref}
                onClick={() =>
                  void handleTogglePref(
                    'notify_announcements',
                    !notifyAnnouncements
                  )
                }
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                  notifyAnnouncements
                    ? 'bg-primary-container'
                    : 'bg-surface-container-high'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-sm transition duration-200 ease-in-out mt-1 ml-1 ${
                    notifyAnnouncements
                      ? 'translate-x-5 bg-on-primary'
                      : 'translate-x-0 bg-outline'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* 3) Legal & Info Links */}
        <section className="bg-surface-container-lowest rounded-xl p-2 shadow-sm border border-outline-variant/25">
          <div className="px-3 pt-2 pb-1">
            <h2 className="font-label-md text-label-md text-on-surface-variant">
              {t.settings.legalInfo}
            </h2>
          </div>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-surface-container-low active:scale-[0.99] transition-all duration-200 text-left"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-primary">
                  shield_person
                </span>
                <span className="font-title-md text-title-md text-on-surface">
                  {t.profile.privacyPolicy}
                </span>
              </div>
              <span className="material-symbols-outlined text-on-surface-variant">
                chevron_right
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-surface-container-low active:scale-[0.99] transition-all duration-200 text-left"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-primary">
                  gavel
                </span>
                <span className="font-title-md text-title-md text-on-surface">
                  {t.settings.termsConditions}
                </span>
              </div>
              <span className="material-symbols-outlined text-on-surface-variant">
                chevron_right
              </span>
            </button>
          </div>
        </section>

        {/* 4) About Hamro Palika Card */}
        <section className="bg-tertiary-fixed rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-on-tertiary-fixed-variant text-on-tertiary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined">
                volunteer_activism
              </span>
            </div>
            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-on-tertiary-fixed-variant/10 text-on-tertiary-fixed-variant font-label-sm text-label-sm">
                {t.app.initiative}
              </span>
              <h2 className="font-title-lg text-title-lg text-on-tertiary-fixed">
                {t.settings.aboutTitle}
              </h2>
            </div>
          </div>
          <p className="font-body-md text-body-md text-on-tertiary-fixed leading-relaxed">
            {t.settings.aboutDesc}
          </p>

          {/* Developer Credit */}
          <div className="pt-3 mt-2 border-t border-on-tertiary-fixed-variant/20 space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-on-tertiary-fixed-variant">
                code
              </span>
              <p className="font-title-md text-title-md text-on-tertiary-fixed">
                {language === 'ne'
                  ? 'निर्माता: SAURAV BHUSAL'
                  : 'Created by SAURAV BHUSAL'}
              </p>
            </div>
            <p className="font-body-sm text-body-sm text-on-tertiary-fixed-variant">
              {language === 'ne'
                ? 'यस्तै प्रकारका वेबसाइट तथा मोबाइल एप सेवाहरूको लागि सम्पर्क गर्नुहोस्:'
                : 'For similar types of web & mobile application services, get in touch:'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <a
                href="https://saurav-bhusal.com.np"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest text-primary font-label-md text-label-md shadow-xs hover:bg-primary-fixed transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">
                  language
                </span>
                <span>saurav-bhusal.com.np</span>
              </a>
              <a
                href="tel:9766271244"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest text-primary font-label-md text-label-md shadow-xs hover:bg-primary-fixed transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">
                  call
                </span>
                <span>9766271244</span>
              </a>
            </div>
          </div>
        </section>

        {/* 5) Contact & Version */}
        <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25 space-y-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">
              contact_support
            </span>
            <h2 className="font-title-lg text-title-lg text-on-surface">
              {t.settings.contactOffice}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-container-low">
              <span className="material-symbols-outlined text-primary">
                location_on
              </span>
              <div className="min-w-0">
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  {t.settings.contactOffice}
                </p>
                <p className="font-title-md text-title-md text-on-surface">
                  {t.settings.officeAddress}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-container-low">
              <span className="material-symbols-outlined text-primary">
                info
              </span>
              <div className="min-w-0">
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  {t.profile.aboutApp}
                </p>
                <p className="font-title-md text-title-md text-on-surface">
                  {t.app.version}
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Privacy Policy / Terms Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 backdrop-blur-sm p-4"
        >
          <div className="bg-surface-container-lowest w-full max-w-lg rounded-2xl p-6 ambient-float border border-outline-variant/30 space-y-4 max-h-[85dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-headline-sm text-headline-sm text-on-surface">
                {legalModal === 'privacy'
                  ? t.profile.privacyPolicy
                  : t.settings.termsConditions}
              </h2>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label={t.common.close}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-3 text-sm text-on-surface-variant leading-relaxed">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    {language === 'ne'
                      ? `${t.app.name} पोर्टलमा तपाईंले प्रदान गर्नुभएको व्यक्तिगत विवरण (नाम, इमेल, वडा नं., ठेगाना र गुनासो विवरण) केवल गुनासो व्यवस्थापन, प्रगति ट्र्याकिङ र आधिकारिक सूचना प्रवाहका लागि मात्र प्रयोग गरिन्छ।`
                      : `Personal information provided on ${t.app.name} (name, email, ward number, address, and complaint details) is used solely for grievance redressal, progress tracking, and official civic notifications.`}
                  </p>
                  <p>
                    {language === 'ne'
                      ? 'तपाईंको गुनासोमा संलग्न फोटोहरू निजी भण्डारणमा सुरक्षित राखिन्छन् र सम्बन्धित अधिकृत कर्मचारीले मात्र हेर्न सक्छन्।'
                      : 'Photos attached to complaints are stored in private storage buckets and accessible only to you and authorized municipal staff.'}
                  </p>
                </>
              ) : (
                <>
                  <p>
                    {language === 'ne'
                      ? `यो पोर्टल ${t.app.municipality} क्षेत्रका नागरिकहरूले वास्तविक स्थानीय समस्याहरू दर्ता गर्न र समाधानको स्थिति ट्र्याक गर्नका लागि हो।`
                      : `This portal is intended for citizens of ${t.app.municipality} to report genuine local civic issues and track their resolution.`}
                  </p>
                  <p>
                    {language === 'ne'
                      ? 'झुटो, भ्रामक वा अपमानजनक सामग्री पेश गर्ने खाताहरू निलम्बन वा निष्क्रिय गर्न सकिनेछ।'
                      : 'Accounts submitting false, misleading, or abusive content may be restricted or deactivated.'}
                  </p>
                </>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-5 py-2 rounded-xl bg-primary-container text-on-primary text-sm font-semibold"
              >
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SettingsPage;
