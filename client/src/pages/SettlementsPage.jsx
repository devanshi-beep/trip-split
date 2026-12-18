import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Info,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { RouteConnector } from '../components/illustrations/TravelIllustrations';
import { SettlementHistoryPanel } from '../components/settlements/SettlementHistoryPanel';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { useTrips } from '../context/TripContext';
import { extractApiErrorMessage } from '../services/api';
import { formatPaise, paiseToRupeesString } from '../utils/currency';
import { buildSettlementCopyText } from '../utils/settlements';

export function SettlementsPage() {
  const {
    user,
    trips,
    globalMetrics,
    completedSettlements,
    settlementHistory,
    reminderStatus,
    viewState,
    setViewState,
    simulateRefresh,
    markSettlementCompleted,
    initiateSettlementWorkflow,
    sendPaymentReminder,
    showToast,
  } = useTrips();

  const [tab, setTab] = useState('pending');
  const [selectedTripId, setSelectedTripId] = useState('all');
  const [confirmingId, setConfirmingId] = useState(null);
  const [upiRefInput, setUpiRefInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [submittingId, setSubmittingId] = useState(null);
  const [startingId, setStartingId] = useState(null);
  const [remindingId, setRemindingId] = useState(null);

  const tripMap = useMemo(() => new Map(trips.map((t) => [t.id, t])), [trips]);

  const filteredPending = useMemo(
    () =>
      selectedTripId === 'all'
        ? globalMetrics.allPendingTransfers
        : globalMetrics.allPendingTransfers.filter((t) => t.tripId === selectedTripId),
    [globalMetrics.allPendingTransfers, selectedTripId]
  );

  const filteredCompleted = useMemo(
    () =>
      selectedTripId === 'all'
        ? completedSettlements
        : completedSettlements.filter((s) => s.tripId === selectedTripId),
    [completedSettlements, selectedTripId]
  );

  const filteredHistory = useMemo(() => {
    const src = settlementHistory && settlementHistory.length > 0 ? settlementHistory : completedSettlements;
    return selectedTripId === 'all' ? src : src.filter((s) => s.tripId === selectedTripId);
  }, [settlementHistory, completedSettlements, selectedTripId]);

  const scopedMembers = useMemo(() => {
    if (selectedTripId !== 'all') {
      return tripMap.get(selectedTripId)?.members || [];
    }
    const map = new Map();
    for (const trip of trips) {
      for (const m of trip.members || []) {
        if (!map.has(m.id)) map.set(m.id, m);
      }
    }
    return Array.from(map.values());
  }, [selectedTripId, tripMap, trips]);

  const copyText = (text, toastMsg) => {
    navigator.clipboard?.writeText(text);
    showToast(toastMsg);
  };

  const handleConfirmSubmit = async (transfer) => {
    setSubmittingId(transfer.id);
    try {
      await markSettlementCompleted(transfer, {
        upiRef: upiRefInput.trim(),
        note: noteInput.trim(),
      });
      setConfirmingId(null);
      setUpiRefInput('');
      setNoteInput('');
    } catch (err) {
      showToast(
        extractApiErrorMessage(err, 'Could not confirm settlement.'),
        'error'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleStartWorkflow = async (transfer) => {
    setStartingId(transfer.id);
    try {
      await initiateSettlementWorkflow(transfer);
    } catch (err) {
      showToast(
        extractApiErrorMessage(err, 'Could not initiate settlement request.'),
        'error'
      );
    } finally {
      setStartingId(null);
    }
  };

  const handleSendReminder = async (transfer) => {
    setRemindingId(transfer.id);
    try {
      await sendPaymentReminder(transfer);
    } catch (err) {
      showToast(
        extractApiErrorMessage(err, 'Could not send payment reminder.'),
        'error'
      );
    } finally {
      setRemindingId(null);
    }
  };

  return (
    <AppShell
      title={
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.65rem, 2.7vw, 2.2rem)' }}>
          Minimum <strong>Settlements</strong>
        </h1>
      }
      subtitle="Pay friends using the mathematically fewest UPI transfers."
    >
      {viewState === 'loading' && <LoadingState rows={4} />}
      {viewState === 'error' && <ErrorState onRetry={simulateRefresh} />}
      {viewState === 'empty' && (
        <EmptyState
          title="No pending settlements"
          description="Everyone in your travel crews is squared up and balanced."
          actionLabel="Show Settlements"
          onAction={() => setViewState('ready')}
        />
      )}

      {viewState === 'ready' && (
        <div style={{ display: 'grid', gap: 20 }}>
          {/* Summary Banner */}
          <div
            style={{
              background: 'var(--bg-mint)',
              borderRadius: 'var(--radius-xl)',
              padding: 18,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 15,
                  background: 'var(--surface-white)',
                  color: 'var(--accent-success)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={22} />
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                  {globalMetrics.allPendingTransfers.length} optimal transfers pending
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  Manual confirmation saves an audit entry and updates balances across sessions.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <select
                aria-label="Filter settlements by trip"
                className="ts-select"
                style={{ width: 'auto', minWidth: 160, borderRadius: 9999 }}
                value={selectedTripId}
                onChange={(e) => setSelectedTripId(e.target.value)}
              >
                <option value="all">All Trips ({trips.length})</option>
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`pill-chip ${tab === 'pending' ? 'active' : ''}`}
                onClick={() => {
                  setTab('pending');
                  setConfirmingId(null);
                }}
              >
                Pending ({filteredPending.length})
              </button>
              <button
                type="button"
                className={`pill-chip ${tab === 'completed' ? 'active' : ''}`}
                onClick={() => {
                  setTab('completed');
                  setConfirmingId(null);
                }}
              >
                Completed ({filteredCompleted.length})
              </button>
              <button
                type="button"
                className={`pill-chip ${tab === 'history' ? 'active' : ''}`}
                onClick={() => {
                  setTab('history');
                  setConfirmingId(null);
                }}
              >
                History ({filteredHistory.length})
              </button>
            </div>
          </div>

          {/* Net Receive vs Owe KPI Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div style={{ background: 'var(--surface-white)', borderRadius: 'var(--radius-lg)', padding: '14px 18px', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-soft)' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                You Are Owed (Across Trips)
              </div>
              <div className="tabular-nums" style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.55rem', color: 'var(--accent-success)', marginTop: 4 }}>
                <AnimatedCounter value={globalMetrics.totalOwedToUserPaise} formatter={formatPaise} />
              </div>
            </div>
            <div style={{ background: 'var(--surface-white)', borderRadius: 'var(--radius-lg)', padding: '14px 18px', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-soft)' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                You Owe (Pending Payouts)
              </div>
              <div className="tabular-nums" style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.55rem', color: 'var(--accent-terracotta)', marginTop: 4 }}>
                <AnimatedCounter value={globalMetrics.totalUserOwesPaise} formatter={formatPaise} />
              </div>
            </div>
          </div>

          {/* Honest P2P UPI Rules Notice */}
          <div
            style={{
              background: 'var(--bg-apricot)',
              borderRadius: 'var(--radius-lg)',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              fontSize: '0.83rem',
              color: 'var(--ink-primary)',
              lineHeight: 1.5,
            }}
          >
            <Info size={17} style={{ flexShrink: 0, marginTop: 2, color: 'var(--accent-terracotta)' }} />
            <span>
              <strong>UPI Payment Rule Notice:</strong> Person-to-person UPI deep links with prefilled amounts are not universally supported by all Indian UPI apps. Use <strong>Copy UPI ID &amp; Amount</strong> as your reliable fallback, then enter the amount inside your UPI app and confirm below.
            </span>
          </div>

          {tab === 'pending' && (
            <>
              {filteredPending.length === 0 ? (
                <EmptyState
                  title="All settlements completed!"
                  description="Every active trip has zero pending balances."
                  actionLabel="View Completed History"
                  onAction={() => setTab('completed')}
                />
              ) : (
                <div
                  className="ts-3d-stage"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
                    gap: 16,
                  }}
                >
                  {filteredPending.map((t) => {
                    const isConfirming = confirmingId === t.id;
                    const amountRupees = paiseToRupeesString(t.amountPaise);
                    const copySummary = buildSettlementCopyText({
                      payeeName: t.toMember.name,
                      payeeUpiId: t.upiId,
                      amountRupees,
                      tripTitle: t.tripTitle,
                    });
                    const tripObj = tripMap.get(t.tripId);
                    const isTripOwner = tripObj?.currentUserRole === 'organizer';
                    const canRemind =
                      (String(user?.id) === String(t.toMember.id) || isTripOwner) &&
                      String(user?.id) !== String(t.fromMember.id);
                    const canInitiate =
                      String(user?.id) === String(t.fromMember.id) || isTripOwner;
                    const remindKey = `${t.tripId}:${t.fromMember.id}:${t.toMember.id}`;
                    const remInfo = reminderStatus?.[remindKey];

                    return (
                      <div
                        key={t.id}
                        className="ts-3d-card"
                        style={{
                          background: 'var(--surface-white)',
                          borderRadius: 'var(--radius-xl)',
                          padding: 20,
                          border: '1px solid var(--border-subtle)',
                          display: 'grid',
                          gap: 14,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span
                            style={{
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              background: 'var(--bg-canvas)',
                              padding: '4px 10px',
                              borderRadius: 9999,
                            }}
                          >
                            {t.tripTitle}
                          </span>
                          <span
                            className="tabular-nums"
                            style={{
                              fontFamily: 'var(--font-serif)',
                              fontWeight: 700,
                              fontSize: '1.35rem',
                              color: 'var(--accent-terracotta)',
                            }}
                          >
                            {formatPaise(t.amountPaise)}
                          </span>
                        </div>

                        {/* Dotted route line matching Pinterest Ref #1 */}
                        <div
                          style={{
                            background: 'var(--bg-canvas)',
                            borderRadius: 14,
                            padding: '12px 14px',
                          }}
                        >
                          <RouteConnector
                            fromLabel={t.fromMember.name}
                            toLabel={t.toMember.name}
                          />
                        </div>

                        {/* UPI ID Panel + Verification Status */}
                        <div
                          style={{
                            display: 'grid',
                            gap: 8,
                            padding: '10px 12px',
                            borderRadius: 12,
                            border: '1px dashed var(--border-medium)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.7rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                                <span>Recipient UPI ID</span>
                                {t.upiVerified ? (
                                  <span style={{ color: 'var(--accent-success)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                    <CheckCircle2 size={11} /> Verified
                                  </span>
                                ) : (
                                  <span style={{ color: 'var(--accent-terracotta)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                    <ShieldAlert size={11} /> Unverified
                                  </span>
                                )}
                              </div>
                              <div
                                style={{
                                  fontSize: '0.88rem',
                                  fontWeight: 700,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {t.upiId}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => copyText(t.upiId, `Copied UPI ID: ${t.upiId}`)}
                              aria-label={`Copy UPI ID ${t.upiId}`}
                              style={{
                                border: '1px solid var(--border-subtle)',
                                background: 'var(--bg-canvas)',
                                borderRadius: 10,
                                padding: '6px 10px',
                                fontSize: '0.76rem',
                                fontWeight: 600,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              <Copy size={13} />
                              Copy ID
                            </button>
                          </div>

                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(amountRupees, `Copied exact amount: ₹${amountRupees}`)
                              }
                              style={{
                                border: '1px solid var(--border-subtle)',
                                background: 'var(--bg-canvas)',
                                borderRadius: 9999,
                                padding: '4px 10px',
                                fontSize: '0.73rem',
                                fontWeight: 600,
                              }}
                            >
                              Copy Amount (₹{amountRupees})
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(copySummary, 'Copied full payment details')
                              }
                              style={{
                                border: '1px solid var(--border-subtle)',
                                background: 'var(--bg-canvas)',
                                borderRadius: 9999,
                                padding: '4px 10px',
                                fontSize: '0.73rem',
                                fontWeight: 600,
                              }}
                            >
                              Copy Payment Details
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 10 }}>
                          <a
                            href={t.upiUri}
                            style={{
                              flex: 1,
                              textAlign: 'center',
                              padding: '10px 12px',
                              borderRadius: 9999,
                              border: '1px solid var(--border-medium)',
                              fontSize: '0.82rem',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 5,
                            }}
                          >
                            <ExternalLink size={14} />
                            Open UPI App
                          </a>
                          <button
                            type="button"
                            aria-expanded={isConfirming}
                            onClick={() => {
                              setConfirmingId(isConfirming ? null : t.id);
                              setUpiRefInput('');
                              setNoteInput('');
                            }}
                            style={{
                              flex: 1,
                              border: 'none',
                              borderRadius: 9999,
                              background: isConfirming ? 'var(--ink-secondary)' : 'var(--btn-ink)',
                              color: '#FFFFFF',
                              padding: '10px 12px',
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 5,
                            }}
                          >
                            <CheckCircle2 size={14} />
                            {isConfirming ? 'Close' : 'Mark Paid'}
                          </button>
                        </div>

                        {(canInitiate || canRemind) && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              {canInitiate && (
                                <button
                                  type="button"
                                  disabled={startingId === t.id}
                                  onClick={() => handleStartWorkflow(t)}
                                  style={{
                                    border: '1px solid rgba(125, 211, 252, 0.3)',
                                    background: 'rgba(125, 211, 252, 0.1)',
                                    color: '#7DD3FC',
                                    borderRadius: 9999,
                                    padding: '6px 12px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                  }}
                                >
                                  <Clock size={12} />
                                  {startingId === t.id ? 'Starting...' : 'Start Pending Handoff'}
                                </button>
                              )}
                              {canRemind && (
                                <button
                                  type="button"
                                  disabled={remindingId === t.id}
                                  onClick={() => handleSendReminder(t)}
                                  style={{
                                    border: '1px solid rgba(244, 193, 109, 0.35)',
                                    background: 'rgba(244, 193, 109, 0.12)',
                                    color: '#F4C16D',
                                    borderRadius: 9999,
                                    padding: '6px 12px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                  }}
                                >
                                  <BellRing size={12} />
                                  {remindingId === t.id ? 'Sending...' : 'Send Reminder'}
                                </button>
                              )}
                            </div>
                            {remInfo?.lastRemindedAt && (
                              <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                                Reminded{' '}
                                {new Date(remInfo.lastRemindedAt).toLocaleTimeString('en-IN', {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Manual Settlement Confirmation Audit Drawer */}
                        {isConfirming && (
                          <div
                            style={{
                              background: 'var(--bg-canvas)',
                              borderRadius: 14,
                              padding: 12,
                              display: 'grid',
                              gap: 8,
                            }}
                          >
                            <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                              Confirm Manual Payment
                            </div>
                            <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                              Confirm only after finishing the transfer in your UPI app. Trip Split logs your confirmation for group audit history and does not verify bank clearing automatically.
                            </p>
                            <input
                              className="ts-input"
                              style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                              placeholder="UPI Ref / UTR # (optional)"
                              aria-label="UPI Reference"
                              value={upiRefInput}
                              onChange={(e) => setUpiRefInput(e.target.value)}
                            />
                            <input
                              className="ts-input"
                              style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                              placeholder="Audit note (optional)"
                              aria-label="Settlement note"
                              value={noteInput}
                              onChange={(e) => setNoteInput(e.target.value)}
                            />
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                              <button
                                type="button"
                                onClick={() => setConfirmingId(null)}
                                style={{
                                  border: '1px solid var(--border-subtle)',
                                  background: 'var(--surface-white)',
                                  borderRadius: 9999,
                                  padding: '6px 12px',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                }}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={submittingId === t.id}
                                onClick={() => handleConfirmSubmit(t)}
                                style={{
                                  border: 'none',
                                  background: 'var(--accent-success)',
                                  color: '#FFFFFF',
                                  borderRadius: 9999,
                                  padding: '6px 14px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                }}
                              >
                                {submittingId === t.id ? 'Confirming...' : 'Confirm Payment'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'completed' && (
            <div style={{ display: 'grid', gap: 12 }}>
              {filteredCompleted.length === 0 ? (
                <EmptyState
                  title="No completed payments yet"
                  description="Mark any pending transfer as paid to build your settlement audit history."
                  actionLabel="View Pending"
                  onAction={() => {
                    setTab('pending');
                    setConfirmingId(null);
                  }}
                />
              ) : (
                filteredCompleted.map((stl) => {
                  const trip = tripMap.get(stl.tripId);
                  const members = trip?.members || [];
                  const fromM = members.find((m) => m.id === stl.fromMemberId);
                  const toM = members.find((m) => m.id === stl.toMemberId);
                  return (
                    <div
                      key={stl.id}
                      style={{
                        background: 'var(--surface-white)',
                        borderRadius: 'var(--radius-lg)',
                        padding: '16px 20px',
                        boxShadow: 'var(--shadow-soft)',
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                            {stl.fromName || fromM?.name || stl.fromMemberId} →{' '}
                            {stl.toName || toM?.name || stl.toMemberId}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                            {stl.tripTitle || trip?.title || 'Trip'} · Ref {stl.upiRef || 'N/A'} ·{' '}
                            {stl.completedAt}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span
                            className="tabular-nums"
                            style={{
                              fontFamily: 'var(--font-serif)',
                              fontWeight: 700,
                              fontSize: '1.15rem',
                              color: 'var(--accent-success)',
                            }}
                          >
                            {formatPaise(stl.amountPaise)}
                          </span>
                          <span
                            style={{
                              background: 'var(--accent-success-soft)',
                              color: 'var(--accent-success)',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              padding: '4px 10px',
                              borderRadius: 9999,
                            }}
                          >
                            Paid
                          </span>
                        </div>
                      </div>

                      {/* Audit Trail */}
                      {(stl.auditTrail?.length > 0 || stl.confirmedByName || stl.note) && (
                        <div
                          style={{
                            borderTop: '1px dashed var(--border-subtle)',
                            paddingTop: 8,
                            fontSize: '0.76rem',
                            color: 'var(--ink-muted)',
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 12,
                          }}
                        >
                          {stl.confirmedByName && (
                            <span>Confirmed by: <strong>{stl.confirmedByName}</strong></span>
                          )}
                          {stl.auditTrail?.[0]?.note && (
                            <span>Audit: {stl.auditTrail[0].note}</span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
          {tab === 'history' && (
            <SettlementHistoryPanel
              records={filteredHistory}
              members={scopedMembers}
              tripRole={
                selectedTripId !== 'all'
                  ? tripMap.get(selectedTripId)?.currentUserRole || 'member'
                  : 'organizer'
              }
              title="All Settlement History & Verification"
            />
          )}
        </div>
      )}
    </AppShell>
  );
}
