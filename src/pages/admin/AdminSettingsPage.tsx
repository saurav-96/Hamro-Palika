import React, { useEffect, useMemo, useState } from 'react';
import { en as baseEn } from '../../i18n/en';
import { ne as baseNe, type TranslationSchema } from '../../i18n/ne';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../components/shared/Toast';
import { toNepaliDigits } from '../../types/database';
import {
  type AdminNavKey,
  type CitizenNavKey,
  type DeepPartial,
  type SiteConfig,
} from '../../services/settingsService';

type SettingsTab = 'branding' | 'menus' | 'sections' | 'categories' | 'advanced';

interface BilingualFieldSpec {
  section: keyof TranslationSchema;
  key: string;
  labelEn: string;
  labelNe: string;
  multiline?: boolean;
}

const BRANDING_FIELDS: BilingualFieldSpec[] = [
  { section: 'app', key: 'name', labelEn: 'App Name', labelNe: 'एपको नाम' },
  { section: 'app', key: 'municipality', labelEn: 'Palika / Office Name', labelNe: 'पालिका / कार्यालयको नाम' },
  { section: 'app', key: 'initiative', labelEn: 'Initiative Badge', labelNe: 'पहल ब्याज' },
  { section: 'app', key: 'tagline', labelEn: 'Tagline', labelNe: 'नारा / ट्यागलाइन' },
  { section: 'app', key: 'civicService', labelEn: 'Civic Service Subtitle', labelNe: 'नागरिक सेवा उपशीर्षक' },
  { section: 'app', key: 'adminPortal', labelEn: 'Admin Portal Title', labelNe: 'प्रशासनिक पोर्टल शीर्षक' },
  { section: 'settings', key: 'aboutTitle', labelEn: 'About Section Title', labelNe: 'जानकारी खण्ड शीर्षक' },
  { section: 'settings', key: 'aboutDesc', labelEn: 'About Description', labelNe: 'जानकारी विवरण', multiline: true },
  { section: 'settings', key: 'contactOffice', labelEn: 'Contact Office Heading', labelNe: 'सम्पर्क कार्यालय शीर्षक' },
  { section: 'settings', key: 'officeAddress', labelEn: 'Office Address', labelNe: 'कार्यालय ठेगाना' },
];

const CITIZEN_MENU_ITEMS: Array<{
  key: CitizenNavKey;
  icon: string;
  locked?: boolean;
}> = [
  { key: 'home', icon: 'home', locked: true },
  { key: 'complaints', icon: 'assignment' },
  { key: 'submit', icon: 'add_circle' },
  { key: 'alerts', icon: 'notifications' },
  { key: 'profile', icon: 'person', locked: true },
];

const ADMIN_MENU_ITEMS: Array<{
  key: AdminNavKey | 'more';
  icon: string;
  canToggle?: boolean;
}> = [
  { key: 'dashboard', icon: 'dashboard', canToggle: false },
  { key: 'complaints', icon: 'assignment', canToggle: true },
  { key: 'citizens', icon: 'group', canToggle: true },
  { key: 'analytics', icon: 'analytics', canToggle: true },
  { key: 'wards', icon: 'map', canToggle: true },
  { key: 'categories', icon: 'donut_large', canToggle: true },
  { key: 'reports', icon: 'summarize', canToggle: true },
  { key: 'announcements', icon: 'campaign', canToggle: true },
  { key: 'staff', icon: 'badge', canToggle: true },
  { key: 'settings', icon: 'tune', canToggle: false },
  { key: 'more', icon: 'more_horiz', canToggle: false },
];

