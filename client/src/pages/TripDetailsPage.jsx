import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Copy,
  Edit3,
  FileText,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { RouteConnector } from '../components/illustrations/TravelIllustrations';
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
    computedByTrip,
    viewState,
    setViewState,
    simulateRefresh,
    openAddExpense,
    openEditExpense,
    deleteExpense,
    canModifyExpense,
    markSettlementCompleted,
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

  const handleSaveTripEdit = async (e) => {
    e.preventDefault();
    if (!trip) return;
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
    if (!trip) return;
    try {
      await deleteTrip(trip.id);
      navigate('/trips');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not delete trip'), 'error');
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
    try {
      const res = await removeTripMember(trip.id, memberUserId);
      if (res?.leftTrip) {
        navigate('/trips');
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not remove member'), 'error');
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
                  className="squircle-btn"
                  aria-label="Delete trip"
                  onClick={handleDeleteTrip}
                  style={{ color: 'var(--accent-danger)' }}
                >
                  <Trash2 size={16} />
                </button>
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
          title="No expenses in this trip yet"
          description="Add your first stay, food, or travel expense to calculate group splits."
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
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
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

          {/* Immersive Destination Cover Header */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            style={{
              background: THEME_BG[trip.theme] || 'var(--bg-sage)',
              borderRadius: 'var(--radius-xl)',
              padding: 18,
              boxShadow: 'var(--shadow-card)',
              display: 'grid',
              gap: 18,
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
                  padding: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <Link to="/trips" className="squircle-btn glass-panel" aria-label="Back to My Trips">
                  <ArrowLeft size={18} />
                </Link>
                <span
                  className="glass-dark"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    padding: '7px 14px',
                    borderRadius: 9999,
                  }}
                >
                  <MapPin size={14} />
                  {trip.location ? `${trip.location} · ` : ''}
                  {isOwner ? 'Owner' : 'Member'}
                </span>
                <button
                  type="button"
                  className="squircle-btn glass-panel"
                  onClick={copyInviteLink}
                  aria-label="Share trip invite link"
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

            {/* White Summary Details Strip */}
            <div
              style={{
                background: 'var(--surface-white)',
                borderRadius: 'var(--radius-lg)',
                padding: 18,
                display: 'grid',
                gap: 14,
              }}
            >
              {/* 4-column Metadata Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
                  <Users size={15} color="var(--accent-terracotta)" />
                  <span>
                    <strong>{trip.members.length}</strong> travelers
                  </span>
                </div>
                <div style={{ fontSize: '0.85rem' }}>
                  <strong>{computed.tripExpenses.length}</strong> logged bills
                </div>
                <div style={{ fontSize: '0.85rem' }}>
                  Per person avg:{' '}
                  <strong className="tabular-nums">
                    {formatPaise(
                      Math.round(computed.totalSpentPaise / Math.max(trip.members.length, 1))
                    )}
                  </strong>
                </div>
                <div style={{ fontSize: '0.85rem' }}>
                  Pending transfers: <strong>{computed.pendingTransfers.length}</strong>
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

              {/* Secure Invite Strip */}
              <div
                style={{
                  background: 'var(--bg-canvas)',
                  borderRadius: 14,
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                  Invite Status:{' '}
                  <strong>{trip.inviteEnabled === false ? 'Disabled' : 'Active Link'}</strong>
                </span>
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
                    <button
                      type="button"
                      onClick={() => rotateTripInvite(trip.id, { regenerate: true })}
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
                      Rotate Link
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>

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
                  title="No expenses added to this trip"
                  description="Tap Add Expense to record stays, transport, or meals."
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
                    Zero-Sum Member Balances
                  </h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4, fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    <span>
                      Creditors:{' '}
                      <strong style={{ color: 'var(--accent-success)' }}>
                        {computed.balances.filter((b) => b.netPaise > 0).length}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Debtors:{' '}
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
                    background: 'rgba(79, 209, 165, 0.16)',
                    padding: '5px 12px',
                    borderRadius: 9999,
                  }}
                >
                  Sum check: {formatPaise(computed.balances.reduce((s, b) => s + b.netPaise, 0))}
                </span>
              </div>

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
                    placeholder="Add registered traveler by email..."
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
                    Add Member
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
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m.id)}
                            aria-label={isSelf ? 'Leave trip' : `Remove ${m.name}`}
                            style={{
                              border: '1px solid var(--border-subtle)',
                              background: 'var(--surface-white)',
                              borderRadius: 9999,
                              padding: '5px 10px',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              color: 'var(--accent-danger)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <LogOut size={12} />
                            {isSelf ? 'Leave' : 'Remove'}
                          </button>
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
                  background: 'var(--bg-mint)',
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
                  <strong>Minimum-Payment Solver:</strong> Reducing {trip.members.length} travelers&apos; balances into{' '}
                  <strong>{computed.pendingTransfers.length}</strong> optimal transfer(s).
                </span>
                <Link to="/settlements" style={{ fontWeight: 700, color: 'var(--accent-terracotta)' }}>
                  Open Full UPI Desk →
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
                  All members in this trip are completely settled!
                </div>
              ) : (
                computed.pendingTransfers.map((t) => (
                  <div
                    key={t.id}
                    style={{
                      background: 'var(--surface-white)',
                      borderRadius: 'var(--radius-lg)',
                      padding: 18,
                      boxShadow: 'var(--shadow-soft)',
                      display: 'grid',
                      gap: 12,
                    }}
                  >
                    <RouteConnector
                      fromLabel={t.fromMember.name}
                      toLabel={`${t.toMember.name} · ${formatPaise(t.amountPaise)}`}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                        Recipient UPI: <strong>{t.upiId}</strong>
                      </span>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
                        <button
                          type="button"
                          onClick={() => markSettlementCompleted(t)}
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
                          }}
                        >
                          <CheckCircle2 size={14} />
                          Mark Completed
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {/* Trip Settlement History */}
              {computed.tripCompleted && computed.tripCompleted.length > 0 && (
                <div
                  style={{
                    background: 'var(--surface-white)',
                    borderRadius: 'var(--radius-xl)',
                    padding: 18,
                    boxShadow: 'var(--shadow-soft)',
                    display: 'grid',
                    gap: 10,
                  }}
                >
                  <h4 className="editorial-heading" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                    Completed Trip Settlements ({computed.tripCompleted.length})
                  </h4>
                  {computed.tripCompleted.map((stl) => (
                    <div
                      key={stl.id}
                      style={{
                        background: 'var(--bg-canvas)',
                        borderRadius: 12,
                        padding: '10px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                        fontSize: '0.82rem',
                      }}
                    >
                      <span>
                        <strong>{stl.fromName || stl.fromMemberId}</strong> →{' '}
                        <strong>{stl.toName || stl.toMemberId}</strong> · Ref {stl.upiRef || 'Manual'}
                      </span>
                      <strong className="tabular-nums" style={{ color: 'var(--accent-success)' }}>
                        {formatPaise(stl.amountPaise)} ✓
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
