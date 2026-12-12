import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTrips } from '../../context/TripContext';
import { LoadingState } from '../ui/StateViews';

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
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
