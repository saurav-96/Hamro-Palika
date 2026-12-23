import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../components/shared/Toast';
import { NetworkBanner } from '../../components/shared/NetworkBanner';
import { ThemeToggle } from '../../components/shared/ThemeToggle';

const REMEMBER_EMAIL_KEY = 'hamro_palika_remember_email';

export function LoginPage(): React.ReactElement {
  const {
    user,
    profile,
    signInWithPassword,
    resetPasswordForEmail,
    updatePassword,
  } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const isResetRoute =
    location.pathname === '/reset-password' ||
    new URLSearchParams(location.search).get('type') === 'recovery' ||
    location.hash.includes('type=recovery');

  const [email, setEmail] = useState<string>(() => {
    try {
      return window.localStorage.getItem(REMEMBER_EMAIL_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_EMAIL_KEY));
    } catch {
      return false;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Forgot Password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSending, setForgotSending] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);

  // Reset Password flow state
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Redirect already authenticated users unless in recovery flow
  useEffect(() => {
    if (isResetRoute || !user) return;
    if (profile?.role === 'staff' || profile?.role === 'super_admin') {
      navigate('/admin/dashboard', { replace: true });
    } else if (profile) {
      navigate('/home', { replace: true });
    }
  }, [user, profile, isResetRoute, navigate]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg(t.validation.requiredField);
      return;
    }

    setSubmitting(true);
    try {
      await signInWithPassword(email, password);
      try {
        if (rememberMe) {
          window.localStorage.setItem(
            REMEMBER_EMAIL_KEY,
            email.trim().toLowerCase()
          );
        } else {
          window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // Ignore storage errors
      }
      navigate('/home', { replace: true });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t.validation.loginFailed;
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    if (!forgotEmail.trim()) {
      setForgotError(t.validation.invalidEmail);
      return;
    }

    setForgotSending(true);
    try {
      await resetPasswordForEmail(forgotEmail);
      setForgotSent(true);
      showToast(
        language === 'ne'
          ? 'पासवर्ड रिसेट लिङ्क तपाईंको इमेलमा पठाइएको छ।'
          : 'Password reset link sent to your email.',
        'success'
      );
    } catch (err) {
      setForgotError(
        err instanceof Error ? err.message : t.validation.networkError
      );
    } finally {
      setForgotSending(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (newPassword.length < 8) {
      setResetError(t.validation.passwordMinLength);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setResetError(t.validation.passwordMismatch);
      return;
    }

    setResetting(true);
    try {
      await updatePassword(newPassword);
      showToast(
        language === 'ne'
          ? 'पासवर्ड सफलतापूर्वक परिवर्तन भयो।'
          : 'Password updated successfully.',
        'success'
      );
      navigate('/home', { replace: true });
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : t.validation.networkError
      );
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="bg-background text-on-background min-h-[100dvh] flex flex-col antialiased selection:bg-primary-fixed selection:text-on-primary-fixed">
      <NetworkBanner />

      {/* Top Bar with Language Switcher */}
      <header className="w-full px-4 py-3 flex items-center justify-between max-w-md mx-auto">
        <div className="flex items-center gap-2 text-on-surface-variant">
          <span className="material-symbols-outlined text-primary">
            language
          </span>
          <span className="font-label-md text-label-md">
            {t.common.language}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggle className="w-9 h-9" />
          <div
            aria-label="Language switcher"
            className="inline-flex items-center bg-surface-container-low p-1 rounded-full border border-outline-variant/40"
            role="group"
          >
            <button
              type="button"
              onClick={() => setLanguage('ne')}
              className={`px-3 py-1 rounded-full font-label-md text-label-md transition-all duration-200 ${
                language === 'ne'
                  ? 'bg-primary-container text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              नेपाली
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-3 py-1 rounded-full font-label-md text-label-md transition-all duration-200 ${
                language === 'en'
                  ? 'bg-primary-container text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center px-4 py-6 max-w-md w-full mx-auto">
        {/* Brand Emblem */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-primary-container text-on-primary flex items-center justify-center shadow-md mb-4">
            <span className="material-symbols-outlined icon-filled text-3xl">
              location_city
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-headline-md text-headline-md text-primary tracking-tight">
              {t.app.name}
            </span>
            <span className="font-title-md text-title-md text-on-surface-variant mt-0.5">
              {t.app.municipality}
            </span>
          </div>
          <h1 className="font-headline-lg text-headline-lg text-on-background mt-6">
            {isResetRoute
              ? language === 'ne'
                ? 'नयाँ पासवर्ड सेट गर्नुहोस्'
                : 'Set New Password'
              : t.auth.welcomeBack}
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1.5">
            {isResetRoute
              ? language === 'ne'
                ? 'कृपया कम्तिमा ८ अक्षरको नयाँ पासवर्ड राख्नुहोस्।'
                : 'Enter a new password with at least 8 characters.'
              : t.auth.loginSubtitle}
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/30">
          {isResetRoute ? (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-5">
              {resetError && (
                <div className="rounded-xl p-3 bg-error-container text-on-error-container text-xs font-medium flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">
                    error
                  </span>
                  <span>{resetError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="new-password"
                  className="block font-title-md text-title-md text-on-surface mb-1.5"
                >
                  {t.auth.password}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                    <span className="material-symbols-outlined text-xl">
                      lock
                    </span>
                  </div>
                  <input
                    id="new-password"
                    type="password"
                    minLength={8}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="w-full min-h-[48px] pl-11 pr-4 py-2.5 bg-surface-container-lowest border border-outline rounded-xl font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="block font-title-md text-title-md text-on-surface mb-1.5"
                >
                  {t.auth.confirmPassword}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                    <span className="material-symbols-outlined text-xl">
                      lock_reset
                    </span>
                  </div>
                  <input
                    id="confirm-new-password"
                    type="password"
                    minLength={8}
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="w-full min-h-[48px] pl-11 pr-4 py-2.5 bg-surface-container-lowest border border-outline rounded-xl font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={resetting}
                className="w-full min-h-[48px] bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg rounded-xl shadow-sm active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <span>{resetting ? t.common.loading : t.common.save}</span>
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleLoginSubmit}
              className="space-y-5"
              noValidate
            >
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl p-3 bg-error-container text-on-error-container text-xs font-medium flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    error
                  </span>
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="email"
                  className="block font-title-md text-title-md text-on-surface mb-1.5"
                >
                  {t.auth.email}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                    <span className="material-symbols-outlined text-xl">
                      mail
                    </span>
                  </div>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.auth.emailPlaceholder}
                    className="w-full min-h-[48px] pl-11 pr-4 py-2.5 bg-surface-container-lowest border border-outline rounded-xl font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block font-title-md text-title-md text-on-surface mb-1.5"
                >
                  {t.auth.password}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                    <span className="material-symbols-outlined text-xl">
                      lock
                    </span>
                  </div>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="w-full min-h-[48px] pl-11 pr-12 py-2.5 bg-surface-container-lowest border border-outline rounded-xl font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Toggle password visibility"
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-on-surface-variant hover:text-primary-container transition-colors focus:outline-none"
                  >
                    <span className="material-symbols-outlined text-xl">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-outline text-primary-container focus:ring-primary-container/30 cursor-pointer"
                  />
                  <span className="font-body-sm text-body-sm text-on-surface">
                    {t.auth.rememberMe}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(email);
                    setForgotSent(false);
                    setForgotError(null);
                    setForgotOpen(true);
                  }}
                  className="font-body-sm text-body-sm font-medium text-primary-container hover:text-primary hover:underline transition-colors text-right"
                >
                  {t.auth.forgotPassword}
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg rounded-xl shadow-sm active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 mt-2 disabled:opacity-60"
              >
                <span>{submitting ? t.common.loading : t.auth.loginButton}</span>
              </button>
            </form>
          )}
        </div>

        {/* Registration & Admin Links */}
        <div className="mt-8 text-center space-y-3">
          <p className="font-body-md text-body-md text-on-surface-variant">
            {t.auth.noAccount}{' '}
            <Link
              to="/register"
              className="font-label-lg text-label-lg text-primary-container hover:text-primary hover:underline ml-1 transition-colors"
            >
              {t.auth.createAccount}
            </Link>
          </p>
          <p>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1 text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">
                admin_panel_settings
              </span>
              <span>{t.app.adminPortal}</span>
            </Link>
          </p>
        </div>
      </main>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.auth.forgotPassword}
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 backdrop-blur-sm p-4"
        >
          <div className="bg-surface-container-lowest w-full max-w-md rounded-2xl p-6 ambient-float border border-outline-variant/30 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline-sm text-headline-sm text-on-surface">
                {t.auth.forgotPassword}
              </h2>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label={t.common.close}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {forgotSent ? (
              <div className="space-y-4">
                <div className="rounded-xl p-4 bg-secondary-container/60 text-on-secondary-fixed text-sm flex items-start gap-2.5">
                  <span className="material-symbols-outlined icon-filled text-secondary text-[20px] shrink-0">
                    mark_email_read
                  </span>
                  <p>
                    {language === 'ne'
                      ? `${forgotEmail} मा पासवर्ड रिसेट लिङ्क पठाइएको छ। कृपया आफ्नो इमेल जाँच गर्नुहोस्।`
                      : `A password reset link has been sent to ${forgotEmail}. Please check your inbox.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="w-full min-h-[44px] rounded-xl bg-primary-container text-on-primary font-label-lg text-label-lg"
                >
                  {t.common.close}
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-sm text-on-surface-variant">
                  {language === 'ne'
                    ? 'तपाईंको दर्ता गरिएको इमेल ठेगाना प्रविष्ट गर्नुहोस्। हामी पासवर्ड रिसेट लिङ्क पठाउनेछौं।'
                    : 'Enter your registered email address and we will send you a password reset link.'}
                </p>

                {forgotError && (
                  <p className="text-xs text-error bg-error-container/70 px-3 py-2 rounded-lg">
                    {forgotError}
                  </p>
                )}

                <div>
                  <label
                    htmlFor="forgot-email"
                    className="block font-label-md text-label-md text-on-surface mb-1.5"
                  >
                    {t.auth.email}
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder={t.auth.emailPlaceholder}
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-surface-container-lowest border border-outline rounded-xl text-sm text-on-surface focus:outline-none focus:border-primary-container"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    className="px-4 py-2 rounded-xl text-sm font-semibold text-on-surface-variant hover:bg-surface-container"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={forgotSending}
                    className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary-container hover:bg-primary text-on-primary disabled:opacity-60"
                  >
                    {forgotSending ? t.common.loading : t.common.send}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default LoginPage;