const SECTION_TITLE_FIELDS: BilingualFieldSpec[] = [
  { section: 'citizenHome', key: 'greeting', labelEn: 'Citizen Greeting', labelNe: 'नागरिक अभिवादन' },
  { section: 'citizenHome', key: 'heroSubtitle', labelEn: 'Dashboard Hero Subtitle', labelNe: 'ड्यासबोर्ड उपशीर्षक' },
  { section: 'citizenHome', key: 'submitCta', labelEn: 'Submit CTA Button', labelNe: 'गुनासो दर्ता बटन' },
  { section: 'citizenHome', key: 'quickAccess', labelEn: 'Quick Access Section', labelNe: 'छिटो पहुँच खण्ड' },
  { section: 'citizenHome', key: 'recentActivity', labelEn: 'Recent Activity Section', labelNe: 'हालका गतिविधि खण्ड' },
  { section: 'submitComplaint', key: 'title', labelEn: 'Submit Complaint Page Title', labelNe: 'गुनासो दर्ता पृष्ठ शीर्षक' },
  { section: 'submitComplaint', key: 'stepCategory', labelEn: 'Step 1 Heading', labelNe: 'चरण १ शीर्षक' },
  { section: 'submitComplaint', key: 'stepDescription', labelEn: 'Step 2 Heading', labelNe: 'चरण २ शीर्षक' },
  { section: 'submitComplaint', key: 'stepLocation', labelEn: 'Step 3 Heading', labelNe: 'चरण ३ शीर्षक' },
  { section: 'submitComplaint', key: 'stepPhotos', labelEn: 'Step 4 Heading', labelNe: 'चरण ४ शीर्षक' },
  { section: 'myComplaints', key: 'title', labelEn: 'My Complaints Title', labelNe: 'मेरा गुनासोहरू शीर्षक' },
  { section: 'complaintDetails', key: 'title', labelEn: 'Complaint Details Title', labelNe: 'गुनासो विवरण शीर्षक' },
  { section: 'notifications', key: 'title', labelEn: 'Notifications Title', labelNe: 'सूचनाहरू शीर्षक' },
  { section: 'profile', key: 'title', labelEn: 'Profile Title', labelNe: 'प्रोफाइल शीर्षक' },
  { section: 'settings', key: 'title', labelEn: 'Settings & About Title', labelNe: 'सेटिङ्स र जानकारी शीर्षक' },
  { section: 'adminDashboard', key: 'title', labelEn: 'Admin Dashboard Title', labelNe: 'प्रशासनिक ड्यासबोर्ड शीर्षक' },
  { section: 'adminComplaints', key: 'title', labelEn: 'Complaint Management Title', labelNe: 'गुनासो व्यवस्थापन शीर्षक' },
  { section: 'adminCitizens', key: 'title', labelEn: 'Citizen Management Title', labelNe: 'नागरिक व्यवस्थापन शीर्षक' },
  { section: 'adminWards', key: 'title', labelEn: 'Ward Analytics Title', labelNe: 'वडा विश्लेषण शीर्षक' },
  { section: 'adminCategories', key: 'title', labelEn: 'Category Analytics Title', labelNe: 'विषयगत विश्लेषण शीर्षक' },
  { section: 'adminReports', key: 'title', labelEn: 'Reports & Export Title', labelNe: 'प्रतिवेदन शीर्षक' },
  { section: 'adminStaff', key: 'title', labelEn: 'Staff Management Title', labelNe: 'कर्मचारी व्यवस्थापन शीर्षक' },
  { section: 'adminAnnouncements', key: 'title', labelEn: 'Announcements Title', labelNe: 'सार्वजनिक सूचना शीर्षक' },
];

const CATEGORY_KEYS = Object.keys(baseEn.categories) as Array<keyof TranslationSchema['categories']>;
const STATUS_KEYS = Object.keys(baseEn.statuses) as Array<keyof TranslationSchema['statuses']>;
const ALL_SECTIONS = Object.keys(baseEn) as Array<keyof TranslationSchema>;

function getDraftValue(
  draft: SiteConfig,
  lang: 'en' | 'ne',
  section: keyof TranslationSchema,
  key: string
): string {
  const overrideSection = draft.overrides[lang][section] as Record<string, string> | undefined;
  if (overrideSection && typeof overrideSection[key] === 'string') {
    return overrideSection[key];
  }
  const baseDict = lang === 'ne' ? baseNe : baseEn;
  return ((baseDict[section] as Record<string, string>) ?? {})[key] ?? '';
}

