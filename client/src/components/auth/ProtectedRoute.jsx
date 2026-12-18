import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTrips } from '../../context/TripContext';
import { LoadingState } from '../ui/StateViews';

export function getSafeRedirectPath(rawPath, fallback = '/dashboard') {
  if (typeof rawPath !== 'string') return fallback;
  const trimmed = rawPath.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\t\r\n]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

export function ProtectedRoute({ children }) {
  const { isAuthenticated, authLoading } = useTrips();
  const location = useLocation();

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--bg-canvas)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <div style={{ width: '100%', maxWidth: 520 }}>
          <LoadingState rows={3} label="Checking your Trip Split session..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const safeFrom = `${location.pathname}${location.search || ''}`;
    return <Navigate to="/login" replace state={{ from: { pathname: getSafeRedirectPath(safeFrom, '/dashboard') } }} />;
  }

  return children;
}
