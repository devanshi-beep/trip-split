import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  FileText,
  LogOut,
  MapPin,
  Plus,
  QrCode,
  RefreshCw,
  Share2,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { RouteConnector } from '../components/illustrations/TravelIllustrations';
import { SettlementHistoryPanel } from '../components/settlements/SettlementHistoryPanel';
import { UpiQrModal } from '../components/settlements/UpiQrModal';
import { SmartImage } from '../components/ui/SmartImage';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { ExpenseTimelineRow } from '../components/expenses/ExpenseTimelineRow';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { resolveTripCoverImage } from '../data/destinations';
import { useTrips } from '../context/TripContext';
import { extractApiErrorMessage } from '../services/api';
import {
  SUPPORTED_CURRENCIES,
  formatPaise,
  paiseToRupeesString,
  rupeesToPaise,
} from '../utils/currency';
import {
  detectUpiDeviceEnvironment,
  launchMobileUpiDeepLink,
} from '../utils/device';
import { validateUpiPaymentPayload } from '../utils/settlements';

const THEME_BG = {
  mint: 'var(--bg-mint)',
  sage: 'var(--bg-sage)',
  slate: 'var(--bg-slate)',
  blush: 'var(--bg-blush)',
};

export function TripDetailsPage() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const {
    user,
    trips,
    settlementHistory,
    reminderStatus,
    computedByTrip,
    viewState,
    setViewState,
    simulateRefresh,
    openAddExpense,
    openEditExpense,
    deleteExpense,
    canModifyExpense,
    markSettlementCompleted,
    initiateSettlementWorkflow,
    sendPaymentReminder,
    updateTrip,
    deleteTrip,
    addTripMember,
    removeTripMember,
    rotateTripInvite,
    showToast,
  } = useTrips();

  const [activeTab, setActiveTab] = useState('expenses');
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editDates, setEditDates] = useState('');
  const [editBudget, setEditBudget] = useState('');
  const [editCurrency, setEditCurrency] = useState('INR');
  const [editStatus, setEditStatus] = useState('active');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberError, setMemberError] = useState('');
  const [qrTransfer, setQrTransfer] = useState(null);
  const isMobileUpi = detectUpiDeviceEnvironment() === 'mobile';

  const trip = trips.find((t) => t.id === tripId);
  const computed = trip ? computedByTrip[trip.id] : null;
  const isOwner = trip?.currentUserRole === 'organizer';

  if (!trip && viewState === 'ready') {
    return (
      <AppShell title="Trip Not Found">
        <EmptyState
          title="We could not find that trip"
          description="It may have been deleted or you no longer have access."
          actionLabel="Back to My Trips"
          onAction={() => navigate('/trips')}
        />
      </AppShell>
    );
  }

  const copyInviteLink = () => {
    if (!trip) return;
    if (trip.inviteEnabled === false) {
      showToast('Invite links are currently disabled by the trip owner', 'info');
      return;
    }
    const tokenOrCode = trip.inviteToken || trip.inviteCode;
    const url = `${window.location.origin}/invite/${tokenOrCode}`;
    navigator.clipboard?.writeText(url);
    showToast('Shareable invite link copied!');
  };

  const openEditDrawer = () => {
    if (!trip) return;
    setEditTitle(trip.title);
    setEditLocation(trip.location || '');
    setEditDates(trip.dateRange || '');
    setEditBudget(trip.budgetPaise > 0 ? paiseToRupeesString(trip.budgetPaise) : '');
    setEditCurrency(trip.currency || 'INR');
    setEditStatus(trip.status || 'active');
    setEditing(true);
  };

  const [confirmingDeleteTrip, setConfirmingDeleteTrip] = useState(false);
  const [deletingTrip, setDeletingTrip] = useState(false);
  const [confirmRemoveMemberId, setConfirmRemoveMemberId] = useState(null);
  const [managingInvite, setManagingInvite] = useState(false);
  const [settlingTransferId, setSettlingTransferId] = useState(null);
  const [startingTransferId, setStartingTransferId] = useState(null);
  const [remindingTransferId, setRemindingTransferId] = useState(null);

  const tripHistory = (settlementHistory || []).filter((s) => s.tripId === trip?.id);

  const handleSaveTripEdit = async (e) => {
    e.preventDefault();
    if (!trip) return;
    if (!editTitle.trim() || editTitle.trim().length < 2) {
      showToast('Trip title must be at least 2 characters', 'error');
      return;
    }
    try {
      await updateTrip(trip.id, {
        title: editTitle.trim(),
        location: editLocation.trim(),
        dateRange: editDates.trim(),
        budgetPaise: editBudget.trim() ? rupeesToPaise(editBudget) : 0,
        currency: editCurrency,
        status: editStatus,
      });
      setEditing(false);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not update trip'), 'error');
    }
  };

  const handleDeleteTrip = async () => {
    if (!trip || deletingTrip) return;
    if (!confirmingDeleteTrip) {
      setConfirmingDeleteTrip(true);
      return;
    }
    setDeletingTrip(true);
    try {
      await deleteTrip(trip.id);
      navigate('/trips');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not delete trip'), 'error');
      setConfirmingDeleteTrip(false);
    } finally {
      setDeletingTrip(false);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setMemberError('');
    if (!memberEmail.trim()) return;
    try {
      await addTripMember(trip.id, { email: memberEmail.trim().toLowerCase() });
      setMemberEmail('');
    } catch (err) {
      setMemberError(extractApiErrorMessage(err, 'Could not add member'));
    }
  };

  const handleRemoveMember = async (memberUserId) => {
    if (confirmRemoveMemberId !== memberUserId) {
      setConfirmRemoveMemberId(memberUserId);
      return;
    }
    try {
      const res = await removeTripMember(trip.id, memberUserId);
      setConfirmRemoveMemberId(null);
      if (res?.leftTrip) {
        navigate('/trips');
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not remove member'), 'error');
      setConfirmRemoveMemberId(null);
    }
  };

  const handleInviteAction = async (options) => {
    if (!trip || managingInvite) return;
    setManagingInvite(true);
    try {
      await rotateTripInvite(trip.id, options);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not update invitation settings'), 'error');
    } finally {
      setManagingInvite(false);
    }
  };

  const handleQuickMarkCompleted = async (transfer) => {
    if (settlingTransferId) return;
    setSettlingTransferId(transfer.id);
    try {
      await markSettlementCompleted(transfer);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not confirm settlement'), 'error');
    } finally {
      setSettlingTransferId(null);
    }
  };

  const handleStartWorkflow = async (transfer) => {
    if (startingTransferId) return;
    setStartingTransferId(transfer.id);
    try {
      await initiateSettlementWorkflow(transfer);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not start pending settlement'), 'error');
    } finally {
      setStartingTransferId(null);
    }
  };

  const handleSendReminder = async (transfer) => {
    if (remindingTransferId) return;
    setRemindingTransferId(transfer.id);
    try {
      await sendPaymentReminder(transfer);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not send reminder'), 'error');
    } finally {
      setRemindingTransferId(null);
    }
  };

  return (
    <AppShell
      title={trip ? trip.title : 'Trip Details'}
      subtitle={
        trip
          ? `${trip.subtitle}${trip.location ? ` · ${trip.location}` : ''} · ${trip.currency || 'INR'}`
          : ''
      }
      headerActions={
        trip && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {isOwner && (
              <>
                <button
                  type="button"
                  className="squircle-btn"
                  aria-label="Edit trip"
                  onClick={openEditDrawer}
                >
                  <Edit3 size={16} />
                </button>
                <button
                  type="button"
                  className={confirmingDeleteTrip ? '' : 'squircle-btn'}
                  aria-label="Delete trip"
                  disabled={deletingTrip}
                  onClick={handleDeleteTrip}
                  style={
                    confirmingDeleteTrip
                      ? {
                          border: 'none',
                          borderRadius: 9999,
                          background: 'var(--accent-danger)',
                          color: '#FFFFFF',
                          padding: '8px 14px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                        }
                      : { color: 'var(--accent-danger)' }
                  }
                >
                  {confirmingDeleteTrip ? (deletingTrip ? 'Deleting...' : 'Confirm Delete') : <Trash2 size={16} />}
                </button>
                {confirmingDeleteTrip && (
                  <button
                    type="button"
                    onClick={() => setConfirmingDeleteTrip(false)}
                    style={{
                      border: '1px solid var(--border-medium)',
                      background: 'var(--surface-white)',
                      borderRadius: 9999,
                      padding: '8px 12px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                    }}
                  >
                    Cancel
                  </button>
                )}
              </>
            )}
            <Link
              to={`/trips/${trip.id}/summary`}
              className="squircle-btn"
              aria-label="Shareable trip summary"
              title="Shareable Summary"
            >
              <FileText size={16} />
            </Link>
            <button
              type="button"
              onClick={() => openAddExpense(trip.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                border: 'none',
                borderRadius: 'var(--radius-pill)',
                background: 'var(--accent-terracotta)',
                color: '#FFFFFF',
                padding: '10px 18px',
                fontWeight: 700,
                fontSize: '0.86rem',
              }}
            >
              <Plus size={16} />
              Add Expense
            </button>
          </div>
        )
      }
    >
      {viewState === 'loading' && <LoadingState rows={4} />}
      {viewState === 'error' && <ErrorState onRetry={simulateRefresh} />}
      {viewState === 'empty' && (
        <EmptyState
          title="No expenses yet"
          description="Add your first hotel, meal, or ride expense to start splitting with friends."
          actionLabel="Show Trip Details"
          onAction={() => setViewState('ready')}
        />
      )}

      {viewState === 'ready' && trip && computed && (
        <div style={{ display: 'grid', gap: 22 }}>
          {/* Owner-only inline Edit Trip form */}
          {editing && isOwner && (
            <form
              onSubmit={handleSaveTripEdit}
              style={{
                background: 'var(--surface-white)',
                borderRadius: 'var(--radius-xl)',
                padding: 20,
                boxShadow: 'var(--shadow-card)',
                display: 'grid',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="editorial-heading" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                  Edit Trip Details
                </h3>
                <button
                  type="button"
                  className="squircle-btn"
                  onClick={() => setEditing(false)}
                  aria-label="Close edit form"
                >
                  <X size={16} />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 12 }}>
                <div>
                  <label className="ts-label" htmlFor="edit-trip-title">Title</label>
                  <input
                    id="edit-trip-title"
                    className="ts-input"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="ts-label" htmlFor="edit-trip-location">Destination Label (optional)</label>
                  <input
                    id="edit-trip-location"
                    className="ts-input"
                    placeholder="Optional label"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                  />
                </div>
                <div>
                  <label className="ts-label" htmlFor="edit-trip-budget">Group Budget (₹ INR)</label>
                  <input
                    id="edit-trip-budget"
                    type="number"
                    min="0"
                    step="0.01"
                    className="ts-input"
                    placeholder="e.g. 25000"
                    value={editBudget}
                    onChange={(e) => setEditBudget(e.target.value)}
                  />
                </div>
                <div>
                  <label className="ts-label" htmlFor="edit-trip-currency">Currency</label>
                  <select
                    id="edit-trip-currency"
                    className="ts-select"
                    value={editCurrency}
                    onChange={(e) => setEditCurrency(e.target.value)}
                  >
                    {Object.keys(SUPPORTED_CURRENCIES).map((code) => (
                      <option key={code} value={code}>
                        {code} ({SUPPORTED_CURRENCIES[code].symbol.trim()})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="ts-label" htmlFor="edit-trip-dates">Dates</label>
                  <input
                    id="edit-trip-dates"
                    className="ts-input"
                    value={editDates}
                    onChange={(e) => setEditDates(e.target.value)}
                  />
                </div>
                <div>
                  <label className="ts-label" htmlFor="edit-trip-status">Status</label>
                  <select
                    id="edit-trip-status"
                    className="ts-select"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                  >
                    <option value="active">Active</option>
                    <option value="settling">Settling Up</option>
                    <option value="settled">Settled</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  style={{
                    border: 'none',
                    borderRadius: 'var(--radius-pill)',
                    background: 'var(--btn-ink)',
                    color: '#FFFFFF',
                    padding: '10px 20px',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                  }}
                >
                  Save Changes
                </button>
              </div>
            </form>
          )}

          <div
            style={{
              background: 'var(--surface-white)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-xl)',
              padding: 16,
              boxShadow: 'var(--shadow-card)',
              display: 'grid',
              gap: 16,
            }}
          >
            {/* Large Panoramic Destination Cover */}
            <div
              className="photo-zoom-container"
              style={{
                position: 'relative',
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                minHeight: 240,
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div style={{ position: 'absolute', inset: 0 }}>
                <SmartImage
                  src={resolveTripCoverImage(trip)}
                  alt={`${trip.title} destination panorama`}
                  fallbackVariant={trip.illustration}
                  height={260}
                  priority
                  style={{ height: '100%' }}
                />
              </div>
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(180deg, rgba(11, 21, 38, 0.58) 0%, rgba(15, 29, 52, 0.22) 44%, rgba(11, 21, 38, 0.90) 100%)',
                }}
              />

              {/* Top Overlay Bar */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  padding: '14px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  maxWidth: '100%',
                }}
              >
                <Link
                  to="/trips"
                  className="squircle-btn glass-panel"
                  aria-label="Back to My Trips"
                  style={{ flexShrink: 0 }}
                >
                  <ArrowLeft size={18} />
                </Link>
                <span
                  className="glass-dark"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    padding: '6px 12px',
                    borderRadius: 9999,
                    minWidth: 0,
                    maxWidth: 'calc(100% - 104px)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <MapPin size={14} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {trip.location ? `${trip.location} · ` : ''}
                    {isOwner ? 'Owner' : 'Member'}
                  </span>
                </span>
                <button
                  type="button"
                  className="squircle-btn glass-panel"
                  onClick={copyInviteLink}
                  aria-label="Share trip invite link"
                  style={{ flexShrink: 0 }}
                >
                  <Share2 size={17} />
                </button>
              </div>

              {/* Bottom Hero Title, Avatars & Total Spent */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  padding: '32px 20px 20px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'flex-end',
                  justifyContent: 'space-between',
                  gap: 16,
                  color: '#FFFFFF',
                }}
              >
                <div style={{ display: 'grid', gap: 10 }}>
                  <h2
                    className="editorial-heading"
                    style={{ fontSize: 'clamp(1.65rem, 3vw, 2.25rem)', fontWeight: 700, color: '#FFFFFF' }}
                  >
                    {trip.title}
                  </h2>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                    <span
                      className="glass-dark"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 12px',
                        borderRadius: 9999,
                        fontSize: '0.8rem',
                        fontWeight: 600,
                      }}
                    >
                      <Calendar size={14} />
                      {trip.dateRange}
                    </span>

                    <span
                      className="glass-panel"
                      style={{
                        padding: '5px 11px',
                        borderRadius: 9999,
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {trip.currency || 'INR'}
                    </span>

                    <div style={{ display: 'inline-flex', alignItems: 'center' }}>
                      {trip.members.slice(0, 5).map((m, idx) => (
                        <span
                          key={m.id}
                          title={m.name}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: '50%',
                            background: m.color || '#FCEAD7',
                            color: 'var(--ink-primary)',
                            border: '2px solid #FFFFFF',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            marginLeft: idx === 0 ? 0 : -8,
                          }}
                        >
                          {m.initials}
                        </span>
                      ))}
                      {trip.members.length > 5 && (
                        <span
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: '50%',
                            background: 'var(--btn-ink)',
                            color: '#FFFFFF',
                            border: '2px solid #FFFFFF',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            marginLeft: -8,
                          }}
                        >
                          +{trip.members.length - 5}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className="glass-dark"
                  style={{
                    borderRadius: 'var(--radius-lg)',
                    padding: '12px 18px',
                    textAlign: 'right',
                  }}
                >
                  <div style={{ fontSize: '0.73rem', color: 'rgba(255,255,255,0.78)', fontWeight: 600 }}>
                    Total Spent
                  </div>
                  <div
                    className="tabular-nums"
                    style={{
                      fontFamily: 'var(--font-serif)',
                      fontWeight: 700,
                      fontSize: '1.85rem',
                      color: '#FFFFFF',
                    }}
                  >
                    <AnimatedCounter value={computed.totalSpentPaise} formatter={formatPaise} />
                  </div>
                </div>
              </div>
            </div>

            {/* Summary Details Strip */}
            <div
              style={{
                padding: '4px 4px',
                display: 'grid',
                gap: 14,
              }}
            >
              {/* 4-column Metadata Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
                  <Users size={15} color="var(--accent-terracotta)" />
                  <span>
                    <strong>{trip.members.length}</strong> {trip.members.length === 1 ? 'friend' : 'friends'}
                  </span>
                </div>
                <div style={{ fontSize: '0.85rem' }}>
                  <strong>{computed.tripExpenses.length}</strong> {computed.tripExpenses.length === 1 ? 'expense' : 'expenses'}
                </div>
                <div style={{ fontSize: '0.85rem' }}>
                  Average per person:{' '}
                  <strong className="tabular-nums">
                    {formatPaise(
                      Math.round(computed.totalSpentPaise / Math.max(trip.members.length, 1))
                    )}
                  </strong>
                </div>
                <div style={{ fontSize: '0.85rem' }}>
                  Payments left: <strong>{computed.pendingTransfers.length}</strong>
                </div>
              </div>

              {/* Group Budget & Category Breakdown Strip */}
              <div
                style={{
                  background: 'var(--bg-canvas)',
                  borderRadius: 16,
                  padding: '14px 16px',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 700 }}>
                    <Wallet size={16} color="var(--accent-terracotta)" />
                    <span>Group Budget</span>
                    {computed.budgetPaise > 0 ? (
                      <span className="tabular-nums" style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>
                        · {formatPaise(computed.budgetPaise)}
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--ink-muted)' }}>
                        (Optional — not configured yet)
                      </span>
                    )}
                  </div>

                  {computed.budgetPaise > 0 && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 11px',
                        borderRadius: 9999,
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        background:
                          computed.budgetStatus === 'exceeded'
                            ? 'var(--accent-danger-soft)'
                            : computed.budgetStatus === 'warning'
                            ? 'rgba(244, 193, 109, 0.18)'
                            : 'rgba(79, 209, 165, 0.18)',
                        color:
                          computed.budgetStatus === 'exceeded'
                            ? 'var(--accent-danger)'
                            : computed.budgetStatus === 'warning'
                            ? '#F4C16D'
                            : '#4FD1A5',
                      }}
                    >
                      {(computed.budgetStatus === 'exceeded' || computed.budgetStatus === 'warning') && (
                        <AlertTriangle size={13} />
                      )}
                      {computed.budgetStatus === 'exceeded'
                        ? `Over budget by ${formatPaise(Math.abs(computed.remainingBudgetPaise))} (${computed.budgetUsedPercent}% used)`
                        : computed.budgetStatus === 'warning'
                        ? `Approaching limit: ${formatPaise(computed.remainingBudgetPaise)} left (${computed.budgetUsedPercent}%)`
                        : `${formatPaise(computed.remainingBudgetPaise)} remaining (${computed.budgetUsedPercent}% used)`}
                    </span>
                  )}
                </div>

                {computed.budgetPaise > 0 && (
                  <div style={{ height: 8, borderRadius: 9999, background: 'rgba(20,41,38,0.08)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.min(computed.budgetUsedPercent, 100)}%`,
                        height: '100%',
                        borderRadius: 9999,
                        background:
                          computed.budgetStatus === 'exceeded'
                            ? 'var(--accent-danger)'
                            : computed.budgetStatus === 'warning'
                            ? '#D99B26'
                            : 'var(--accent-success)',
                      }}
                    />
                  </div>
                )}

                {computed.categoryTotals && computed.categoryTotals.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 2 }}>
                    {computed.categoryTotals.map((cat) => (
                      <span
                        key={cat.category}
                        className="tabular-nums"
                        style={{
                          background: 'var(--surface-white)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 9999,
                          padding: '4px 10px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                        }}
                      >
                        {cat.category}: <strong>{formatPaise(cat.amountPaise)}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Share Invite Link Strip */}
              <div
                style={{
                  background: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 14,
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'grid', gap: 2 }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                    Invite Link:{' '}
                    <strong>{trip.inviteEnabled === false ? 'Turned off' : 'Active'}</strong>
                  </span>
                  <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                    Anyone signed in with this link can join the trip and see shared expenses.
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={copyInviteLink}
                    style={{
                      border: 'none',
                      background: 'var(--btn-ink)',
                      color: '#FFFFFF',
                      borderRadius: 9999,
                      padding: '6px 12px',
                      fontSize: '0.77rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <Copy size={12} />
                    Copy Invite Link
                  </button>
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        disabled={managingInvite}
                        onClick={() => handleInviteAction({ regenerate: true })}
                        style={{
                          border: '1px solid var(--border-medium)',
                          background: 'var(--surface-white)',
                          borderRadius: 9999,
                          padding: '6px 11px',
                          fontSize: '0.77rem',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <RefreshCw size={12} />
                        {managingInvite ? 'Updating...' : 'New Invite Link'}
                      </button>
                      <button
                        type="button"
                        disabled={managingInvite}
                        onClick={() => handleInviteAction({ inviteEnabled: trip.inviteEnabled === false })}
                        style={{
                          border: '1px solid var(--border-medium)',
                          background: 'var(--surface-white)',
                          borderRadius: 9999,
                          padding: '6px 11px',
                          fontSize: '0.77rem',
                          fontWeight: 600,
                        }}
                      >
                        {trip.inviteEnabled === false ? 'Turn On Link' : 'Turn Off Link'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section Tabs */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              { id: 'expenses', label: `Timeline Expenses (${computed.tripExpenses.length})` },
              { id: 'balances', label: `Member Balances (${trip.members.length})` },
              { id: 'settlements', label: `Minimum Settlement Plan (${computed.pendingTransfers.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`pill-chip ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {activeTab === 'expenses' && (
            <div style={{ display: 'grid', gap: 12 }}>
              {computed.tripExpenses.length === 0 ? (
                <EmptyState
                  title="No expenses yet"
                  description="Add your first expense to get started."
                  actionLabel="Add First Expense"
                  onAction={() => openAddExpense(trip.id)}
                />
              ) : (
                computed.tripExpenses.map((exp) => (
                  <ExpenseTimelineRow
                    key={exp.id}
                    expense={exp}
                    members={trip.members}
                    canModify={canModifyExpense(exp)}
                    onEdit={openEditExpense}
                    onDelete={async (id) => {
                      try {
                        await deleteExpense(id);
                      } catch (err) {
                        showToast(extractApiErrorMessage(err, 'Could not delete expense'), 'error');
                      }
                    }}
                  />
                ))
              )}
            </div>
          )}

          {activeTab === 'balances' && (
            <div
              style={{
                background: 'var(--surface-white)',
                borderRadius: 'var(--radius-xl)',
                padding: 22,
                boxShadow: 'var(--shadow-soft)',
                display: 'grid',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h3 className="editorial-heading" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Who Paid &amp; Who Owes
                  </h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4, fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    <span>
                      Should receive:{' '}
                      <strong style={{ color: 'var(--accent-success)' }}>
                        {computed.balances.filter((b) => b.netPaise > 0).length}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Owes money:{' '}
                      <strong style={{ color: 'var(--accent-danger)' }}>
                        {computed.balances.filter((b) => b.netPaise < 0).length}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Settled:{' '}
                      <strong>{computed.balances.filter((b) => b.netPaise === 0).length}</strong>
                    </span>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '0.8rem',
                    color: 'var(--accent-success)',
                    fontWeight: 700,
                    background: 'var(--accent-success-soft)',
                    padding: '5px 12px',
                    borderRadius: 9999,
                  }}
                >
                  Sum check: {formatPaise(computed.balances.reduce((s, b) => s + b.netPaise, 0))}
                </span>
              </div>

              {trip.members.length <= 1 && (
                <div
                  style={{
                    background: 'var(--bg-canvas)',
                    border: '1px dashed var(--border-medium)',
                    borderRadius: 12,
                    padding: '10px 14px',
                    fontSize: '0.82rem',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  No friends added yet. Invite someone to join your trip using their email below or share the invite link.
                </div>
              )}

              {isOwner && (
                <form
                  onSubmit={handleAddMember}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--bg-canvas)',
                  }}
                >
                  <input
                    type="email"
                    aria-label="Add member by email"
                    className="ts-input"
                    style={{ flex: '1 1 220px' }}
                    placeholder="Add a friend by their Trip Split email..."
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                  />
                  <button
                    type="submit"
                    style={{
                      border: 'none',
                      borderRadius: 9999,
                      background: 'var(--btn-ink)',
                      color: '#FFFFFF',
                      padding: '10px 18px',
                      fontWeight: 600,
                      fontSize: '0.84rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <UserPlus size={15} />
                    Add Friend
                  </button>
                </form>
              )}

              {memberError && (
                <div
                  role="alert"
                  style={{
                    background: 'var(--accent-danger-soft)',
                    color: 'var(--accent-danger)',
                    padding: '9px 12px',
                    borderRadius: 12,
                    fontSize: '0.83rem',
                    fontWeight: 600,
                  }}
                >
                  {memberError}
                </div>
              )}

              {computed.balances.map((m) => {
                const isSelf = String(m.id) === String(user?.id);
                const canRemove =
                  m.role !== 'organizer' && (isOwner || isSelf);
                const maxContrib = Math.max(
                  1,
                  ...computed.balances.map((b) => Math.max(b.paidPaise || 0, b.sharePaise || 0))
                );
                const paidPct = Math.round(((m.paidPaise || 0) / maxContrib) * 100);
                const sharePct = Math.round(((m.sharePaise || 0) / maxContrib) * 100);

                return (
                  <div
                    key={m.id}
                    style={{
                      display: 'grid',
                      gap: 10,
                      padding: '13px 15px',
                      borderRadius: 14,
                      background: 'var(--bg-canvas)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 12,
                            background: m.color,
                            color: '#132033',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '0.85rem',
                          }}
                        >
                          {m.initials}
                        </span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                            {m.name}{' '}
                            {m.role === 'organizer' && (
                              <span
                                style={{
                                  fontSize: '0.7rem',
                                  background: 'var(--bg-mint)',
                                  padding: '2px 8px',
                                  borderRadius: 9999,
                                  marginLeft: 4,
                                }}
                              >
                                Owner
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            {m.upiId} · Paid{' '}
                            <strong className="tabular-nums">{formatPaise(m.paidPaise || 0)}</strong> · Share{' '}
                            <strong className="tabular-nums">{formatPaise(m.sharePaise || 0)}</strong>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          className="tabular-nums"
                          style={{
                            fontWeight: 700,
                            fontSize: '1rem',
                            color:
                              m.netPaise > 0
                                ? 'var(--accent-success)'
                                : m.netPaise < 0
                                ? 'var(--accent-danger)'
                                : 'var(--ink-muted)',
                          }}
                        >
                          {m.netPaise > 0
                            ? `Gets ${formatPaise(m.netPaise)}`
                            : m.netPaise < 0
                            ? `Owes ${formatPaise(-m.netPaise)}`
                            : 'Settled'}
                        </span>

                        {canRemove && (
                          <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(m.id)}
                              aria-label={isSelf ? 'Leave trip' : `Remove ${m.name}`}
                              style={{
                                border: '1px solid var(--border-subtle)',
                                background:
                                  confirmRemoveMemberId === m.id
                                    ? 'var(--accent-danger)'
                                    : 'var(--surface-white)',
                                borderRadius: 9999,
                                padding: '5px 10px',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                color:
                                  confirmRemoveMemberId === m.id
                                    ? '#FFFFFF'
                                    : 'var(--accent-danger)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <LogOut size={12} />
                              {confirmRemoveMemberId === m.id
                                ? isSelf
                                  ? 'Confirm Leave'
                                  : 'Confirm Remove'
                                : isSelf
                                ? 'Leave'
                                : 'Remove'}
                            </button>
                            {confirmRemoveMemberId === m.id && (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveMemberId(null)}
                                style={{
                                  border: '1px solid var(--border-subtle)',
                                  background: 'var(--surface-white)',
                                  borderRadius: 9999,
                                  padding: '5px 9px',
                                  fontSize: '0.72rem',
                                  fontWeight: 600,
                                }}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Paid vs Fair Share Visual Comparison */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div style={{ display: 'grid', gap: 3 }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                          Contribution
                        </span>
                        <div style={{ height: 5, borderRadius: 9999, background: 'rgba(20,41,38,0.08)', overflow: 'hidden' }}>
                          <div style={{ width: `${paidPct}%`, height: '100%', background: 'var(--accent-success)' }} />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gap: 3 }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                          Fair Share
                        </span>
                        <div style={{ height: 5, borderRadius: 9999, background: 'rgba(20,41,38,0.08)', overflow: 'hidden' }}>
                          <div style={{ width: `${sharePct}%`, height: '100%', background: 'var(--accent-terracotta)' }} />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'settlements' && (
            <div style={{ display: 'grid', gap: 14 }}>
              <div
                style={{
                  background: 'var(--surface-white)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '12px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  fontSize: '0.82rem',
                }}
              >
                <span>
                  <strong>How to Settle Up:</strong> Everyone can square up in{' '}
                  <strong>{computed.pendingTransfers.length}</strong>{' '}
                  {computed.pendingTransfers.length === 1 ? 'payment' : 'payments'}.
                </span>
                <Link to="/settlements" style={{ fontWeight: 700, color: 'var(--accent-terracotta)' }}>
                  Open Settle Up Page →
                </Link>
              </div>

              {computed.pendingTransfers.length === 0 ? (
                <div
                  style={{
                    background: 'var(--accent-success-soft)',
                    borderRadius: 'var(--radius-xl)',
                    padding: 26,
                    textAlign: 'center',
                    color: 'var(--accent-success)',
                    fontWeight: 700,
                  }}
                >
                  Everyone in this trip is settled up!
                </div>
              ) : (
                computed.pendingTransfers.map((t) => {
                  const remindKey = `${trip.id}:${t.fromMember.id}:${t.toMember.id}`;
                  const remInfo = reminderStatus?.[remindKey];
                  const isCurrentUserPayer = Boolean(
                    user?.id && String(user.id) === String(t.fromMember.id)
                  );
                  const isCurrentUserRecipient = Boolean(
                    user?.id && String(user.id) === String(t.toMember.id)
                  );
                  const canRemind = (isCurrentUserRecipient || isOwner) && !isCurrentUserPayer;
                  const canInitiate = isCurrentUserPayer;
                  const transferWithTrip = { ...t, tripTitle: trip.title };
                  const upiValidation = validateUpiPaymentPayload({
                    payeeUpiId: t.upiId || t.toMember?.upiId,
                    payeeName: t.toMember?.name,
                    amountPaise: t.amountPaise,
                    expectedAmountPaise: t.amountPaise,
                    note: `TRIP_SETTLEMENT - ${trip.title}`,
                    upiVerified: t.upiVerified,
                  });

                  return (
                    <div
                      key={t.id}
                      className="ts-3d-card"
                      style={{
                        background: 'var(--surface-white)',
                        borderRadius: 'var(--radius-lg)',
                        border: '1px solid var(--border-subtle)',
                        padding: 18,
                        display: 'grid',
                        gap: 12,
                      }}
                    >
                      <RouteConnector
                        fromLabel={t.fromMember.name}
                        toLabel={`${t.toMember.name} · ${formatPaise(t.amountPaise)}`}
                      />
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div style={{ display: 'grid', gap: 3 }}>
                          <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                            Recipient UPI: <strong>{t.upiId || 'Not set'}</strong>
                          </span>
                          {isCurrentUserRecipient && (
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-success)' }}>
                              Waiting for payment from {t.fromMember.name} ({formatPaise(t.amountPaise)}).
                            </span>
                          )}
                          {remInfo?.lastRemindedAt && (
                            <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                              Last reminded:{' '}
                              {new Date(remInfo.lastRemindedAt).toLocaleString('en-IN', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {isCurrentUserPayer && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!upiValidation.valid) {
                                    showToast(upiValidation.reason, 'error');
                                    return;
                                  }
                                  if (isMobileUpi) {
                                    launchMobileUpiDeepLink(upiValidation.upiUri, {
                                      onFallbackHint: () =>
                                        showToast(
                                          'No UPI app responded. Use Copy UPI and pay manually.',
                                          'error'
                                        ),
                                    });
                                  } else {
                                    setQrTransfer(transferWithTrip);
                                  }
                                }}
                                style={{
                                  border: 'none',
                                  background: 'var(--accent-terracotta)',
                                  color: '#FFFFFF',
                                  borderRadius: 9999,
                                  padding: '8px 14px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                }}
                              >
                                {isMobileUpi ? <Smartphone size={13} /> : <QrCode size={13} />}
                                Pay via UPI
                              </button>
                              {t.upiId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(t.upiId);
                                    showToast(`Copied UPI ID: ${t.upiId}`);
                                  }}
                                  style={{
                                    border: '1px solid var(--border-subtle)',
                                    background: 'var(--bg-canvas)',
                                    borderRadius: 9999,
                                    padding: '8px 13px',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                  }}
                                >
                                  <Copy size={12} />
                                  Copy UPI
                                </button>
                              )}
                            </>
                          )}
                          {canRemind && (
                            <button
                              type="button"
                              disabled={remindingTransferId === t.id}
                              onClick={() => handleSendReminder(t)}
                              style={{
                                border: '1px solid rgba(244, 193, 109, 0.35)',
                                background: 'rgba(244, 193, 109, 0.14)',
                                color: '#F4C16D',
                                borderRadius: 9999,
                                padding: '8px 13px',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              <BellRing size={13} />
                              {remindingTransferId === t.id ? 'Sending...' : 'Remind'}
                            </button>
                          )}
                          {canInitiate && (
                            <button
                              type="button"
                              disabled={startingTransferId === t.id}
                              onClick={() => handleStartWorkflow(t)}
                              style={{
                                border: '1px solid rgba(125, 211, 252, 0.35)',
                                background: 'rgba(125, 211, 252, 0.12)',
                                color: '#7DD3FC',
                                borderRadius: 9999,
                                padding: '8px 13px',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              <Clock size={13} />
                              {startingTransferId === t.id ? 'Starting...' : 'Start UPI Handoff'}
                            </button>
                          )}
                          {isCurrentUserPayer && (
                            <button
                              type="button"
                              disabled={Boolean(settlingTransferId)}
                              onClick={() => handleQuickMarkCompleted(t)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                border: 'none',
                                borderRadius: 9999,
                                background: 'var(--btn-ink)',
                                color: '#FFFFFF',
                                padding: '8px 15px',
                                fontSize: '0.82rem',
                                fontWeight: 600,
                                opacity: settlingTransferId === t.id ? 0.7 : 1,
                              }}
                            >
                              <CheckCircle2 size={14} />
                              {settlingTransferId === t.id ? 'Confirming...' : 'Mark Completed'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Full Trip Settlement History & Verification Workflow */}
              <SettlementHistoryPanel
                records={tripHistory}
                members={trip.members}
                tripRole={trip.currentUserRole}
                title="Trip Settlement History"
              />
            </div>
          )}
        </div>
      )}
      <UpiQrModal
        isOpen={Boolean(qrTransfer)}
        transfer={qrTransfer}
        onClose={() => setQrTransfer(null)}
        onCopyText={(val, msg) => {
          navigator.clipboard?.writeText(val);
          showToast(msg);
        }}
      />
    </AppShell>
  );
}
