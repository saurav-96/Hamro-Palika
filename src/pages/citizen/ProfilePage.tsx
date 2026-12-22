import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../components/shared/Toast';
import { updateProfile } from '../../services/authService';
import {
  MAX_AVATAR_IMAGE_BYTES,
  uploadAvatar,
  validateImageFile,
} from '../../services/storageService';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { toNepaliDigits } from '../../types/database';

export function ProfilePage(): React.ReactElement {
  const { user, profile, refreshProfile, updatePassword, signOut } = useAuth();
  const { wardOptions } = useAppSettings();
  const { language, setLanguage, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Edit Profile Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editWard, setEditWard] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editGender, setEditGender] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Change Password Modal
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const formatNum = (n: number) =>
    language === 'ne' ? toNepaliDigits(n) : String(n);

  const openEditModal = () => {
    setEditName(profile?.full_name ?? '');
    setEditWard(profile?.ward_number ? String(profile.ward_number) : '');
    setEditAddress(profile?.address ?? '');
    setEditPhone(profile?.phone ?? '');
    setEditGender(profile?.gender ?? '');
    setEditOpen(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    const validation = validateImageFile(file, MAX_AVATAR_IMAGE_BYTES);
    if (!validation.valid) {
      showToast(validation.error ?? t.validation.requiredField, 'error');
      return;
    }

    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadAvatar(user.id, file);
      await updateProfile(user.id, { profile_image: publicUrl });
      await refreshProfile();
      showToast(
        language === 'ne'
          ? 'प्रोफाइल फोटो अद्यावधिक भयो।'
          : 'Profile photo updated.',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!editName.trim()) {
      showToast(t.validation.requiredField, 'error');
      return;
    }
    if (editPhone.trim() && !/^(98|97)\d{8}$/.test(editPhone.trim())) {
      showToast(t.validation.invalidPhone, 'error');
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfile(user.id, {
        full_name: editName.trim(),
        ward_number: editWard ? Number(editWard) : null,
        address: editAddress.trim() || null,
        phone: editPhone.trim() || null,
        gender: editGender || null,
      });
      await refreshProfile();
      setEditOpen(false);
      showToast(
        language === 'ne'
          ? 'प्रोफाइल सफलतापूर्वक अद्यावधिक भयो।'
          : 'Profile updated successfully.',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError(t.validation.passwordMinLength);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t.validation.passwordMismatch);
      return;
    }

    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setPasswordOpen(false);
      setNewPassword('');
      setConfirmPassword('');
      showToast(
        language === 'ne'
          ? 'पासवर्ड सफलतापूर्वक परिवर्तन भयो।'
          : 'Password changed successfully.',
        'success'
      );
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : t.validation.networkError
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const genderLabel = (() => {
    switch (profile?.gender) {
      case 'female':
        return t.auth.genderFemale;
      case 'male':
        return t.auth.genderMale;
      case 'other':
        return t.auth.genderOther;
      case 'prefer_not_to_say':
        return t.auth.genderPreferNot;
      default:
        return '—';
    }
  })();

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-6">
      <h1 className="font-headline-lg text-headline-lg text-on-surface">
        {t.profile.title}
      </h1>

      {/* Profile Header Card */}
      <section className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/25 p-5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-36 h-36 bg-primary-fixed/40 rounded-full -mr-12 -mt-12 pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="relative shrink-0 self-start sm:self-center">
            <div className="w-20 h-20 rounded-full overflow-hidden ring-4 ring-primary-fixed bg-surface-container flex items-center justify-center text-primary">
              {profile?.profile_image ? (
                <img
                  src={profile.profile_image}
                  alt={profile.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="material-symbols-outlined icon-filled text-[40px]">
                  person
                </span>
              )}
            </div>
            <label
              htmlFor="avatarUploadInput"
              title={t.auth.uploadPhoto}
              className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-primary-container text-on-primary flex items-center justify-center shadow-sm cursor-pointer hover:bg-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]">
                {uploadingAvatar ? 'sync' : 'photo_camera'}
              </span>
            </label>
            <input
              id="avatarUploadInput"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploadingAvatar}
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-headline-md text-headline-md text-on-surface">
                {profile?.full_name ?? '—'}
              </h2>
              {profile?.ward_number && (
                <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm">
                  {t.common.ward} {formatNum(profile.ward_number)}
                </span>
              )}
            </div>

            <p className="font-body-md text-body-md text-on-surface-variant mt-1 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-primary">
                mail
              </span>
              <span className="truncate">{profile?.email ?? user?.email}</span>
            </p>

            {profile?.phone && (
              <p className="font-body-md text-body-md text-on-surface-variant mt-0.5 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-primary">
                  call
                </span>
                <span>{profile.phone}</span>
              </p>
            )}
          </div>
        </div>

        {/* Bento Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 bg-surface-container-low/60 rounded-xl p-3">
          <div className="flex flex-col">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              {t.common.ward}
            </span>
            <span className="font-title-md text-title-md text-on-surface mt-0.5">
              {profile?.ward_number
                ? `${t.common.ward} ${formatNum(profile.ward_number)}`
                : '—'}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              {t.auth.address}
            </span>
            <span className="font-title-md text-title-md text-on-surface mt-0.5">
              {profile?.address || '—'}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              {t.auth.gender}
            </span>
            <span className="font-title-md text-title-md text-on-surface mt-0.5">
              {genderLabel}
            </span>
          </div>
        </div>
      </section>

      {/* Account & Preferences List */}
      <section className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/25 overflow-hidden">
        <div className="px-4 pt-4 pb-2">
          <h3 className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">
            {t.profile.accountPreferences}
          </h3>
        </div>

        <div className="divide-y divide-surface-container">
          {/* Edit Profile */}
          <button
            type="button"
            onClick={openEditModal}
            className="w-full flex items-center justify-between px-4 py-3.5 min-h-[56px] hover:bg-surface-container-low active:scale-[0.99] transition-all duration-150 text-left"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">
                  edit
                </span>
              </div>
              <div>
                <p className="font-title-lg text-title-lg text-on-surface">
                  {t.profile.editProfile}
                </p>
              </div>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant">
              chevron_right
            </span>
          </button>

          {/* Change Password */}
          <button
            type="button"
            onClick={() => {
              setPasswordError(null);
              setNewPassword('');
              setConfirmPassword('');
              setPasswordOpen(true);
            }}
            className="w-full flex items-center justify-between px-4 py-3.5 min-h-[56px] hover:bg-surface-container-low active:scale-[0.99] transition-all duration-150 text-left"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">
                  lock_reset
                </span>
              </div>
              <div>
                <p className="font-title-lg text-title-lg text-on-surface">
                  {t.profile.changePassword}
                </p>
              </div>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant">
              chevron_right
            </span>
          </button>

          {/* Language Switcher */}
          <div className="w-full flex items-center justify-between px-4 py-3.5 min-h-[56px] hover:bg-surface-container-low transition-colors gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">
                  translate
                </span>
              </div>
              <p className="font-title-lg text-title-lg text-on-surface">
                {t.common.language}
              </p>
            </div>
            <div className="inline-flex items-center bg-surface-container-low p-1 rounded-full border border-outline-variant/40">
              <button
                type="button"
                onClick={() => setLanguage('ne')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                  language === 'ne'
                    ? 'bg-primary-container text-on-primary'
                    : 'text-on-surface-variant'
                }`}
              >
                नेपाली
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                  language === 'en'
                    ? 'bg-primary-container text-on-primary'
                    : 'text-on-surface-variant'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Settings & Notification Preferences */}
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="w-full flex items-center justify-between px-4 py-3.5 min-h-[56px] hover:bg-surface-container-low active:scale-[0.99] transition-all duration-150 text-left"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-surface-container text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">
                  settings
                </span>
              </div>
              <div>
                <p className="font-title-lg text-title-lg text-on-surface">
                  {t.settings.title}
                </p>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {t.app.version}
                </p>
              </div>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant">
              chevron_right
            </span>
          </button>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-between px-4 py-3.5 min-h-[56px] hover:bg-error-container/35 active:scale-[0.99] transition-all duration-150 text-left"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">
                  logout
                </span>
              </div>
              <p className="font-title-lg text-title-lg text-error">
                {t.auth.logout}
              </p>
            </div>
            <span className="material-symbols-outlined text-error">
              chevron_right
            </span>
          </button>
        </div>
      </section>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.profile.editProfile}
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 backdrop-blur-sm p-4"
        >
          <div className="bg-surface-container-lowest w-full max-w-md rounded-2xl p-6 ambient-float border border-outline-variant/30 space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-headline-sm text-headline-sm text-on-surface">
                {t.profile.editProfile}
              </h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label={t.common.close}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block font-label-md text-label-md text-on-surface mb-1">
                  {t.auth.fullName}
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                />
              </div>

              <div>
                <label className="block font-label-md text-label-md text-on-surface mb-1">
                  {t.auth.wardLabel}
                </label>
                <select
                  value={editWard}
                  onChange={(e) => setEditWard(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                >
                  <option value="">{t.auth.selectWardPlaceholder}</option>
                  {wardOptions.map((w) => (
                    <option key={w.wardNumber} value={w.wardNumber}>
                      {language === 'ne' ? w.labelNe : w.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-label-md text-label-md text-on-surface mb-1">
                  {t.auth.address}
                </label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                />
              </div>

              <div>
                <label className="block font-label-md text-label-md text-on-surface mb-1">
                  {t.auth.mobile}
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder={t.auth.mobilePlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                />
              </div>

              <div>
                <label className="block font-label-md text-label-md text-on-surface mb-1">
                  {t.auth.gender}
                </label>
                <select
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                >
                  <option value="">{t.common.optional}</option>
                  <option value="female">{t.auth.genderFemale}</option>
                  <option value="male">{t.auth.genderMale}</option>
                  <option value="other">{t.auth.genderOther}</option>
                  <option value="prefer_not_to_say">
                    {t.auth.genderPreferNot}
                  </option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-on-surface-variant hover:bg-surface-container"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-primary-container text-on-primary hover:bg-primary disabled:opacity-60"
                >
                  {savingProfile ? t.common.loading : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {passwordOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.profile.changePassword}
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 backdrop-blur-sm p-4"
        >
          <div className="bg-surface-container-lowest w-full max-w-md rounded-2xl p-6 ambient-float border border-outline-variant/30 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline-sm text-headline-sm text-on-surface">
                {t.profile.changePassword}
              </h2>
              <button
                type="button"
                onClick={() => setPasswordOpen(false)}
                aria-label={t.common.close}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              {passwordError && (
                <p className="text-xs text-error bg-error-container/70 px-3 py-2 rounded-lg">
                  {passwordError}
                </p>
              )}

              <div>
                <label className="block font-label-md text-label-md text-on-surface mb-1">
                  {t.auth.password}
                </label>
                <input
                  type="password"
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                />
              </div>

              <div>
                <label className="block font-label-md text-label-md text-on-surface mb-1">
                  {t.auth.confirmPassword}
                </label>
                <input
                  type="password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-on-surface-variant hover:bg-surface-container"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-primary-container text-on-primary hover:bg-primary disabled:opacity-60"
                >
                  {savingPassword ? t.common.loading : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfilePage;