function setDraftValue(
  draft: SiteConfig,
  lang: 'en' | 'ne',
  section: keyof TranslationSchema,
  key: string,
  value: string
): SiteConfig {
  const baseDict = lang === 'ne' ? baseNe : baseEn;
  const baseVal = ((baseDict[section] as Record<string, string>) ?? {})[key] ?? '';

  const langOverrides: DeepPartial<TranslationSchema> = {
    ...draft.overrides[lang],
  };
  const currentSection = {
    ...((langOverrides[section] as Record<string, string> | undefined) ?? {}),
  };

  if (value === baseVal || value.trim() === '') {
    delete currentSection[key];
  } else {
    currentSection[key] = value;
  }

  if (Object.keys(currentSection).length === 0) {
    delete (langOverrides as Record<string, unknown>)[section];
  } else {
    (langOverrides as Record<string, unknown>)[section] = currentSection;
  }

  // Keep app.nameEn synced when editing app.name in English
  if (lang === 'en' && section === 'app' && key === 'name') {
    const enApp = { ...((langOverrides.app as Record<string, string> | undefined) ?? {}) };
    if (value.trim() && value !== baseEn.app.nameEn) {
      enApp.nameEn = value;
    } else {
      delete enApp.nameEn;
    }
    if (Object.keys(enApp).length > 0) {
      (langOverrides as Record<string, unknown>).app = enApp;
    }
  }

  return {
    ...draft,
    overrides: {
      ...draft.overrides,
      [lang]: langOverrides,
    },
  };
}

