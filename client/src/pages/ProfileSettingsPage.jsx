import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, CheckCircle2, Copy, Download, KeyRound, Shield, ShieldAlert, Trash2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { useTrips } from '../context/TripContext';
import { extractApiErrorMessage } from '../services/api';
import { isValidUpiId } from '../utils/settlements';

const AVATAR_SWATCHES = ['#FCEAD7', '#F9E3DE', '#CCE0DC', '#D9E2C4', '#CFD8E3'];

export function ProfileSettingsPage() {
  const navigate = useNavigate();
  const { user, updateProfile, verifyUpi, changePassword, exportAccountData, deleteAccount, showToast } = useTrips();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [upiId, setUpiId] = useState(user?.upiId || '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor || '#FCEAD7');
  const [defaultSplitMode, setDefaultSplitMode] = useState(user?.defaultSplitMode || 'equal');
  const [notifyOnExpense, setNotifyOnExpense] = useState(user?.notifyOnExpense ?? true);
  const [notifyOnSettlement, setNotifyOnSettlement] = useState(user?.notifyOnSettlement ?? true);
  const [notifyOnReminder, setNotifyOnReminder] = useState(user?.notifyOnReminder ?? true);
  const [notifyOnBudget, setNotifyOnBudget] = useState(user?.notifyOnBudget ?? true);
  const [allowInviteLinks, setAllowInviteLinks] = useState(user?.allowInviteLinks ?? true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const [exporting, setExporting] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setEmail(user.email || '');
    setUpiId(user.upiId || '');
    setAvatarColor(user.avatarColor || '#FCEAD7');
    setDefaultSplitMode(user.defaultSplitMode || 'equal');
    setNotifyOnExpense(user.notifyOnExpense ?? true);
    setNotifyOnSettlement(user.notifyOnSettlement ?? true);
    setNotifyOnReminder(user.notifyOnReminder ?? true);
    setNotifyOnBudget(user.notifyOnBudget ?? true);
    setAllowInviteLinks(user.allowInviteLinks ?? true);
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || name.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isValidUpiId(upiId)) {
      setError('Enter a valid UPI ID (e.g., name@okicici or handle@ybl).');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        email: email.trim(),
        upiId: upiId.trim(),
        avatarColor,
        defaultSplitMode,
        notifyOnExpense,
        notifyOnSettlement,
        notifyOnReminder,
        notifyOnBudget,
        allowInviteLinks,
      });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyUpi = async () => {
    setError('');
    if (!isValidUpiId(upiId)) {
      setError('Enter a valid UPI ID before verifying (e.g., name@okicici).');
      return;
    }
    setVerifying(true);
    try {
      await verifyUpi(upiId.trim());
    } catch (err) {
      setError(extractApiErrorMessage(err, 'UPI verification failed.'));
    } finally {
      setVerifying(false);
    }
  };

  const isUpiVerifiedAndSaved = Boolean(user?.upiVerified) && upiId.trim() === (user?.upiId || '');

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    setChangingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPasswordError(extractApiErrorMessage(err, 'Could not change password.'));
    } finally {
      setChangingPassword(false);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const data = await exportAccountData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'trip-split-account-export.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Downloaded JSON copy of your Trip Split data');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not export account data.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteError('');
    if (!deletePassword) {
      setDeleteError('Enter your password to confirm permanent deletion.');
      return;
    }
    setDeletingAccount(true);
    try {
      await deleteAccount(deletePassword);
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err, 'Could not delete account.'));
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <AppShell
      title={
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.65rem, 2.7vw, 2.2rem)' }}>
          Profile &amp; <strong>Settings</strong>
        </h1>
      }
      subtitle="Manage your UPI ID, verification status, and notification preferences."
      showStatePreview={false}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: 22,
          alignItems: 'start',
        }}
      >
        {/* Left Identity Preview Card */}
        <div
          style={{
            background: 'var(--bg-mint)',
            borderRadius: 'var(--radius-xl)',
            padding: 20,
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div
            style={{
              background: 'var(--surface-white)',
              borderRadius: 'var(--radius-lg)',
              padding: 24,
              textAlign: 'center',
              display: 'grid',
              gap: 12,
            }}
          >
            <div
              style={{
                width: 78,
                height: 78,
                borderRadius: 24,
                background: avatarColor,
                color: '#132033',
                margin: '0 auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-serif)',
                fontWeight: 700,
                fontSize: '1.7rem',
              }}
            >
              {name
                .trim()
                .split(' ')
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase() || user?.initials || 'TS'}
            </div>

            <div>
              <h2 className="editorial-heading" style={{ fontSize: '1.45rem', fontWeight: 700 }}>
                {name || user?.name || 'Traveler'}
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                {email}
              </p>
            </div>

            <div
              style={{
                background: 'var(--bg-canvas)',
                borderRadius: 14,
                padding: '10px 14px',
                fontSize: '0.85rem',
                fontWeight: 700,
                color: 'var(--accent-terracotta)',
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>UPI: {upiId}</span>
                {upiId && (
                  <button
                    type="button"
                    aria-label="Copy payment handle"
                    onClick={() => {
                      navigator.clipboard?.writeText(upiId.trim());
                      showToast(`Copied UPI ID: ${upiId.trim()}`);
                    }}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--surface-white)',
                      borderRadius: 9999,
                      padding: '3px 9px',
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      color: 'var(--ink-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Copy size={11} />
                    Copy
                  </button>
                )}
              </div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  fontSize: '0.75rem',
                  color: isUpiVerifiedAndSaved ? 'var(--accent-success)' : 'var(--ink-secondary)',
                }}
              >
                {isUpiVerifiedAndSaved ? (
                  <>
                    <CheckCircle2 size={14} />
                    Verified UPI Handle
                  </>
                ) : (
                  <>
                    <ShieldAlert size={14} />
                    Unverified — Confirm your UPI handle
                  </>
                )}
              </span>
            </div>

            {!isUpiVerifiedAndSaved && (
              <button
                type="button"
                onClick={handleVerifyUpi}
                disabled={verifying}
                style={{
                  border: 'none',
                  borderRadius: 'var(--radius-pill)',
                  background: 'var(--accent-terracotta)',
                  color: '#FFFFFF',
                  padding: '9px 16px',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  opacity: verifying ? 0.7 : 1,
                }}
              >
                {verifying ? 'Verifying...' : 'Verify UPI ID'}
              </button>
            )}

            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginBottom: 8 }}>
                Avatar Pastel Tint
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                {AVATAR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Select avatar color ${swatch}`}
                    onClick={() => setAvatarColor(swatch)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: swatch,
                      border:
                        avatarColor === swatch
                          ? '2.5px solid var(--ink-primary)'
                          : '2px solid #FFFFFF',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Editable Preferences Form */}
        <form
          onSubmit={handleSave}
          style={{
            background: 'var(--surface-white)',
            borderRadius: 'var(--radius-xl)',
            padding: 26,
            boxShadow: 'var(--shadow-soft)',
            display: 'grid',
            gap: 16,
          }}
        >
          <h2 className="editorial-heading" style={{ fontSize: '1.4rem', fontWeight: 700 }}>
            Account &amp; UPI Preferences
          </h2>

          <div>
            <label className="ts-label" htmlFor="profile-name">
              Display Name
            </label>
            <input
              id="profile-name"
              className="ts-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="ts-label" htmlFor="profile-email">
              Email Address
            </label>
            <input
              id="profile-email"
              type="email"
              className="ts-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="ts-label" htmlFor="profile-upi">
              UPI ID (Changing this requires re-verification)
            </label>
            <input
              id="profile-upi"
              className="ts-input"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
            />
          </div>

          <div>
            <label className="ts-label" htmlFor="profile-split">
              Default Split Mode
            </label>
            <select
              id="profile-split"
              className="ts-select"
              value={defaultSplitMode}
              onChange={(e) => setDefaultSplitMode(e.target.value)}
            >
              <option value="equal">Equal Split (INR Paise Remainder Safe)</option>
              <option value="custom">Custom Amounts</option>
            </select>
          </div>

          <div
            style={{
              background: 'var(--bg-canvas)',
              borderRadius: 'var(--radius-md)',
              padding: 14,
              display: 'grid',
              gap: 10,
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
              <span>Notify when a friend adds an expense</span>
              <input
                type="checkbox"
                checked={notifyOnExpense}
                onChange={(e) => setNotifyOnExpense(e.target.checked)}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
              <span>Notify when a settlement is marked paid</span>
              <input
                type="checkbox"
                checked={notifyOnSettlement}
                onChange={(e) => setNotifyOnSettlement(e.target.checked)}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
              <span>Notify for pending payment reminders</span>
              <input
                type="checkbox"
                checked={notifyOnReminder}
                onChange={(e) => setNotifyOnReminder(e.target.checked)}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
              <span>Notify when trip budget reaches 85% or exceeds limit</span>
              <input
                type="checkbox"
                checked={notifyOnBudget}
                onChange={(e) => setNotifyOnBudget(e.target.checked)}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Shield size={15} />
                Allow shareable invite links on trips you create
              </span>
              <input
                type="checkbox"
                checked={allowInviteLinks}
                onChange={(e) => setAllowInviteLinks(e.target.checked)}
              />
            </label>
          </div>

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

          <button
            type="submit"
            disabled={saving}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              border: 'none',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--btn-ink)',
              color: '#FFFFFF',
              padding: '13px 22px',
              fontWeight: 700,
              fontSize: '0.92rem',
              opacity: saving ? 0.7 : 1,
            }}
          >
            <Check size={17} />
            {saving ? 'Saving...' : 'Save Profile & UPI Settings'}
          </button>
        </form>
      </div>

      {/* Password, Data Export & Account Deletion Controls */}
      <div
        style={{
          marginTop: 22,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: 22,
          alignItems: 'start',
        }}
      >
        <form
          onSubmit={handleChangePassword}
          style={{
            background: 'var(--surface-white)',
            borderRadius: 'var(--radius-xl)',
            padding: 24,
            boxShadow: 'var(--shadow-soft)',
            display: 'grid',
            gap: 14,
          }}
        >
          <h2 className="editorial-heading" style={{ fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={18} />
            Change Password
          </h2>
          <div>
            <label className="ts-label" htmlFor="sec-current-pw">
              Current Password
            </label>
            <input
              id="sec-current-pw"
              type="password"
              className="ts-input"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="ts-label" htmlFor="sec-new-pw">
              New Password (minimum 6 characters)
            </label>
            <input
              id="sec-new-pw"
              type="password"
              className="ts-input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          {passwordError && (
            <div role="alert" style={{ background: 'var(--accent-danger-soft)', color: 'var(--accent-danger)', padding: '9px 12px', borderRadius: 10, fontSize: '0.82rem', fontWeight: 600 }}>
              {passwordError}
            </div>
          )}
          <button
            type="submit"
            disabled={changingPassword}
            style={{
              border: 'none',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--btn-ink)',
              color: '#FFFFFF',
              padding: '11px 18px',
              fontWeight: 700,
              fontSize: '0.88rem',
            }}
          >
            {changingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <div
          style={{
            background: 'var(--surface-white)',
            borderRadius: 'var(--radius-xl)',
            padding: 24,
            boxShadow: 'var(--shadow-soft)',
            display: 'grid',
            gap: 14,
          }}
        >
          <h2 className="editorial-heading" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
            Data Export &amp; Account Controls
          </h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
            Download a JSON archive of your trips, expenses, and settlement records, or permanently delete your account.
          </p>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportData}
            style={{
              border: '1px solid var(--border-medium)',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-canvas)',
              padding: '10px 16px',
              fontWeight: 700,
              fontSize: '0.86rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
            }}
          >
            <Download size={15} />
            {exporting ? 'Preparing Export...' : 'Download My Data (JSON)'}
          </button>

          {!confirmingDelete ? (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              style={{
                border: '1px solid rgba(251, 113, 133, 0.35)',
                borderRadius: 'var(--radius-pill)',
                background: 'var(--accent-danger-soft)',
                color: 'var(--accent-danger)',
                padding: '10px 16px',
                fontWeight: 700,
                fontSize: '0.86rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
              }}
            >
              <Trash2 size={15} />
              Delete My Account
            </button>
          ) : (
            <form onSubmit={handleDeleteAccount} style={{ display: 'grid', gap: 10, padding: 12, borderRadius: 12, background: 'var(--accent-danger-soft)' }}>
              <label className="ts-label" htmlFor="delete-account-pw" style={{ color: 'var(--accent-danger)', marginBottom: 0 }}>
                Confirm password to permanently delete account
              </label>
              <input
                id="delete-account-pw"
                type="password"
                className="ts-input"
                placeholder="Enter your password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
              {deleteError && (
                <div role="alert" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-danger)' }}>
                  {deleteError}
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="submit"
                  disabled={deletingAccount}
                  style={{
                    border: 'none',
                    borderRadius: 9999,
                    background: 'var(--accent-danger)',
                    color: '#FFFFFF',
                    padding: '8px 14px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                  }}
                >
                  {deletingAccount ? 'Deleting...' : 'Confirm Permanent Deletion'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    setDeletePassword('');
                    setDeleteError('');
                  }}
                  style={{
                    border: '1px solid var(--border-medium)',
                    borderRadius: 9999,
                    background: 'var(--surface-white)',
                    padding: '8px 14px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AppShell>
  );
}
