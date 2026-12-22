import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { usePhotoPicker } from '../../hooks/usePhotoPicker';
import { useGeolocation } from '../../hooks/useGeolocation';
import { submitComplaint } from '../../services/complaintService';
import {
  MAX_COMPLAINT_IMAGE_BYTES,
  validateImageFile,
} from '../../services/storageService';
import { LocationPickerModal } from '../../components/shared/LocationPickerModal';
import { NetworkBanner } from '../../components/shared/NetworkBanner';
import { useToast } from '../../components/shared/Toast';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import {
  COMPLAINT_CATEGORIES,
  toNepaliDigits,
  type ComplaintCategory,
} from '../../types/database';

const MAX_PHOTOS = 5;

interface SelectedPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

export function SubmitComplaintPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const { wardOptions } = useAppSettings();
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const { pickPhoto, isPicking } = usePhotoPicker({ multiple: true });
  const { getCurrentLocation, loading: gpsLoading } = useGeolocation();

  const [category, setCategory] = useState<ComplaintCategory>('roads');
  const [description, setDescription] = useState('');
  const [wardNumber, setWardNumber] = useState<string>(
    profile?.ward_number ? String(profile.ward_number) : ''
  );
  const [address, setAddress] = useState(profile?.address ?? '');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [mapModalOpen, setMapModalOpen] = useState(false);

  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [currentTimeStr] = useState(() =>
    new Date().toLocaleString(language === 'ne' ? 'ne-NP' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  );

  // Sync default ward/address from profile if not yet entered
  useEffect(() => {
    if (!wardNumber && profile?.ward_number) {
      setWardNumber(String(profile.ward_number));
    }
    if (!address && profile?.address) {
      setAddress(profile.address);
    }
  }, [profile, wardNumber, address]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUseGps = async () => {
    const coords = await getCurrentLocation();
    if (!coords) {
      showToast(
        language === 'ne'
          ? 'GPS स्थान प्राप्त गर्न सकिएन।'
          : 'Unable to capture GPS location.',
        'error'
      );
      return;
    }
    setLatitude(Number(coords.latitude.toFixed(6)));
    setLongitude(Number(coords.longitude.toFixed(6)));
    showToast(t.submitComplaint.gpsCaptured, 'success');
  };

  const handleAddPhotos = async (source: 'camera' | 'photos') => {
    setErrorMsg(null);
    if (photos.length >= MAX_PHOTOS) {
      showToast(t.validation.maxPhotos, 'warning');
      return;
    }

    const picked = await pickPhoto(source);
    if (picked.length === 0) return;

    const remainingSlots = MAX_PHOTOS - photos.length;
    const filesToAdd = picked.slice(0, remainingSlots);
    if (picked.length > remainingSlots) {
      showToast(t.validation.maxPhotos, 'warning');
    }

    const nextItems: SelectedPhoto[] = [];
    for (const file of filesToAdd) {
      const check = validateImageFile(file, MAX_COMPLAINT_IMAGE_BYTES);
      if (!check.valid) {
        showToast(check.error ?? 'Invalid image file.', 'error');
        continue;
      }
      nextItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (nextItems.length > 0) {
      setPhotos((prev) => [...prev, ...nextItems]);
    }
  };

  const handleRemovePhoto = (photoId: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== photoId);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      navigate('/login');
      return;
    }
    if (!category) {
      setErrorMsg(t.validation.selectCategory);
      return;
    }
    if (description.trim().length < 10) {
      setErrorMsg(t.validation.descriptionMinLength);
      return;
    }
    if (!wardNumber) {
      setErrorMsg(t.validation.selectWard);
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      const result = await submitComplaint(
        {
          citizen_id: user.id,
          category,
          description,
          ward_number: Number(wardNumber),
          address: address.trim() || null,
          latitude,
          longitude,
        },
        photos.map((p) => p.file),
        (progress) => setUploadProgress(progress.percentage)
      );

      navigate(`/submit-success?id=${result.complaint.id}`, {
        replace: true,
        state: { complaint: result.complaint },
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t.validation.networkError;
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formatNum = (n: number) =>
    language === 'ne' ? toNepaliDigits(n) : String(n);

  return (
    <div className="bg-background text-on-background min-h-[100dvh] flex flex-col antialiased selection:bg-primary-fixed selection:text-on-primary-fixed">
      <NetworkBanner />

      {/* TopAppBar */}
      <header className="sticky top-0 z-40 w-full bg-surface shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label={t.common.back}
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-200"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <div>
              <h1 className="font-title-lg text-title-lg text-on-surface font-bold tracking-tight">
                {t.submitComplaint.title}
              </h1>
              <p className="font-label-sm text-label-sm text-on-surface-variant">
                {t.app.municipality} • {t.app.name}
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 bg-surface-container-low px-3 py-1.5 rounded-full">
            <span className="material-symbols-outlined text-primary text-[18px]">
              verified_user
            </span>
            <span className="font-label-sm text-label-sm text-primary">
              {t.app.civicService}
            </span>
          </div>
        </div>
      </header>

      {/* Main Scrollable Form Content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-5 pb-12">
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl p-3.5 bg-error-container text-on-error-container text-sm font-medium flex items-center gap-2.5"
            >
              <span className="material-symbols-outlined text-[20px] shrink-0">
                error
              </span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1) Category Selection Grid (11 Categories) */}
          <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-title-lg text-title-lg text-on-surface">
                {t.submitComplaint.stepCategory}
              </h2>
              <span className="font-label-sm text-label-sm bg-primary-fixed text-on-primary-fixed px-2.5 py-1 rounded-full">
                {t.common.required}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {COMPLAINT_CATEGORIES.map((cat) => {
                const isSelected = category === cat.id;
                const label = t.categories[cat.id] ?? (language === 'ne' ? cat.labelNe : cat.labelEn);
                const secondaryLabel =
                  language === 'ne' ? cat.labelEn : cat.labelNe;

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex flex-col items-center justify-center text-center p-3 rounded-xl transition-all duration-200 active:scale-95 ${
                      isSelected
                        ? 'bg-primary-container text-on-primary-container shadow-sm'
                        : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[28px] mb-1.5 ${
                        isSelected ? 'icon-filled' : cat.colorClass
                      }`}
                    >
                      {cat.icon}
                    </span>
                    <span className="font-title-md text-title-md leading-tight">
                      {label}
                    </span>
                    <span
                      className={`font-label-sm text-label-sm mt-0.5 ${
                        isSelected ? 'opacity-90' : 'text-on-surface-variant'
                      }`}
                    >
                      {secondaryLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2) Short Description Textarea */}
          <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25">
            <label
              htmlFor="description"
              className="block font-title-lg text-title-lg text-on-surface mb-2"
            >
              {t.submitComplaint.stepDescription}
            </label>
            <textarea
              id="description"
              rows={4}
              maxLength={500}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.submitComplaint.descriptionPlaceholder}
              className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/70 p-3.5 transition-all duration-200 resize-y outline-none"
            />
            <div className="flex justify-end mt-1.5">
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                {formatNum(description.length)} / {formatNum(500)}
              </span>
            </div>
          </section>

          {/* 3) Location Section */}
          <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25 space-y-4">
            <h2 className="font-title-lg text-title-lg text-on-surface">
              {t.submitComplaint.stepLocation}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="wardSelect"
                  className="block font-label-md text-label-md text-on-surface mb-1.5"
                >
                  {t.submitComplaint.wardSelect}{' '}
                  <span className="text-error">*</span>
                </label>
                <div className="relative">
                  <select
                    id="wardSelect"
                    required
                    value={wardNumber}
                    onChange={(e) => setWardNumber(e.target.value)}
                    className="w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20 font-body-md text-body-md text-on-surface px-3.5 pr-10 appearance-none outline-none"
                  >
                    <option value="">{t.auth.selectWardPlaceholder}</option>
                    {wardOptions.map((w) => (
                      <option key={w.wardNumber} value={w.wardNumber}>
                        {language === 'ne' ? w.labelNe : w.labelEn}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                    expand_more
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="neighbourhood"
                  className="block font-label-md text-label-md text-on-surface mb-1.5"
                >
                  {t.submitComplaint.neighbourhood}
                </label>
                <input
                  id="neighbourhood"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.submitComplaint.neighbourhoodPlaceholder}
                  className="w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/70 px-3.5 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleUseGps}
                disabled={gpsLoading}
                className="w-full h-12 rounded-xl bg-secondary-container text-on-secondary-container hover:bg-secondary-fixed font-label-lg text-label-lg flex items-center justify-center gap-2 transition-all duration-200 active:scale-95 disabled:opacity-60"
              >
                <span className="material-symbols-outlined">
                  {gpsLoading ? 'sync' : 'my_location'}
                </span>
                <span className="truncate">
                  {gpsLoading
                    ? t.common.loading
                    : latitude && longitude
                      ? `${t.submitComplaint.gpsCaptured} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
                      : t.submitComplaint.useGps}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMapModalOpen(true)}
                className="w-full h-12 rounded-xl bg-primary-fixed text-on-primary-fixed-variant hover:bg-primary-container hover:text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 transition-all duration-200 active:scale-95"
              >
                <span className="material-symbols-outlined icon-filled">
                  pin_drop
                </span>
                <span>
                  {language === 'ne'
                    ? 'नक्सामा स्थान छान्नुहोस्'
                    : 'Pick Location on Map'}
                </span>
              </button>
            </div>
          </section>

          {/* 4) Photo Attachments */}
          <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-title-lg text-title-lg text-on-surface">
                  {t.submitComplaint.stepPhotos}
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {language === 'ne'
                    ? `अधिकतम ${toNepaliDigits(MAX_PHOTOS)} वटा फोटो (JPEG, PNG, WebP • 5MB)`
                    : `Up to ${MAX_PHOTOS} photos (JPEG, PNG, WebP • 5MB each)`}
                </p>
              </div>
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                {formatNum(photos.length)} / {formatNum(MAX_PHOTOS)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isPicking || submitting || photos.length >= MAX_PHOTOS}
                onClick={() => handleAddPhotos('camera')}
                className="h-12 rounded-xl bg-surface-container-low hover:bg-surface-container text-primary font-label-lg text-label-lg flex items-center justify-center gap-2 transition-all duration-200 active:scale-95 disabled:opacity-50"
              >
                <span className="material-symbols-outlined">photo_camera</span>
                <span>{t.submitComplaint.takePhoto}</span>
              </button>

              <button
                type="button"
                disabled={isPicking || submitting || photos.length >= MAX_PHOTOS}
                onClick={() => handleAddPhotos('photos')}
                className="h-12 rounded-xl bg-surface-container-low hover:bg-surface-container text-primary font-label-lg text-label-lg flex items-center justify-center gap-2 transition-all duration-200 active:scale-95 disabled:opacity-50"
              >
                <span className="material-symbols-outlined">photo_library</span>
                <span>{t.submitComplaint.chooseGallery}</span>
              </button>
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="relative rounded-xl overflow-hidden bg-surface-container-low border border-outline-variant/40"
                  >
                    <img
                      src={photo.previewUrl}
                      alt={photo.file.name}
                      className="w-full h-24 object-cover"
                    />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRemovePhoto(photo.id)}
                      aria-label={t.common.delete}
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-on-background/75 text-on-primary flex items-center justify-center hover:bg-error transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        close
                      </span>
                    </button>
                    <div className="px-2 py-1.5 bg-surface-container-lowest">
                      <p className="text-[11px] font-medium text-on-surface truncate">
                        {photo.file.name}
                      </p>
                      {submitting && (
                        <div className="w-full h-1.5 bg-surface-container rounded-full overflow-hidden mt-1">
                          <div
                            className="h-full bg-primary-container rounded-full transition-all duration-300"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5) Auto-recorded Date/Time & Primary Submit Button */}
          <section className="space-y-4 pt-1">
            <div className="flex items-center justify-between bg-surface-container-low rounded-xl px-4 py-3">
              <div className="flex items-center gap-2.5 text-on-surface-variant">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  schedule
                </span>
                <span className="font-body-sm text-body-sm">
                  {t.submitSuccess.dateLabel}:
                </span>
              </div>
              <span className="font-label-md text-label-md text-on-surface">
                {currentTimeStr}
              </span>
            </div>

            {submitting && photos.length > 0 && (
              <div className="bg-surface-container-lowest rounded-xl p-3 border border-outline-variant/30 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-primary">
                  <span>
                    {language === 'ne'
                      ? 'फोटो अपलोड हुँदैछ...'
                      : 'Uploading photos...'}
                  </span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 bg-surface-container rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-container rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-14 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-title-lg text-title-lg shadow-md flex items-center justify-center gap-2.5 transition-all duration-200 active:scale-[0.98] disabled:opacity-60"
            >
              <span className="material-symbols-outlined">send</span>
              <span>
                {submitting
                  ? t.submitComplaint.submitting
                  : t.submitComplaint.submitButton}
              </span>
            </button>
          </section>
        </form>
      </main>

      <LocationPickerModal
        isOpen={mapModalOpen}
        initialLatitude={latitude}
        initialLongitude={longitude}
        initialAddress={address}
        initialWardNumber={wardNumber ? Number(wardNumber) : null}
        onClose={() => setMapModalOpen(false)}
        onConfirm={(picked) => {
          setLatitude(picked.latitude);
          setLongitude(picked.longitude);
          if (picked.address) {
            setAddress(picked.address);
          }
          if (picked.wardNumber) {
            setWardNumber(String(picked.wardNumber));
          }
          setMapModalOpen(false);
          showToast(t.submitComplaint.gpsCaptured, 'success');
        }}
      />
    </div>
  );
}

export default SubmitComplaintPage;
