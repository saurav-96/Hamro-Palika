import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LanguageToggle } from '../../components/shared/LanguageToggle';
import { ThemeToggle } from '../../components/shared/ThemeToggle';
import { useToast } from '../../components/shared/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { fetchProfile } from '../../services/authService';
import { getDemoSession } from '../../services/localDemoStore';

export function AdminLoginPage(): React.ReactElement {
  const {
    user,
    profile,
    loading,
    signInWithPassword,
    signOut,
    resetPasswordForEmail,
  } = useAuth();
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSending, setResetSending] = useState(false);

  const fromPath =
    (location.state as { from?: string } | null)?.from ?? '/admin/dashboard';

  useEffect(() => {
    if (!loading && user && profile) {
      if (
        (profile.role === 'super_admin' || profile.role === 'staff') &&
        profile.is_active
      ) {
        navigate(fromPath, { replace: true });
      }
    }
  }, [loading, user, profile, navigate, fromPath]);

  if (
    !loading &&
    user &&
    profile &&
    (profile.role === 'super_admin' || profile.role === 'staff') &&
    profile.is_active
  ) {
    return <Navigate to={fromPath} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg(t.validation.requiredField);
      return;
    }

    setSubmitting(true);
    try {
      await signInWithPassword(email.trim(), password);
      let signedInUserId: string | null = null;
      if (isSupabaseConfigured) {
        const {
          data: { user: signedInUser },
        } = await supabase.auth.getUser();
        signedInUserId = signedInUser?.id ?? null;
      } else {
        signedInUserId = getDemoSession().user?.id ?? null;
      }

      if (!signedInUserId) {
        throw new Error(t.validation.loginFailed);
      }

      const loadedProfile = await fetchProfile(signedInUserId);
      if (
        !loadedProfile ||
        (loadedProfile.role !== 'super_admin' && loadedProfile.role !== 'staff')
      ) {
        await signOut();
        setErrorMsg(
          language === 'ne'
            ? 'पहुँच अस्वीकृत: यो पोर्टल अधिकृत नगर कर्मचारीहरूका लागि मात्र हो।'
            : 'Access denied: This portal is restricted to authorized municipal staff and administrators.'
        );
        return;
      }

      if (!loadedProfile.is_active) {
        await signOut();
        setErrorMsg(
          language === 'ne'
            ? 'तपाईंको खाता निष्क्रिय गरिएको छ। सुपर एडमिनसँग सम्पर्क गर्नुहोस्।'
            : 'Your staff account is deactivated. Please contact a Super Admin.'
        );
        return;
      }

      showToast(
        language === 'ne'
          ? `${t.app.name} प्रशासनिक पोर्टलमा स्वागत छ।`
          : `Welcome to the ${t.app.name} Admin Portal.`,
        'success'
      );
      navigate(fromPath, { replace: true });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t.validation.loginFailed;
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetSending(true);
    try {
      await resetPasswordForEmail(
        resetEmail.trim(),
        `${window.location.origin}/admin/login`
      );
      showToast(
        language === 'ne'
          ? 'पासवर्ड रिसेट लिंक तपाईंको इमेलमा पठाइएको छ।'
          : 'Password reset link sent to your official email.',
        'success'
      );
      setForgotOpen(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setResetSending(false);
    }
  };

  return (
    <div className="bg-surface text-on-surface min-h-screen flex flex-col justify-center items-center px-4 py-8 relative overflow-x-hidden">
      {/* Subtle Civic Background Tonal Accents */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-surface-container-low opacity-80 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-primary-fixed opacity-40 blur-3xl" />
      </div>

      {/* Top Bar: Back to Citizen Login + Language Toggle */}
      <div className="w-full max-w-md mx-auto flex items-center justify-between mb-4 z-20">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/50 text-on-surface-variant hover:text-primary hover:border-primary/40 text-xs font-semibold shadow-xs transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">
            arrow_back
          </span>
          <span>
            {language === 'ne' ? 'नागरिक लगइन' : 'Citizen Login'}
          </span>
        </Link>
        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggle className="w-9 h-9" />
          <LanguageToggle compact />
        </div>
      </div>

      {/* Main Admin Login Container */}
      <main className="w-full max-w-md mx-auto">
        {/* Administrative Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-xl bg-primary text-on-primary flex items-center justify-center shadow-md mb-4">
            <span className="material-symbols-outlined text-3xl">
              admin_panel_settings
            </span>
          </div>
          <h1 className="text-2xl font-bold text-on-surface tracking-tight">
            {t.app.nameEn}
          </h1>
          <p className="text-base font-semibold text-on-surface-variant mt-0.5">
            {t.app.name}
          </p>

          {/* Deep Blue Administrative Accent Badge */}
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary text-on-primary shadow-sm">
            <span className="material-symbols-outlined icon-filled text-sm">
              verified_user
            </span>
            <span className="text-[11px] font-medium">
              {language === 'ne'
                ? 'प्रशासनिक पोर्टल • अधिकृत कर्मचारीहरूका लागि मात्र'
                : 'Admin Portal — Authorized Personnel Only'}
            </span>
          </div>
        </div>

        {/* Material Design 3 Elevated Login Card */}
        <div className="bg-surface-container-lowest rounded-xl p-6 sm:p-8 shadow-sm border border-outline-variant/40">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-on-surface">
              {t.adminLogin.title}
            </h2>
            <p className="text-xs text-on-surface-variant mt-1">
              {t.adminLogin.subtitle}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 p-3 rounded-xl bg-error-container text-on-error-container text-xs font-medium flex items-start gap-2"
            >
              <span className="material-symbols-outlined icon-filled text-[18px] shrink-0">
                error
              </span>
              <span>{errorMsg}</span>
            </div>
          )}

          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Email Input */}
            <div>
              <label
                className="block text-xs font-semibold text-on-surface mb-1.5"
                htmlFor="admin-email"
              >
                {t.adminLogin.emailLabel}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                  <span className="material-symbols-outlined text-xl">
                    mail
                  </span>
                </div>
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.adminLogin.emailPlaceholder}
                  className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-container-lowest border border-outline text-on-surface text-sm placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all"
                />
              </div>
            </div>

            {/* Password Input with Visibility Toggle */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  className="block text-xs font-semibold text-on-surface"
                  htmlFor="admin-password"
                >
                  {t.adminLogin.passwordLabel}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setForgotOpen(true);
                  }}
                  className="text-xs font-semibold text-primary-container hover:text-primary transition-colors"
                >
                  {t.auth.forgotPassword}
                </button>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                  <span className="material-symbols-outlined text-xl">
                    lock
                  </span>
                </div>
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-12 pl-11 pr-12 rounded-xl bg-surface-container-lowest border border-outline text-on-surface text-sm placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-on-surface-variant hover:text-on-surface transition-colors focus:outline-none"
                >
                  <span className="material-symbols-outlined text-xl">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Primary Blue Admin Login Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-xl bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary text-sm font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all duration-150 mt-2"
            >
              <span className="material-symbols-outlined text-xl">login</span>
              <span>
                {submitting ? t.common.loading : t.adminLogin.loginButton}
              </span>
            </button>
          </form>

          {/* Security Notice Footer inside Card (No public registration link) */}
          <div className="mt-6 pt-5 border-t border-outline-variant/40 flex items-start gap-2.5 text-on-surface-variant">
            <span className="material-symbols-outlined text-lg text-primary shrink-0 mt-0.5">
              shield
            </span>
            <p className="text-xs leading-relaxed">
              {t.adminLogin.securityNotice}
            </p>
          </div>

          {/* Return to Citizen Login Link */}
          <div className="mt-4 pt-4 border-t border-outline-variant/30 text-center">
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-primary-container hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">
                person
              </span>
              <span>
                {language === 'ne'
                  ? 'नागरिक लगइन पोर्टलमा फर्कनुहोस्'
                  : 'Back to Citizen Login Portal'}
              </span>
            </Link>
          </div>
        </div>

        {/* Municipal Footer */}
        <footer className="mt-6 text-center">
          <p className="text-[11px] font-medium text-on-surface-variant">
            © {t.app.municipality}
          </p>
        </footer>
      </main>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setForgotOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface">
                {t.auth.forgotPassword}
              </h3>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>
            <p className="text-xs text-on-surface-variant">
              {language === 'ne'
                ? 'पासवर्ड रिसेट लिंक प्राप्त गर्न आफ्नो आधिकारिक इमेल ठेगाना प्रविष्ट गर्नुहोस्।'
                : 'Enter your official email address to receive a password reset link.'}
            </p>
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder={t.adminLogin.emailPlaceholder}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-lowest border border-outline text-sm text-on-surface focus:outline-none focus:border-primary-container"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container text-on-surface-variant text-xs font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={resetSending}
                  className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-xs font-semibold disabled:opacity-60"
                >
                  {resetSending ? t.common.loading : t.common.send}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminLoginPage;