export function AdminSettingsPage(): React.ReactElement {
  const { config, saving, updateConfig, resetConfig } = useAppSettings();
  const { language, t } = useLanguage();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<SettingsTab>('branding');
  const [draft, setDraft] = useState<SiteConfig>(config);
  const [advancedSection, setAdvancedSection] = useState<keyof TranslationSchema>('app');
  const [advancedSearch, setAdvancedSearch] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const handleFieldChange = (
    lang: 'en' | 'ne',
    section: keyof TranslationSchema,
    key: string,
    value: string
  ) => {
    setDraft((prev) => setDraftValue(prev, lang, section, key, value));
  };

  const toggleCitizenNav = (key: CitizenNavKey) => {
    if (key === 'home' || key === 'profile') return;
    setDraft((prev) => {
      const exists = prev.hiddenCitizenNav.includes(key);
      return {
        ...prev,
        hiddenCitizenNav: exists
          ? prev.hiddenCitizenNav.filter((k) => k !== key)
          : [...prev.hiddenCitizenNav, key],
      };
    });
  };

  const toggleAdminNav = (key: AdminNavKey) => {
    if (key === 'dashboard' || key === 'settings') return;
    setDraft((prev) => {
      const exists = prev.hiddenAdminNav.includes(key);
      return {
        ...prev,
        hiddenAdminNav: exists
          ? prev.hiddenAdminNav.filter((k) => k !== key)
          : [...prev.hiddenAdminNav, key],
      };
    });
  };

  const handleSave = async () => {
    try {
      await updateConfig(draft);
      showToast(t.adminSettings.savedSuccess, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    }
  };

  const handleReset = async () => {
    try {
      const reset = await resetConfig();
      setDraft(reset);
      setConfirmReset(false);
      showToast(t.adminSettings.resetSuccess, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    }
  };

  const advancedKeys = useMemo(() => {
    const keys = Object.keys(baseEn[advancedSection]);
    const q = advancedSearch.trim().toLowerCase();
    if (!q) return keys;
    return keys.filter((k) => {
      const enVal = ((baseEn[advancedSection] as Record<string, string>)[k] ?? '').toLowerCase();
      const neVal = ((baseNe[advancedSection] as Record<string, string>)[k] ?? '').toLowerCase();
      return k.toLowerCase().includes(q) || enVal.includes(q) || neVal.includes(q);
    });
  }, [advancedSection, advancedSearch]);

  const tabs: Array<{ id: SettingsTab; icon: string; label: string }> = [
    { id: 'branding', icon: 'palette', label: t.adminSettings.tabBranding },
    { id: 'menus', icon: 'menu_open', label: t.adminSettings.tabMenus },
    { id: 'sections', icon: 'title', label: t.adminSettings.tabSections },
    { id: 'categories', icon: 'category', label: t.adminSettings.tabCategories },
    { id: 'advanced', icon: 'edit_note', label: t.adminSettings.tabAdvanced },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-fixed text-primary text-[11px] font-bold mb-1.5">
            <span className="material-symbols-outlined icon-filled text-[14px]">
              admin_panel_settings
            </span>
            <span>{t.app.superAdmin}</span>
          </div>
          <h1 className="font-headline-lg text-2xl font-bold text-on-surface">
            {t.adminSettings.title}
          </h1>
          <p className="text-sm text-on-surface-variant mt-0.5">
            {t.adminSettings.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            disabled={saving}
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-container text-on-surface-variant hover:bg-error-container hover:text-on-error-container text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">
              restart_alt
            </span>
            <span>{t.adminSettings.resetDefaults}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-sm font-semibold shadow-sm active:scale-[0.98] transition-all disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">save</span>
            <span>{saving ? t.common.loading : t.adminSettings.saveAll}</span>
          </button>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
                active
                  ? 'bg-primary-container text-on-primary shadow-sm'
                  : 'bg-surface-container-lowest text-on-surface-variant border border-outline-variant/30 hover:bg-surface-container-low'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: BRANDING & WARDS */}
      {activeTab === 'branding' && (
        <div className="space-y-5">
          {/* Ward Count Card */}
          <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-outline-variant/25 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center">
                <span className="material-symbols-outlined">pin_drop</span>
              </div>
              <div>
                <h2 className="font-title-lg text-base font-bold text-on-surface">
                  {t.adminSettings.wardCountLabel}
                </h2>
                <p className="text-xs text-on-surface-variant">
                  {language === 'ne'
                    ? 'वडा छनोट मेनुमा केवल वडा नं. १, वडा नं. २ ... मात्र देखाइनेछ।'
                    : 'Ward selectors display only Ward No. 1, Ward No. 2, etc. (no place names).'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <input
                type="number"
                min={1}
                max={35}
                value={draft.wardCount}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(35, Number(e.target.value) || 1));
                  setDraft((prev) => ({ ...prev, wardCount: val }));
                }}
                className="w-28 h-11 px-3.5 rounded-xl bg-surface-container-lowest border border-outline text-on-surface font-bold text-base focus:outline-none focus:border-primary-container"
              />
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3].map((n) => (
                  <span
                    key={n}
                    className="px-2.5 py-1 rounded-full bg-surface-container text-xs font-semibold text-on-surface-variant"
                  >
                    {language === 'ne'
                      ? `वडा नं. ${toNepaliDigits(n)}`
                      : `Ward No. ${n}`}
                  </span>
                ))}
                <span className="px-2 py-1 text-xs text-on-surface-variant">…</span>
                <span className="px-2.5 py-1 rounded-full bg-primary-fixed text-xs font-bold text-primary">
                  {language === 'ne'
                    ? `वडा नं. ${toNepaliDigits(draft.wardCount)}`
                    : `Ward No. ${draft.wardCount}`}
                </span>
              </div>
            </div>
          </section>

          {/* App Name & Branding Fields */}
          <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-outline-variant/25 space-y-4">
            <h2 className="font-title-lg text-base font-bold text-on-surface">
              {language === 'ne'
                ? 'एपको नाम र ब्रान्डिङ (नेपाली र अंग्रेजी)'
                : 'App Name & Branding (English & Nepali)'}
            </h2>

            <div className="space-y-4">
              {BRANDING_FIELDS.map((field) => (
                <div
                  key={`${field.section}.${field.key}`}
                  className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-surface-container-low/60 border border-outline-variant/20"
                >
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      {language === 'ne' ? field.labelNe : field.labelEn} (English)
                    </label>
                    {field.multiline ? (
                      <textarea
                        rows={2}
                        value={getDraftValue(draft, 'en', field.section, field.key)}
                        onChange={(e) =>
                          handleFieldChange('en', field.section, field.key, e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                      />
                    ) : (
                      <input
                        type="text"
                        value={getDraftValue(draft, 'en', field.section, field.key)}
                        onChange={(e) =>
                          handleFieldChange('en', field.section, field.key, e.target.value)
                        }
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      {language === 'ne' ? field.labelNe : field.labelEn} (नेपाली)
                    </label>
                    {field.multiline ? (
                      <textarea
                        rows={2}
                        value={getDraftValue(draft, 'ne', field.section, field.key)}
                        onChange={(e) =>
                          handleFieldChange('ne', field.section, field.key, e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                      />
                    ) : (
                      <input
                        type="text"
                        value={getDraftValue(draft, 'ne', field.section, field.key)}
                        onChange={(e) =>
                          handleFieldChange('ne', field.section, field.key, e.target.value)
                        }
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: WHOLE MENU EDITOR */}
      {activeTab === 'menus' && (
        <div className="space-y-5">
          {/* Citizen Menu */}
          <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-outline-variant/25 space-y-4">
            <h2 className="font-title-lg text-base font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">
                smartphone
              </span>
              <span>
                {language === 'ne'
                  ? 'नागरिक पोर्टल मेनु (Citizen Menu)'
                  : 'Citizen Portal Menu'}
              </span>
            </h2>

            <div className="space-y-3">
              {CITIZEN_MENU_ITEMS.map((item) => {
                const visible = !draft.hiddenCitizenNav.includes(item.key);
                return (
                  <div
                    key={item.key}
                    className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3.5 rounded-xl bg-surface-container-low/60 border border-outline-variant/20"
                  >
                    <div className="md:col-span-2 flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary">
                        {item.icon}
                      </span>
                      <span className="text-xs font-bold uppercase text-on-surface-variant">
                        {item.key}
                      </span>
                    </div>
                    <div className="md:col-span-4">
                      <input
                        type="text"
                        aria-label={`${item.key} English`}
                        value={getDraftValue(draft, 'en', 'nav', item.key)}
                        onChange={(e) =>
                          handleFieldChange('en', 'nav', item.key, e.target.value)
                        }
                        placeholder="English label"
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <input
                        type="text"
                        aria-label={`${item.key} Nepali`}
                        value={getDraftValue(draft, 'ne', 'nav', item.key)}
                        onChange={(e) =>
                          handleFieldChange('ne', 'nav', item.key, e.target.value)
                        }
                        placeholder="नेपाली लेबल"
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center justify-end">
                      {item.locked ? (
                        <span className="text-[11px] font-semibold text-on-surface-variant px-2.5 py-1 rounded-full bg-surface-container">
                          {language === 'ne' ? 'अनिवार्य' : 'Required'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleCitizenNav(item.key)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                            visible
                              ? 'bg-secondary-container text-on-secondary-fixed'
                              : 'bg-surface-container-high text-on-surface-variant'
                          }`}
                        >
                          {visible
                            ? language === 'ne'
                              ? 'देखिने'
                              : 'Visible'
                            : language === 'ne'
                              ? 'लुकाइएको'
                              : 'Hidden'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Admin Menu */}
          <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-outline-variant/25 space-y-4">
            <h2 className="font-title-lg text-base font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">
                admin_panel_settings
              </span>
              <span>
                {language === 'ne'
                  ? 'प्रशासनिक पोर्टल मेनु (Admin Menu)'
                  : 'Admin Portal Menu'}
              </span>
            </h2>

            <div className="space-y-3">
              {ADMIN_MENU_ITEMS.map((item) => {
                const isAdminKey = item.key !== 'more';
                const visible = isAdminKey
                  ? !draft.hiddenAdminNav.includes(item.key as AdminNavKey)
                  : true;
                return (
                  <div
                    key={item.key}
                    className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3.5 rounded-xl bg-surface-container-low/60 border border-outline-variant/20"
                  >
                    <div className="md:col-span-2 flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary">
                        {item.icon}
                      </span>
                      <span className="text-xs font-bold uppercase text-on-surface-variant">
                        {item.key}
                      </span>
                    </div>
                    <div className="md:col-span-4">
                      <input
                        type="text"
                        aria-label={`admin ${item.key} English`}
                        value={getDraftValue(draft, 'en', 'nav', item.key)}
                        onChange={(e) =>
                          handleFieldChange('en', 'nav', item.key, e.target.value)
                        }
                        placeholder="English label"
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <input
                        type="text"
                        aria-label={`admin ${item.key} Nepali`}
                        value={getDraftValue(draft, 'ne', 'nav', item.key)}
                        onChange={(e) =>
                          handleFieldChange('ne', 'nav', item.key, e.target.value)
                        }
                        placeholder="नेपाली लेबल"
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center justify-end">
                      {!item.canToggle ? (
                        <span className="text-[11px] font-semibold text-on-surface-variant px-2.5 py-1 rounded-full bg-surface-container">
                          {language === 'ne' ? 'अनिवार्य' : 'Required'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleAdminNav(item.key as AdminNavKey)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                            visible
                              ? 'bg-secondary-container text-on-secondary-fixed'
                              : 'bg-surface-container-high text-on-surface-variant'
                          }`}
                        >
                          {visible
                            ? language === 'ne'
                              ? 'देखिने'
                              : 'Visible'
                            : language === 'ne'
                              ? 'लुकाइएको'
                              : 'Hidden'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: SECTION & PAGE TITLES */}
      {activeTab === 'sections' && (
        <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-outline-variant/25 space-y-4">
          <h2 className="font-title-lg text-base font-bold text-on-surface">
            {language === 'ne'
              ? 'खण्ड र पृष्ठ शीर्षकहरू सम्पादन गर्नुहोस्'
              : 'Edit Section & Page Titles'}
          </h2>
          <div className="space-y-3">
            {SECTION_TITLE_FIELDS.map((field) => (
              <div
                key={`${field.section}.${field.key}`}
                className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-surface-container-low/60 border border-outline-variant/20"
              >
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {language === 'ne' ? field.labelNe : field.labelEn} (English)
                  </label>
                  <input
                    type="text"
                    value={getDraftValue(draft, 'en', field.section, field.key)}
                    onChange={(e) =>
                      handleFieldChange('en', field.section, field.key, e.target.value)
                    }
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {language === 'ne' ? field.labelNe : field.labelEn} (नेपाली)
                  </label>
                  <input
                    type="text"
                    value={getDraftValue(draft, 'ne', field.section, field.key)}
                    onChange={(e) =>
                      handleFieldChange('ne', field.section, field.key, e.target.value)
                    }
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: CATEGORIES & STATUSES */}
      {activeTab === 'categories' && (
        <div className="space-y-5">
          <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-outline-variant/25 space-y-4">
            <h2 className="font-title-lg text-base font-bold text-on-surface">
              {language === 'ne' ? 'गुनासो विषयहरू (Categories)' : 'Complaint Categories'}
            </h2>
            <div className="space-y-3">
              {CATEGORY_KEYS.map((catKey) => (
                <div
                  key={catKey}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20"
                >
                  <span className="md:col-span-2 text-xs font-bold uppercase text-on-surface-variant">
                    {catKey}
                  </span>
                  <input
                    type="text"
                    value={getDraftValue(draft, 'en', 'categories', catKey)}
                    onChange={(e) =>
                      handleFieldChange('en', 'categories', catKey, e.target.value)
                    }
                    className="md:col-span-5 h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                  />
                  <input
                    type="text"
                    value={getDraftValue(draft, 'ne', 'categories', catKey)}
                    onChange={(e) =>
                      handleFieldChange('ne', 'categories', catKey, e.target.value)
                    }
                    className="md:col-span-5 h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-outline-variant/25 space-y-4">
            <h2 className="font-title-lg text-base font-bold text-on-surface">
              {language === 'ne' ? 'गुनासो अवस्थाहरू (Statuses)' : 'Complaint Status Labels'}
            </h2>
            <div className="space-y-3">
              {STATUS_KEYS.map((statusKey) => (
                <div
                  key={statusKey}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20"
                >
                  <span className="md:col-span-2 text-xs font-bold uppercase text-on-surface-variant">
                    {statusKey}
                  </span>
                  <input
                    type="text"
                    value={getDraftValue(draft, 'en', 'statuses', statusKey)}
                    onChange={(e) =>
                      handleFieldChange('en', 'statuses', statusKey, e.target.value)
                    }
                    className="md:col-span-5 h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                  />
                  <input
                    type="text"
                    value={getDraftValue(draft, 'ne', 'statuses', statusKey)}
                    onChange={(e) =>
                      handleFieldChange('ne', 'statuses', statusKey, e.target.value)
                    }
                    className="md:col-span-5 h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: ADVANCED / ALL LABELS EDITOR */}
      {activeTab === 'advanced' && (
        <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-outline-variant/25 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={advancedSection}
              onChange={(e) =>
                setAdvancedSection(e.target.value as keyof TranslationSchema)
              }
              className="h-11 px-3.5 rounded-xl bg-surface-container-lowest border border-outline text-sm font-semibold text-on-surface"
            >
              {ALL_SECTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
            <input
              type="search"
              value={advancedSearch}
              onChange={(e) => setAdvancedSearch(e.target.value)}
              placeholder={
                language === 'ne'
                  ? 'कुनै पनि शीर्षक वा शब्द खोज्नुहोस्...'
                  : 'Search any key or text label...'
              }
              className="flex-1 h-11 px-3.5 rounded-xl bg-surface-container-lowest border border-outline text-sm text-on-surface"
            />
          </div>

          <div className="space-y-3">
            {advancedKeys.map((k) => (
              <div
                key={`${advancedSection}.${k}`}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20"
              >
                <span className="md:col-span-2 text-xs font-mono text-on-surface-variant break-all">
                  {k}
                </span>
                <input
                  type="text"
                  value={getDraftValue(draft, 'en', advancedSection, k)}
                  onChange={(e) =>
                    handleFieldChange('en', advancedSection, k, e.target.value)
                  }
                  className="md:col-span-5 h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                />
                <input
                  type="text"
                  value={getDraftValue(draft, 'ne', advancedSection, k)}
                  onChange={(e) =>
                    handleFieldChange('ne', advancedSection, k, e.target.value)
                  }
                  className="md:col-span-5 h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline/60 text-sm text-on-surface"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Confirm Reset Modal */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmReset(false)}
        >
          <div
            className="w-full max-w-sm bg-surface-container-lowest rounded-2xl p-6 shadow-xl border border-outline-variant/40 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-on-surface">
              {t.adminSettings.resetDefaults}
            </h3>
            <p className="text-sm text-on-surface-variant">
              {language === 'ne'
                ? 'के तपाईं सबै अनुकूलित एप नाम, मेनु र खण्ड शीर्षकहरूलाई पूर्वनिर्धारित "हाम्रो पालिका" सेटिङ्समा रिसेट गर्न चाहनुहुन्छ?'
                : 'Reset all customized app names, menus, section titles, and ward count back to default "Hamro Palika" settings?'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-4 py-2 rounded-xl bg-surface-container text-on-surface-variant text-xs font-semibold"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleReset()}
                className="px-4 py-2 rounded-xl bg-error text-on-error text-xs font-semibold disabled:opacity-60"
              >
                {t.common.reset}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminSettingsPage;
