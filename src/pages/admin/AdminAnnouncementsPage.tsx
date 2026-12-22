import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '../../components/shared/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { supabase } from '../../lib/supabase';
import {
  createOrUpdateAnnouncement,
  getAnnouncements,
  publishAnnouncement,
} from '../../services/adminService';
import { uploadAnnouncementImage } from '../../services/storageService';
import {
  toNepaliDigits,
  type Announcement,
} from '../../types/database';

type TabFilter = 'all' | 'published' | 'drafts';

function getAnnouncementImageUrl(imagePath: string | null): string | null {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  const { data } = supabase.storage
    .from('announcements')
    .getPublicUrl(imagePath);
  return data.publicUrl;
}

export function AdminAnnouncementsPage(): React.ReactElement {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const { wardOptions } = useAppSettings();
  const { showToast } = useToast();

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabFilter>('all');

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedWards, setSelectedWards] = useState<number[]>([]);
  const [publishNow, setPublishNow] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fmtNum = useCallback(
    (n: number) => (language === 'ne' ? toNepaliDigits(n) : n.toLocaleString()),
    [language]
  );

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getAnnouncements();
      setAnnouncements(list);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast, t.validation.networkError]);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const stats = useMemo(() => {
    const published = announcements.filter((a) => a.is_published).length;
    const drafts = announcements.filter((a) => !a.is_published).length;
    return {
      total: announcements.length,
      published,
      drafts,
    };
  }, [announcements]);

  const filteredAnnouncements = useMemo(() => {
    if (tab === 'published') return announcements.filter((a) => a.is_published);
    if (tab === 'drafts') return announcements.filter((a) => !a.is_published);
    return announcements;
  }, [announcements, tab]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.readAsDataURL(file);
  };

  const toggleWard = (wardNum: number) => {
    setSelectedWards((prev) =>
      prev.includes(wardNum)
        ? prev.filter((w) => w !== wardNum)
        : [...prev, wardNum].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      showToast(t.validation.requiredField, 'warning');
      return;
    }

    setSubmitting(true);
    try {
      let imagePath: string | null = null;
      if (imageFile) {
        const uploaded = await uploadAnnouncementImage(imageFile);
        imagePath = uploaded.path;
      }

      const created = await createOrUpdateAnnouncement({
        title: title.trim(),
        description: description.trim(),
        image_path: imagePath,
        target_wards: selectedWards,
        created_by: user?.id ?? null,
        is_published: false,
      });

      if (publishNow) {
        await publishAnnouncement(created.id);
      }

      showToast(
        publishNow
          ? language === 'ne'
            ? 'सूचना सफलतापूर्वक प्रकाशित भयो।'
            : 'Announcement published and citizens notified.'
          : language === 'ne'
            ? 'सूचना ड्राफ्टको रूपमा सुरक्षित गरियो।'
            : 'Announcement saved as draft.',
        'success'
      );

      setTitle('');
      setDescription('');
      setSelectedWards([]);
      setImageFile(null);
      setImagePreview(null);
      await loadAnnouncements();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save announcement.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePublish = async (item: Announcement) => {
    setBusyId(item.id);
    try {
      if (item.is_published) {
        await createOrUpdateAnnouncement({
          id: item.id,
          title: item.title,
          description: item.description,
          image_path: item.image_path,
          target_wards: item.target_wards,
          is_published: false,
        });
        showToast(
          language === 'ne'
            ? 'सूचना अप्रकाशित गरियो।'
            : 'Announcement moved to drafts.',
          'info'
        );
      } else {
        await publishAnnouncement(item.id);
        showToast(
          language === 'ne'
            ? 'सूचना प्रकाशित गरियो।'
            : 'Announcement published.',
          'success'
        );
      }
      await loadAnnouncements();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Action failed.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: Announcement) => {
    setBusyId(item.id);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any)
        .from('announcements')
        .delete()
        .eq('id', item.id);
      if (error) throw new Error(error.message);
      setAnnouncements((prev) => prev.filter((a) => a.id !== item.id));
      showToast(
        language === 'ne' ? 'सूचना हटाइयो।' : 'Announcement deleted.',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete announcement.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-on-surface tracking-tight">
          {t.adminAnnouncements.title}
        </h2>
        <p className="text-xs text-on-surface-variant mt-0.5">
          {language === 'ne'
            ? `${t.app.name} का नागरिकहरूका लागि आधिकारिक सार्वजनिक सूचना सिर्जना र प्रकाशन गर्नुहोस्`
            : `Create, publish, and manage official civic notices for ${t.app.name} citizens`}
        </p>
      </div>

      {/* Quick Admin Metrics Bento Row */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.adminAnnouncements.tabPublished}
            </p>
            <p className="text-2xl font-bold text-primary mt-1">
              {loading ? '—' : fmtNum(stats.published)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
            <span className="material-symbols-outlined">campaign</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {language === 'ne' ? 'जम्मा सूचना' : 'Total Notices'}
            </p>
            <p className="text-2xl font-bold text-on-surface mt-1">
              {loading ? '—' : fmtNum(stats.total)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center">
            <span className="material-symbols-outlined">notifications</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {t.adminAnnouncements.tabDrafts}
            </p>
            <p className="text-2xl font-bold text-tertiary mt-1">
              {loading ? '—' : fmtNum(stats.drafts)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-tertiary-fixed text-on-tertiary-fixed-variant flex items-center justify-center">
            <span className="material-symbols-outlined">edit_note</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">
              {language === 'ne' ? 'सक्रिय वडाहरू' : 'Active Wards'}
            </p>
            <p className="text-2xl font-bold text-on-surface mt-1">
              {language === 'ne'
                ? `१–${toNepaliDigits(wardOptions.length)}`
                : `1–${wardOptions.length}`}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-surface-container text-primary flex items-center justify-center">
            <span className="material-symbols-outlined">map</span>
          </div>
        </div>
      </section>

      {/* Two-Column Asymmetric Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Create / Publish Announcement Form Card */}
        <section className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-5 ambient-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary-fixed flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[20px]">
                  post_add
                </span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface">
                  {t.adminAnnouncements.createTitle}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {language === 'ne'
                    ? 'नयाँ सार्वजनिक सूचना तयार गर्नुहोस्'
                    : 'Draft or broadcast a civic notice'}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                className="block text-xs font-semibold text-on-surface mb-1.5"
                htmlFor="noticeTitle"
              >
                {t.adminAnnouncements.noticeTitle}{' '}
                <span className="text-error">*</span>
              </label>
              <input
                id="noticeTitle"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  language === 'ne'
                    ? 'उदा. पालिका सरसफाइ अभियान'
                    : 'e.g., Palika Cleanliness Drive'
                }
                className="w-full rounded-xl bg-surface-container-lowest border border-outline/40 px-3.5 py-3 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
              />
            </div>

            <div>
              <label
                className="block text-xs font-semibold text-on-surface mb-1.5"
                htmlFor="noticeDesc"
              >
                {t.adminAnnouncements.noticeDesc}{' '}
                <span className="text-error">*</span>
              </label>
              <textarea
                id="noticeDesc"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  language === 'ne'
                    ? 'नागरिकहरूका लागि स्पष्ट विवरण लेख्नुहोस्...'
                    : 'Write clear details in Nepali and/or English...'
                }
                className="w-full rounded-xl bg-surface-container-lowest border border-outline/40 px-3.5 py-3 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-none"
              />
            </div>

            {/* Optional Image Upload */}
            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1.5">
                {t.adminAnnouncements.noticeImage}
              </label>
              {imagePreview ? (
                <div className="relative rounded-xl overflow-hidden border border-outline-variant/40">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-full h-40 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview(null);
                    }}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-on-surface/70 text-on-primary flex items-center justify-center"
                    aria-label="Remove image"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      close
                    </span>
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-full rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low/60 hover:bg-surface-container-low px-4 py-5 cursor-pointer transition-colors">
                  <span className="material-symbols-outlined text-primary text-[28px] mb-1">
                    add_photo_alternate
                  </span>
                  <span className="text-xs font-semibold text-on-surface">
                    {language === 'ne'
                      ? 'तस्बिर अपलोड गर्न ट्याप गर्नुहोस्'
                      : 'Tap to upload banner or notice photo'}
                  </span>
                  <span className="text-[11px] text-on-surface-variant mt-0.5">
                    PNG, JPG, WebP up to 5MB
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Target Wards */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-on-surface">
                  {language === 'ne' ? 'लक्षित वडाहरू' : 'Target Wards'}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedWards([])}
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  {selectedWards.length === 0
                    ? t.common.allWards
                    : t.common.reset}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-surface-container-low/50">
                {wardOptions.map((w) => {
                  const active = selectedWards.includes(w.wardNumber);
                  return (
                    <button
                      key={w.wardNumber}
                      type="button"
                      onClick={() => toggleWard(w.wardNumber)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-primary-container text-on-primary'
                          : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container'
                      }`}
                    >
                      {language === 'ne' ? w.labelNe : w.labelEn}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-on-surface-variant mt-1">
                {selectedWards.length === 0
                  ? language === 'ne'
                    ? `सबै ${toNepaliDigits(wardOptions.length)} वडाहरूमा पठाइनेछ`
                    : `Broadcasts to all ${wardOptions.length} wards`
                  : language === 'ne'
                    ? selectedWards.map((w) => `वडा नं. ${toNepaliDigits(w)}`).join(', ')
                    : selectedWards.map((w) => `Ward No. ${w}`).join(', ')}
              </p>
            </div>

            {/* Publish Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low">
              <span className="text-xs font-semibold text-on-surface">
                {t.adminAnnouncements.publishNow}
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishNow}
                  onChange={(e) => setPublishNow(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-outline-variant rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-on-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-on-primary after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-secondary" />
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary text-sm font-semibold flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-[18px]">
                {publishNow ? 'campaign' : 'save'}
              </span>
              <span>
                {submitting
                  ? t.common.loading
                  : publishNow
                    ? t.adminAnnouncements.publishButton
                    : t.common.save}
              </span>
            </button>
          </form>
        </section>

        {/* Right: Announcements Feed */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-on-surface">
              {t.adminAnnouncements.publishedListTitle}
            </h3>

            <div className="inline-flex p-1 rounded-xl bg-surface-container">
              {(
                [
                  { key: 'all', label: `${t.common.all} (${fmtNum(stats.total)})` },
                  {
                    key: 'published',
                    label: `${t.adminAnnouncements.tabPublished} (${fmtNum(stats.published)})`,
                  },
                  {
                    key: 'drafts',
                    label: `${t.adminAnnouncements.tabDrafts} (${fmtNum(stats.drafts)})`,
                  },
                ] as Array<{ key: TabFilter; label: string }>
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    tab === item.key
                      ? 'bg-surface-container-lowest text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-surface-container-lowest rounded-xl p-5 h-36 animate-pulse"
                />
              ))}
            </div>
          ) : filteredAnnouncements.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-xl p-10 ambient-card text-center text-sm text-on-surface-variant">
              {t.common.noData}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAnnouncements.map((item) => {
                const imgUrl = getAnnouncementImageUrl(item.image_path);
                return (
                  <article
                    key={item.id}
                    className="bg-surface-container-lowest rounded-xl p-4 sm:p-5 ambient-card border border-outline-variant/20 space-y-3"
                  >
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={item.title}
                        className="w-full h-44 object-cover rounded-xl"
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          item.is_published
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                        }`}
                      >
                        {item.is_published
                          ? t.adminAnnouncements.tabPublished
                          : t.adminAnnouncements.tabDrafts}
                      </span>
                      <span className="text-[11px] text-outline">
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <div>
                      <h4 className="text-base font-bold text-on-surface">
                        {item.title}
                      </h4>
                      <p className="text-xs text-on-surface-variant mt-1 whitespace-pre-wrap leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-container">
                      <span className="text-[11px] font-medium text-primary bg-primary-fixed/60 px-2.5 py-1 rounded-full">
                        {item.target_wards.length === 0
                          ? t.common.allWards
                          : language === 'ne'
                            ? item.target_wards.map((w) => `वडा नं. ${toNepaliDigits(w)}`).join(', ')
                            : item.target_wards.map((w) => `Ward No. ${w}`).join(', ')}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleTogglePublish(item)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 ${
                            item.is_published
                              ? 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                              : 'bg-secondary-container text-on-secondary-container hover:opacity-90'
                          }`}
                        >
                          {item.is_published
                            ? t.adminAnnouncements.unpublish
                            : t.adminAnnouncements.publish}
                        </button>

                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleDelete(item)}
                          className="px-3 py-1.5 rounded-xl bg-error-container/70 text-on-error-container text-xs font-semibold hover:bg-error-container transition-colors disabled:opacity-50"
                        >
                          {t.common.delete}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default AdminAnnouncementsPage;
