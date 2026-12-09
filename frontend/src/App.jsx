import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { Layout } from './components/Layout.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { UserDashboardPage } from './pages/UserDashboardPage.jsx';
import { ReportLostPage } from './pages/ReportLostPage.jsx';
import { ReportFoundPage } from './pages/ReportFoundPage.jsx';
import { BrowseItemsPage } from './pages/BrowseItemsPage.jsx';
import { MatchResultsPage } from './pages/MatchResultsPage.jsx';
import { OwnershipVerificationPage } from './pages/OwnershipVerificationPage.jsx';
import { NotificationsPage } from './pages/NotificationsPage.jsx';
import { RecoveryTrackingPage } from './pages/RecoveryTrackingPage.jsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05070e] text-sm text-slate-400">
        Initializing The Lost &amp; Found Detective...
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <Layout>{children}</Layout>;
}

function PublicOrLayout({ children }) {
  const { user } = useAuth();
  if (user) return <Layout>{children}</Layout>;
  return (
    <div className="min-h-screen bg-[#05070e] p-4 lg:p-8">
      <div className="mx-auto max-w-7xl">{children}</div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/login" element={<Navigate to="/auth" replace />} />
          <Route path="/register" element={<Navigate to="/auth?mode=register" replace />} />

          <Route
            path="/browse"
            element={
              <PublicOrLayout>
                <BrowseItemsPage />
              </PublicOrLayout>
            }
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <UserDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/report-lost"
            element={
              <ProtectedRoute>
                <ReportLostPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/report-found"
            element={
              <ProtectedRoute>
                <ReportFoundPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/matches"
            element={
              <ProtectedRoute>
                <MatchResultsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/verification"
            element={
              <ProtectedRoute>
                <OwnershipVerificationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/verification/:matchId"
            element={
              <ProtectedRoute>
                <OwnershipVerificationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recovery"
            element={
              <ProtectedRoute>
                <RecoveryTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recovery/:matchId"
            element={
              <ProtectedRoute>
                <RecoveryTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute adminOnly>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
