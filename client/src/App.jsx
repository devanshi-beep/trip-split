import React, { Suspense, lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TripProvider } from './context/TripContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LoadingState } from './components/ui/StateViews';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { JoinTripPage } from './pages/JoinTripPage';
import { PrivacyPolicyPage, SupportPage, TermsOfServicePage } from './pages/LegalPages';

function isChunkLoadError(err) {
  const msg = String(err?.message || err || '');
  return (
    err?.name === 'ChunkLoadError' ||
    /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\d]+ failed/i.test(
      msg
    )
  );
}

function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      const mod = await importer();
      try {
        window.sessionStorage?.removeItem('ts_chunk_retry_ts');
      } catch {
        // Ignore storage restrictions
      }
      return mod;
    } catch (err) {
      if (typeof window !== 'undefined' && isChunkLoadError(err)) {
        try {
          const lastRetry = Number(window.sessionStorage?.getItem('ts_chunk_retry_ts') || 0);
          if (!lastRetry || Date.now() - lastRetry > 15000) {
            window.sessionStorage?.setItem('ts_chunk_retry_ts', String(Date.now()));
            window.location.reload();
            return new Promise(() => {});
          }
        } catch {
          // Fall through if storage unavailable
        }
      }
      throw err;
    }
  });
}

const DashboardPage = lazyWithRetry(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const MyTripsPage = lazyWithRetry(() =>
  import('./pages/MyTripsPage').then((m) => ({ default: m.MyTripsPage }))
);
const TripDetailsPage = lazyWithRetry(() =>
  import('./pages/TripDetailsPage').then((m) => ({ default: m.TripDetailsPage }))
);
const TripSummaryPage = lazyWithRetry(() =>
  import('./pages/TripSummaryPage').then((m) => ({ default: m.TripSummaryPage }))
);
const ExpensesPage = lazyWithRetry(() =>
  import('./pages/ExpensesPage').then((m) => ({ default: m.ExpensesPage }))
);
const SettlementsPage = lazyWithRetry(() =>
  import('./pages/SettlementsPage').then((m) => ({ default: m.SettlementsPage }))
);
const AnalyticsPage = lazyWithRetry(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const ProfileSettingsPage = lazyWithRetry(() =>
  import('./pages/ProfileSettingsPage').then((m) => ({
    default: m.ProfileSettingsPage,
  }))
);
const TripMateAiPage = lazyWithRetry(() =>
  import('./pages/TripMateAiPage').then((m) => ({
    default: m.TripMateAiPage,
  }))
);

function RouteFallback() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)', padding: 28 }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <LoadingState rows={4} label="Loading page..." />
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
        <Route path="/reset-password" element={<AuthPage mode="forgot" />} />
        <Route path="/reset-password/:token" element={<AuthPage mode="forgot" />} />
        <Route path="/invite/:token" element={<JoinTripPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsOfServicePage />} />
        <Route path="/support" element={<SupportPage />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/trips"
          element={
            <ProtectedRoute>
              <MyTripsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/trips/:tripId"
          element={
            <ProtectedRoute>
              <TripDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/trips/:tripId/summary"
          element={
            <ProtectedRoute>
              <TripSummaryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/expenses"
          element={
            <ProtectedRoute>
              <ExpensesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settlements"
          element={
            <ProtectedRoute>
              <SettlementsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/analytics"
          element={
            <ProtectedRoute>
              <AnalyticsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/assistant"
          element={
            <ProtectedRoute>
              <TripMateAiPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfileSettingsPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <TripProvider>
          <BrowserRouter
            future={{
              v7_startTransition: true,
              v7_relativeSplatPath: true,
            }}
          >
            <AppRoutes />
          </BrowserRouter>
        </TripProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
