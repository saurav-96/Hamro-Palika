import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { AppSettingsProvider } from './contexts/AppSettingsContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './components/shared/Toast';
import { ProtectedRoute } from './components/shared/ProtectedRoute';
import { CitizenLayout } from './layouts/CitizenLayout';
import { AdminLayout } from './layouts/AdminLayout';

// Public pages
import { SplashPage } from './pages/citizen/SplashPage';
import { OnboardingPage } from './pages/citizen/OnboardingPage';
import { LoginPage } from './pages/citizen/LoginPage';
import { RegisterPage } from './pages/citizen/RegisterPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';

// Citizen pages
import { HomeDashboardPage } from './pages/citizen/HomeDashboardPage';
import { MyComplaintsPage } from './pages/citizen/MyComplaintsPage';
import { NotificationsPage } from './pages/citizen/NotificationsPage';
import { ProfilePage } from './pages/citizen/ProfilePage';
import { SubmitComplaintPage } from './pages/citizen/SubmitComplaintPage';
import { SubmissionSuccessPage } from './pages/citizen/SubmissionSuccessPage';
import { ComplaintDetailsPage } from './pages/citizen/ComplaintDetailsPage';
import { SettingsPage } from './pages/citizen/SettingsPage';

// Admin pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { ComplaintManagementPage } from './pages/admin/ComplaintManagementPage';
import { AdminComplaintDetailsPage } from './pages/admin/AdminComplaintDetailsPage';
import { CitizenManagementPage } from './pages/admin/CitizenManagementPage';
import { WardAnalyticsPage } from './pages/admin/WardAnalyticsPage';
import { CategoryAnalyticsPage } from './pages/admin/CategoryAnalyticsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { StaffManagementPage } from './pages/admin/StaffManagementPage';
import { AdminAnnouncementsPage } from './pages/admin/AdminAnnouncementsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

export function App(): React.ReactElement {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ThemeProvider>
      <AuthProvider>
        <AppSettingsProvider>
          <LanguageProvider>
            <NotificationProvider>
              <ToastProvider>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<SplashPage />} />
                <Route path="/onboarding" element={<OnboardingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/reset-password" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />

                {/* Protected Citizen Routes with Bottom Nav Layout */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['citizen']}>
                      <CitizenLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/home" element={<HomeDashboardPage />} />
                  <Route path="/complaints" element={<MyComplaintsPage />} />
                  <Route path="/alerts" element={<NotificationsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                </Route>

                {/* Protected Citizen Standalone Sub-pages (no bottom nav) */}
                <Route
                  path="/submit"
                  element={
                    <ProtectedRoute allowedRoles={['citizen']}>
                      <SubmitComplaintPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/submit-success"
                  element={
                    <ProtectedRoute allowedRoles={['citizen']}>
                      <SubmissionSuccessPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/complaints/:id"
                  element={
                    <ProtectedRoute allowedRoles={['citizen']}>
                      <ComplaintDetailsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute allowedRoles={['citizen']}>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Protected Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['staff', 'super_admin']}>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route
                    index
                    element={<Navigate to="/admin/dashboard" replace />}
                  />
                  <Route path="dashboard" element={<AdminDashboardPage />} />
                  <Route
                    path="complaints"
                    element={
                      <ProtectedRoute
                        allowedRoles={['staff', 'super_admin']}
                        requiredPermission="view_complaints"
                      >
                        <ComplaintManagementPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="complaints/:id"
                    element={
                      <ProtectedRoute
                        allowedRoles={['staff', 'super_admin']}
                        requiredPermission="view_complaints"
                      >
                        <AdminComplaintDetailsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="citizens"
                    element={
                      <ProtectedRoute
                        allowedRoles={['staff', 'super_admin']}
                        requiredPermission="view_citizens"
                      >
                        <CitizenManagementPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="analytics/wards"
                    element={
                      <ProtectedRoute
                        allowedRoles={['staff', 'super_admin']}
                        requiredPermission="access_analytics"
                      >
                        <WardAnalyticsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="analytics/categories"
                    element={
                      <ProtectedRoute
                        allowedRoles={['staff', 'super_admin']}
                        requiredPermission="access_analytics"
                      >
                        <CategoryAnalyticsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="reports"
                    element={
                      <ProtectedRoute
                        allowedRoles={['staff', 'super_admin']}
                        requiredPermission="export_reports"
                      >
                        <AdminReportsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="staff"
                    element={
                      <ProtectedRoute allowedRoles={['super_admin']}>
                        <StaffManagementPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="announcements"
                    element={
                      <ProtectedRoute
                        allowedRoles={['staff', 'super_admin']}
                        requiredPermission="manage_announcements"
                      >
                        <AdminAnnouncementsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="settings"
                    element={
                      <ProtectedRoute allowedRoles={['super_admin']}>
                        <AdminSettingsPage />
                      </ProtectedRoute>
                    }
                  />
                </Route>

                {/* Catch-all Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </ToastProvider>
            </NotificationProvider>
          </LanguageProvider>
        </AppSettingsProvider>
      </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
