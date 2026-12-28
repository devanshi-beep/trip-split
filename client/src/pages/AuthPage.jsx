import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Compass, Eye, EyeOff, Plane } from 'lucide-react';
import { SmartImage } from '../components/ui/SmartImage';
import { getSafeRedirectPath } from '../components/auth/ProtectedRoute';
import { EditorialPassportSvg } from '../components/illustrations/TravelSkyDecor';
import { HERO_MEDIA } from '../data/destinations';
import { useTrips } from '../context/TripContext';
import { authApi, extractApiErrorMessage } from '../services/api';
import { isValidUpiId } from '../utils/settlements';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage({ mode = 'login' }) {
  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';
  const navigate = useNavigate();
  const location = useLocation();
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const tokenFromUrl = paramToken || searchParams.get('token') || '';
  const { loginUser, signupUser } = useTrips();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [upiId, setUpiId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState(tokenFromUrl);
  const [forgotStep, setForgotStep] = useState(tokenFromUrl ? 'reset' : 'request');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setError('');
    setNotice(mode === 'login' && location.state?.resetSuccess ? location.state.resetSuccess : '');
    if (mode !== 'forgot') {
      setForgotStep('request');
      setResetToken('');
      setConfirmPassword('');
    } else if (tokenFromUrl) {
      setResetToken(tokenFromUrl);
      setForgotStep('reset');
    } else {
      setForgotStep('request');
    }
  }, [mode, location.state, tokenFromUrl]);

  const redirectTo = getSafeRedirectPath(location.state?.from?.pathname, '/dashboard');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (isForgot) {
      if (forgotStep === 'request') {
        if (!EMAIL_REGEX.test(email.trim())) {
          setError('Please enter your registered email address.');
          return;
        }

        setSubmitting(true);
        try {
          const data = await authApi.forgotPassword({
            email: email.trim(),
          });
          setNotice(
            data?.message ||
              'If an account exists for that email address, a password reset link has been sent.'
          );
        } catch (err) {
          setError(extractApiErrorMessage(err, 'Could not process password reset request.'));
        } finally {
          setSubmitting(false);
        }
        return;
      }

      if (!resetToken.trim()) {
        setError('Reset token is missing or invalid.');
        return;
      }
      if (password.length < 6) {
        setError('New password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        await authApi.resetPassword({
          token: resetToken.trim(),
          newPassword: password,
        });
        setPassword('');
        setConfirmPassword('');
        setForgotStep('done');
        setNotice(
          'Your password has been reset successfully. You can now sign in using your new password.'
        );
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Could not reset password. Please try again.'));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (isSignup && !name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (isSignup && !isValidUpiId(upiId)) {
      setError('Please enter a valid UPI ID (e.g. aarav@okicici).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        await signupUser({ name: name.trim(), email: email.trim(), upiId: upiId.trim(), password });
      } else {
        await loginUser({ email: email.trim(), password });
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Authentication failed. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background:
          'radial-gradient(circle at 12% 18%, rgba(49, 86, 138, 0.36) 0%, transparent 42%), radial-gradient(circle at 86% 84%, rgba(232, 139, 88, 0.14) 0%, transparent 38%), var(--bg-canvas)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(12px, 3vw, 20px)',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        style={{
          width: '100%',
          maxWidth: 980,
          background: 'var(--surface-white)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-float)',
          overflow: 'hidden',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
        }}
      >
        {/* Left Scenic Travel Photography Panel */}
        <div
          style={{
            position: 'relative',
            minHeight: 'clamp(210px, 34vw, 360px)',
            padding: 'clamp(18px, 3.2vw, 28px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 20,
            color: '#FFFFFF',
            background: '#0F1B2E',
          }}
        >
          <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
            <SmartImage
              src={HERO_MEDIA.authBackdrop}
              alt="Scenic alpine lake travel landscape"
              fallbackVariant={isSignup ? 'forests' : 'mountains'}
              priority
              height="100%"
              style={{ height: '100%' }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(13, 24, 44, 0.56) 0%, rgba(12, 22, 39, 0.88) 100%)',
              }}
            />
          </div>

          <div
            style={{
              position: 'relative',
              zIndex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Link to="/" className="squircle-btn" aria-label="Back to landing page">
              <ArrowLeft size={18} />
            </Link>
            <span
              className="glass-dark"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 14px',
                borderRadius: 9999,
                fontFamily: 'var(--font-serif)',
                fontWeight: 700,
                fontSize: '1rem',
              }}
            >
              <Compass size={17} />
              Trip Split
            </span>
          </div>

          <div style={{ position: 'relative', zIndex: 1, display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <span
                className="glass-dark"
                style={{
                  width: 'fit-content',
                  padding: '5px 12px',
                  borderRadius: 9999,
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Plane size={12} />
                Group Expense &amp; UPI Ledger
              </span>
              <EditorialPassportSvg size={44} />
            </div>
            <h2 className="editorial-heading" style={{ fontSize: '1.75rem', color: '#FFFFFF' }}>
              {isForgot ? (
                <>
                  Recover your <strong>ledger access</strong>
                </>
              ) : isSignup ? (
                <>
                  Start your shared <strong>travel ledger</strong>
                </>
              ) : (
                <>
                  Welcome back, <strong>traveler</strong>
                </>
              )}
            </h2>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'rgba(255,255,255,0.86)', lineHeight: 1.55 }}>
              Bring your own trip plans—Trip Split tracks every shared bill, group budget, and minimum UPI settlement cleanly.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div style={{ padding: 'clamp(22px, 4vw, 34px) clamp(18px, 4vw, 30px)', display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
          <div style={{ marginBottom: 22 }}>
            <h1 className="editorial-heading" style={{ fontSize: '1.9rem' }}>
              {isForgot
                ? forgotStep === 'request'
                  ? 'Reset Password'
                  : forgotStep === 'done'
                  ? 'Password Reset Complete'
                  : 'Create New Password'
                : isSignup
                ? 'Create Account'
                : 'Sign In'}
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
              {isForgot ? (
                <>
                  Remembered your password?{' '}
                  <Link
                    to="/login"
                    state={location.state}
                    style={{ color: 'var(--accent-terracotta)', fontWeight: 700 }}
                  >
                    Back to Sign In
                  </Link>
                </>
              ) : isSignup ? (
                <>
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    state={location.state}
                    style={{ color: 'var(--accent-terracotta)', fontWeight: 700 }}
                  >
                    Log in
                  </Link>
                </>
              ) : (
                <>
                  New to Trip Split?{' '}
                  <Link
                    to="/signup"
                    state={location.state}
                    style={{ color: 'var(--accent-terracotta)', fontWeight: 700 }}
                  >
                    Create one
                  </Link>
                </>
              )}
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
            {isSignup && (
              <div>
                <label className="ts-label" htmlFor="auth-name">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  className="ts-input"
                  placeholder="Aarav Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            {isForgot && forgotStep === 'request' && (
              <div>
                <label className="ts-label" htmlFor="auth-email">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  className="ts-input"
                  placeholder="aarav@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            )}

            {!isForgot && (
              <div>
                <label className="ts-label" htmlFor="auth-email">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  className="ts-input"
                  placeholder="aarav@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            )}

            {isSignup && (
              <div>
                <label className="ts-label" htmlFor="auth-upi">
                  Your UPI ID (for receiving settlements)
                </label>
                <input
                  id="auth-upi"
                  className="ts-input"
                  placeholder="aarav.sharma@okicici"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                />
              </div>
            )}

            {(!isForgot || forgotStep === 'reset') && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 4,
                  }}
                >
                  <label className="ts-label" htmlFor="auth-password" style={{ marginBottom: 0 }}>
                    {isForgot ? 'New Password' : 'Password'}
                  </label>
                  {!isSignup && !isForgot && (
                    <Link
                      to="/forgot-password"
                      state={location.state}
                      style={{
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        color: 'var(--accent-terracotta)',
                      }}
                    >
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    className="ts-input"
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{ paddingRight: 44 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}

            {isForgot && forgotStep === 'reset' && (
              <div>
                <label className="ts-label" htmlFor="auth-confirm-password">
                  Confirm New Password
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  className="ts-input"
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            )}

            {notice && (
              <div
                role="status"
                style={{
                  background: 'rgba(16, 185, 129, 0.14)',
                  color: '#34D399',
                  border: '1px solid rgba(52, 211, 153, 0.35)',
                  padding: '10px 14px',
                  borderRadius: 12,
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                {notice}
              </div>
            )}

            {error && (
              <div
                role="alert"
                style={{
                  background: 'var(--accent-danger-soft)',
                  color: 'var(--accent-danger)',
                  padding: '10px 14px',
                  borderRadius: 12,
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                {error}
              </div>
            )}

            {isForgot && forgotStep === 'done' ? (
              <Link
                to="/login"
                style={{
                  marginTop: 6,
                  display: 'block',
                  textAlign: 'center',
                  borderRadius: 'var(--radius-pill)',
                  padding: '13px 22px',
                  background: 'var(--btn-ink)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.94rem',
                }}
              >
                Return to Sign In
              </Link>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                style={{
                  marginTop: 6,
                  border: 'none',
                  borderRadius: 'var(--radius-pill)',
                  padding: '13px 22px',
                  background: 'var(--btn-ink)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.94rem',
                  opacity: submitting ? 0.7 : 1,
                }}
              >
                {submitting
                  ? isForgot
                    ? 'Processing...'
                    : 'Authenticating...'
                  : isForgot
                  ? forgotStep === 'request'
                    ? 'Send Reset Link'
                    : 'Save New Password'
                  : isSignup
                  ? 'Create Account & Continue'
                  : 'Sign In to Dashboard'}
              </button>
            )}

            {isSignup && (
              <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: 'var(--ink-muted)', textAlign: 'center', lineHeight: 1.5 }}>
                By creating an account, you agree to our{' '}
                <Link to="/terms" style={{ color: 'var(--accent-terracotta)', fontWeight: 600 }}>
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link to="/privacy" style={{ color: 'var(--accent-terracotta)', fontWeight: 600 }}>
                  Privacy Policy
                </Link>
                .
              </p>
            )}
          </form>
        </div>
      </motion.div>
    </div>
  );
}
