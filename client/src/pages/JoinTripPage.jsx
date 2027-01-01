import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, Compass, MapPin, Users } from 'lucide-react';
import { SmartImage } from '../components/ui/SmartImage';
import { resolveTripCoverImage } from '../data/destinations';
import { ErrorState, LoadingState } from '../components/ui/StateViews';
import { useTrips } from '../context/TripContext';
import { extractApiErrorMessage, inviteApi } from '../services/api';

const THEME_BG = {
  mint: 'var(--bg-mint)',
  sage: 'var(--bg-sage)',
  slate: 'var(--bg-slate)',
  blush: 'var(--bg-blush)',
  apricot: 'var(--bg-apricot)',
};

export function JoinTripPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, loadTrips, showToast } = useTrips();

  const [tripPreview, setTripPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const data = await inviteApi.preview(token);
        if (active) setTripPreview(data.trip);
      } catch (err) {
        if (active) setError(extractApiErrorMessage(err, 'Invalid or expired invitation link.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token, retryTick]);

  const handleJoin = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setJoining(true);
    setError('');
    try {
      const result = await inviteApi.join(token);
      await loadTrips();
      showToast(
        result.alreadyMember
          ? `You are already in ${result.tripTitle}`
          : `Joined ${result.tripTitle}!`
      );
      navigate(`/trips/${result.tripId}`, { replace: true });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Could not join this trip.'));
    } finally {
      setJoining(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background:
          'radial-gradient(circle at 85% 15%, rgba(49, 86, 138, 0.36) 0%, transparent 40%), var(--bg-canvas)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div style={{ width: '100%', maxWidth: 520 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Link to="/" className="squircle-btn" aria-label="Back to home">
            <ArrowLeft size={18} />
          </Link>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-serif)', fontWeight: 700 }}>
            <Compass size={18} />
            Trip Split Invite
          </span>
        </div>

        {loading && <LoadingState rows={3} label="Validating invitation link..." />}
        {!loading && error && (
          <ErrorState
            title="Invitation Unavailable"
            description={error}
            onRetry={() => setRetryTick((prev) => prev + 1)}
          />
        )}

        {!loading && !error && tripPreview && (
          <div
            style={{
              background: THEME_BG[tripPreview.theme] || 'var(--bg-mint)',
              borderRadius: 'var(--radius-xl)',
              padding: 20,
              boxShadow: 'var(--shadow-float)',
              display: 'grid',
              gap: 16,
            }}
          >
            <div className="framed-illustration photo-zoom-container">
              <SmartImage
                src={resolveTripCoverImage(tripPreview)}
                alt={`${tripPreview.title} in ${tripPreview.location}`}
                fallbackVariant={tripPreview.illustration}
                height={200}
                priority
              />
            </div>

            <div
              style={{
                background: 'var(--surface-white)',
                borderRadius: 'var(--radius-lg)',
                padding: 22,
                display: 'grid',
                gap: 14,
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-terracotta)' }}>
                  Invited by {tripPreview.organizerName}
                </div>
                <h1 className="editorial-heading" style={{ fontSize: '1.7rem', fontWeight: 700, marginTop: 4 }}>
                  {tripPreview.title}
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                  {tripPreview.subtitle}
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {tripPreview.location && (
                  <span className="pill-chip" style={{ fontSize: '0.78rem', padding: '6px 12px' }}>
                    <MapPin size={13} />
                    {tripPreview.location}
                  </span>
                )}
                <span className="pill-chip" style={{ fontSize: '0.78rem', padding: '6px 12px' }}>
                  <Calendar size={13} />
                  {tripPreview.dateRange}
                </span>
                <span className="pill-chip" style={{ fontSize: '0.78rem', padding: '6px 12px' }}>
                  <Users size={13} />
                  {tripPreview.memberCount} {tripPreview.memberCount === 1 ? 'friend' : 'friends'}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                Joining lets you view shared trip expenses, add your own bills, and see who owes whom.
              </p>

              <button
                type="button"
                disabled={joining}
                onClick={handleJoin}
                style={{
                  border: 'none',
                  borderRadius: 'var(--radius-pill)',
                  background: 'var(--btn-ink)',
                  color: '#FFFFFF',
                  padding: '13px 22px',
                  fontWeight: 700,
                  fontSize: '0.94rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <CheckCircle2 size={17} />
                {isAuthenticated
                  ? joining
                    ? 'Joining trip...'
                    : 'Join This Trip'
                  : 'Sign In to Join Trip'}
              </button>

              {!isAuthenticated && (
                <div style={{ textAlign: 'center', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  New to Trip Split?{' '}
                  <Link
                    to="/signup"
                    state={{ from: location }}
                    style={{ color: 'var(--accent-terracotta)', fontWeight: 700 }}
                  >
                    Create an account &amp; join
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
