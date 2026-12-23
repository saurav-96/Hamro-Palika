import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../components/shared/Toast';
import { LanguageToggle } from '../../components/shared/LanguageToggle';
import { NetworkBanner } from '../../components/shared/NetworkBanner';
import { ThemeToggle } from '../../components/shared/ThemeToggle';
import { updateProfile } from '../../services/authService';
import {
  MAX_AVATAR_IMAGE_BYTES,
  uploadAvatar,
  validateImageFile,
} from '../../services/storageService';
import { supabase } from '../../lib/supabase';
import { useAppSettings } from '../../contexts/AppSettingsContext';

export function RegisterPage(): React.ReactElement {
  const { signUp, refreshProfile } = useAuth();
  const { wardOptions } = useAppSettings();
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [wardNumber, setWardNumber] = useState<string>('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (avatarPreview) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file, MAX_AVATAR_IMAGE_BYTES);
    if (!validation.valid) {
      setFeedback({
        type: 'error',
        message: validation.error ?? t.validation.requiredField,
      });
      return;
    }

    if (avatarPreview) {
      URL.revokeObjectURL(avatarPreview);
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!fullName.trim() || !email.trim() || !address.trim()) {
      setFeedback({ type: 'error', message: t.validation.requiredField });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFeedback({ type: 'error', message: t.validation.invalidEmail });
      return;
    }

    if (password.length < 8) {
      setFeedback({ type: 'error', message: t.validation.passwordMinLength });
      return;
    }

    if (password !== confirmPassword) {
      setFeedback({ type: 'error', message: t.validation.passwordMismatch });
      return;
    }

    if (!wardNumber) {
      setFeedback({ type: 'error', message: t.validation.selectWard });
      return;
    }

    if (phone.trim() && !/^(98|97)\d{8}$/.test(phone.trim())) {
      setFeedback({ type: 'error', message: t.validation.invalidPhone });
      return;
    }

    if (!termsAccepted) {
      setFeedback({ type: 'error', message: t.validation.acceptTerms });
      return;
    }

    setSubmitting(true);
    try {
      await signUp({
        email,
        password,
        full_name: fullName,
        ward_number: Number(wardNumber),
        address,
        phone: phone.trim() || null,
        gender: gender || null,
      });

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user && avatarFile) {
        try {
          const publicUrl = await uploadAvatar(session.user.id, avatarFile);
          await updateProfile(session.user.id, { profile_image: publicUrl });
          await refreshProfile();
        } catch (avatarErr) {
          console.error('[RegisterPage] Avatar upload failed:', avatarErr);
        }
      }

      if (session?.user) {
        showToast(
          language === 'ne'
            ? 'तपाईंको खाता सफलतापूर्वक दर्ता भयो!'
            : 'Account created successfully!',
          'success'
        );
        navigate('/home', { replace: true });
      } else {
        setFeedback({
          type: 'success',
          message:
            language === 'ne'
              ? 'खाता दर्ता भयो! कृपया आफ्नो इमेल प्रमाणित गरी लगइन गर्नुहोस्।'
              : 'Account created! Please check your email to verify and then log in.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : t.validation.networkError,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-background text-on-background min-h-[100dvh] flex flex-col antialiased">
      <NetworkBanner />

      {/* Minimal Transactional TopAppBar */}
      <header className="sticky top-0 z-40 bg-surface shadow-sm">
        <div className="max-w-xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/login')}
              aria-label={t.common.back}
              className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all duration-200 shrink-0"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="material-symbols-outlined icon-filled text-primary shrink-0">
                location_city
              </span>
              <span className="font-headline-sm text-base sm:text-headline-md text-primary font-bold tracking-tight truncate">
                {t.app.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeToggle className="w-9 h-9" />
            <LanguageToggle compact />
          </div>
        </div>
      </header>

      {/* Main Scrollable Registration Content */}
      <main className="flex-1 w-full max-w-xl mx-auto px-4 py-6 pb-12">
        <div className="mb-6">
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            {t.auth.registerTitle}
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            {t.auth.registerSubtitle}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-surface-container-lowest rounded-2xl p-5 sm:p-6 shadow-sm border border-outline-variant/25 space-y-6"
        >
          {/* Optional Profile Picture Upload */}
          <div className="flex flex-col items-center text-center pt-1 pb-2">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full bg-surface-container-low flex items-center justify-center overflow-hidden ring-2 ring-surface-container-high shadow-sm">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Profile preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="material-symbols-outlined text-primary text-4xl">
                    person
                  </span>
                )}
              </div>
              <label
                htmlFor="profilePhotoInput"
                title={t.auth.uploadPhoto}
                className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-primary-container text-on-primary flex items-center justify-center shadow-md cursor-pointer hover:bg-primary active:scale-95 transition-all duration-200"
              >
                <span className="material-symbols-outlined text-lg">
                  photo_camera
                </span>
              </label>
              <input
                id="profilePhotoInput"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>
            <p className="font-label-md text-label-md text-on-surface mt-3">
              {t.auth.uploadPhoto} ({t.common.optional})
            </p>
          </div>

          {/* Required Fields Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-title-lg text-title-lg text-on-surface">
                {t.auth.requiredDetails}
              </h2>
              <span className="font-label-sm text-label-sm text-error">
                * {t.common.required}
              </span>
            </div>

            {/* Full Name */}
            <div>
              <label
                htmlFor="fullName"
                className="block font-label-md text-label-md text-on-surface mb-1.5"
              >
                {t.auth.fullName} <span className="text-error">*</span>
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl">
                  badge
                </span>
                <input
                  id="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.auth.fullNamePlaceholder}
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline text-on-surface font-body-md text-body-md placeholder:text-outline focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 outline-none transition-all"
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="block font-label-md text-label-md text-on-surface mb-1.5"
              >
                {t.auth.email} <span className="text-error">*</span>
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl">
                  mail
                </span>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline text-on-surface font-body-md text-body-md placeholder:text-outline focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 outline-none transition-all"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="block font-label-md text-label-md text-on-surface mb-1.5"
              >
                {t.auth.password} <span className="text-error">*</span>
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl">
                  lock
                </span>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    language === 'ne'
                      ? 'कम्तिमा ८ अक्षर'
                      : 'Minimum 8 characters'
                  }
                  className="w-full min-h-[48px] pl-11 pr-12 py-2.5 rounded-xl bg-surface-container-lowest border border-outline text-on-surface font-body-md text-body-md placeholder:text-outline focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-xl">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="block font-label-md text-label-md text-on-surface mb-1.5"
              >
                {t.auth.confirmPassword} <span className="text-error">*</span>
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl">
                  lock_reset
                </span>
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full min-h-[48px] pl-11 pr-12 py-2.5 rounded-xl bg-surface-container-lowest border border-outline text-on-surface font-body-md text-body-md placeholder:text-outline focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label="Toggle confirm password visibility"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-xl">
                    {showConfirmPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Ward Selection (1-19) */}
            <div>
              <label
                htmlFor="ward"
                className="block font-label-md text-label-md text-on-surface mb-1.5"
              >
                {t.auth.wardLabel} <span className="text-error">*</span>
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl pointer-events-none">
                  map
                </span>
                <select
                  id="ward"
                  required
                  value={wardNumber}
                  onChange={(e) => setWardNumber(e.target.value)}
                  className="w-full min-h-[48px] pl-11 pr-10 py-2.5 rounded-xl bg-surface-container-lowest border border-outline text-on-surface font-body-md text-body-md focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 outline-none appearance-none transition-all"
                >
                  <option value="">{t.auth.selectWardPlaceholder}</option>
                  {wardOptions.map((w) => (
                    <option key={w.wardNumber} value={w.wardNumber}>
                      {language === 'ne' ? w.labelNe : w.labelEn}
                    </option>
                  ))}
                </select>
                <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl pointer-events-none">
                  expand_more
                </span>
              </div>
            </div>

            {/* Address / Neighbourhood */}
            <div>
              <label
                htmlFor="address"
                className="block font-label-md text-label-md text-on-surface mb-1.5"
              >
                {t.auth.address} <span className="text-error">*</span>
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl">
                  home_pin
                </span>
                <input
                  id="address"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.auth.addressPlaceholder}
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline text-on-surface font-body-md text-body-md placeholder:text-outline focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 outline-none transition-all"
                />
              </div>
            </div>
          </div>

          {/* Optional Fields Section */}
          <div className="pt-2 space-y-4">
            <h2 className="font-title-lg text-title-lg text-on-surface">
              {t.auth.optionalDetails}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="mobile"
                  className="block font-label-md text-label-md text-on-surface mb-1.5"
                >
                  {t.auth.mobile}
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl">
                    call
                  </span>
                  <input
                    id="mobile"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t.auth.mobilePlaceholder}
                    className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface font-body-md text-body-md placeholder:text-outline focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="gender"
                  className="block font-label-md text-label-md text-on-surface mb-1.5"
                >
                  {t.auth.gender}
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl pointer-events-none">
                    wc
                  </span>
                  <select
                    id="gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full min-h-[48px] pl-11 pr-10 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface font-body-md text-body-md focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 outline-none appearance-none transition-all"
                  >
                    <option value="">{t.common.optional}</option>
                    <option value="female">{t.auth.genderFemale}</option>
                    <option value="male">{t.auth.genderMale}</option>
                    <option value="other">{t.auth.genderOther}</option>
                    <option value="prefer_not_to_say">
                      {t.auth.genderPreferNot}
                    </option>
                  </select>
                  <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xl pointer-events-none">
                    expand_more
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Terms Checkbox */}
          <div className="pt-1">
            <label
              htmlFor="terms"
              className="flex items-start gap-3 p-3.5 rounded-xl bg-surface-container-low cursor-pointer hover:bg-surface-container transition-colors"
            >
              <input
                id="terms"
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 w-5 h-5 rounded border-outline text-primary-container focus:ring-primary-container"
              />
              <span className="font-body-sm text-body-sm text-on-surface">
                {t.auth.termsAgree}
              </span>
            </label>
          </div>

          {/* Inline Feedback Banner */}
          {feedback && (
            <div
              role="alert"
              className={`rounded-xl p-3.5 font-body-sm text-body-sm flex items-center gap-2.5 ${
                feedback.type === 'error'
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              <span className="material-symbols-outlined text-lg shrink-0">
                {feedback.type === 'error' ? 'error' : 'check_circle'}
              </span>
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg shadow-sm active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-xl">
              how_to_reg
            </span>
            <span>
              {submitting ? t.common.loading : t.auth.createAccount}
            </span>
          </button>

          {/* Login Link */}
          <div className="text-center pt-1">
            <p className="font-body-md text-body-md text-on-surface-variant">
              {t.auth.alreadyHaveAccount}{' '}
              <Link
                to="/login"
                className="text-primary font-semibold hover:underline underline-offset-2 ml-1"
              >
                {t.auth.loginButton}
              </Link>
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}

export default RegisterPage;
