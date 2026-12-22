import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import type { StaffPermissionType, UserRole } from '../../types/database';
import { LoadingScreen } from './LoadingScreen';

export interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  requiredPermission?: StaffPermissionType;
  redirectTo?: string;
}

export function ProtectedRoute({
  children,
  allowedRoles,
  requiredPermission,
  redirectTo,
}: ProtectedRouteProps): React.ReactElement {
  const {
    user,
    profile,
    loading,
    hasPermission,
  } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen />;
  }

  const isAdminRoute =
    allowedRoles?.includes('staff') || allowedRoles?.includes('super_admin');
  const defaultLoginPath = isAdminRoute ? '/admin/login' : '/login';

  if (!user) {
    return (
      <Navigate
        to={redirectTo ?? defaultLoginPath}
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  if (profile && !profile.is_active) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-surface p-6">
        <div className="max-w-md w-full rounded-2xl bg-surface-container-lowest border border-error/30 p-6 ambient-card text-center space-y-3">
          <span className="material-symbols-outlined icon-filled text-error text-[40px]">
            block
          </span>
          <h2 className="text-lg font-bold text-on-surface">
            Account Deactivated
          </h2>
          <p className="text-sm text-on-surface-variant">
            Your account has been deactivated. Please contact {t.app.municipality} support for assistance.
          </p>
        </div>
      </div>
    );
  }

  if (allowedRoles && profile && !allowedRoles.includes(profile.role)) {
    const fallbackPath =
      profile.role === 'citizen' ? '/home' : '/admin/dashboard';
    return <Navigate to={fallbackPath} replace />;
  }

  if (
    requiredPermission &&
    profile &&
    !hasPermission(requiredPermission)
  ) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <>{children}</>;
}

export default ProtectedRoute;
