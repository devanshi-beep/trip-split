import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useTrips } from '../../context/TripContext';
import { extractApiErrorMessage } from '../../services/api';
import { formatPaise } from '../../utils/currency';
import { RouteConnector } from '../illustrations/TravelIllustrations';

const STATUS_STYLE = {
  completed: {
    label: 'Confirmed',
    color: '#4FD1A5',
    bg: 'rgba(79, 209, 165, 0.16)',
    border: 'rgba(79, 209, 165, 0.32)',
    Icon: ShieldCheck,
  },
  awaiting_verification: {
    label: 'Awaiting Verification',
    color: '#7DD3FC',
    bg: 'rgba(125, 211, 252, 0.16)',
    border: 'rgba(125, 211, 252, 0.34)',
    Icon: Clock,
  },
  pending: {
    label: 'Pending Transfer',
    color: '#F4C16D',
    bg: 'rgba(244, 193, 109, 0.16)',
    border: 'rgba(244, 193, 109, 0.34)',
    Icon: Clock,
  },
  disputed: {
    label: 'Disputed',
    color: '#F47174',
    bg: 'rgba(244, 113, 116, 0.16)',
    border: 'rgba(244, 113, 116, 0.36)',
    Icon: AlertTriangle,
  },
  cancelled: {
    label: 'Cancelled',
    color: '#94A3B8',
    bg: 'rgba(148, 163, 184, 0.14)',
    border: 'rgba(148, 163, 184, 0.28)',
    Icon: Ban,
  },
};

export function SettlementHistoryPanel({
  records = [],
  members = [],
  tripRole = 'member',
  title = 'Settlement History & Verification Log',
  defaultStatusFilter = 'all',
}) {
  const {
    user,
    submitSettlementProofWorkflow,
    verifySettlementWorkflow,
    cancelSettlementWorkflow,
    showToast,
  } = useTrips();

  const [statusFilter, setStatusFilter] = useState(defaultStatusFilter);
  const [memberFilter, setMemberFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [activeActionId, setActiveActionId] = useState(null);
  const [activeActionType, setActiveActionType] = useState('');
  const [upiRefInput, setUpiRefInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [disputeInput, setDisputeInput] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [expandedTimelineId, setExpandedTimelineId] = useState(null);

  const memberNameMap = useMemo(
    () => new Map(members.map((m) => [String(m.id), m.name])),
    [members]
  );

  const filtered = useMemo(() => {
    return (records || []).filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (
        memberFilter !== 'all' &&
        String(r.fromMemberId) !== String(memberFilter) &&
        String(r.toMemberId) !== String(memberFilter)
      ) {
        return false;
      }
      const dateStr = (r.completedAt || r.dateTimeIso || r.updatedAt || r.createdAt || '').slice(
        0,
        10
      );
      if (fromDate && dateStr && dateStr < fromDate) return false;
      if (toDate && dateStr && dateStr > toDate) return false;
      return true;
    });
  }, [records, statusFilter, memberFilter, fromDate, toDate]);

  const openAction = (id, type) => {
    if (activeActionId === id && activeActionType === type) {
      setActiveActionId(null);
      setActiveActionType('');
      return;
    }
    setActiveActionId(id);
    setActiveActionType(type);
    setUpiRefInput('');
    setNoteInput('');
    setDisputeInput('');
  };

  const handleSubmitProof = async (rec) => {
    if (!upiRefInput.trim() || upiRefInput.trim().length < 2) {
      showToast('Enter a valid UPI reference / UTR number first.', 'error');
      return;
    }
    setBusyId(rec.id);
    try {
      await submitSettlementProofWorkflow(rec.id, {
        upiRef: upiRefInput.trim(),
        note: noteInput.trim(),
      });
      setActiveActionId(null);
      setActiveActionType('');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not submit payment proof.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerify = async (rec, decision) => {
    if (decision === 'dispute' && disputeInput.trim().length < 3) {
      showToast('Enter a brief reason for disputing this settlement.', 'error');
      return;
    }
    setBusyId(rec.id);
    try {
      await verifySettlementWorkflow(rec.id, {
        decision,
        disputeReason: decision === 'dispute' ? disputeInput.trim() : '',
        note: noteInput.trim(),
      });
      setActiveActionId(null);
      setActiveActionType('');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Verification update failed.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (rec) => {
    setBusyId(rec.id);
    try {
      await cancelSettlementWorkflow(rec.id, 'Cancelled by trip participant');
      setActiveActionId(null);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not cancel settlement.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(() => {
    const map = {
      all: records.length,
      completed: 0,
      pending: 0,
      awaiting_verification: 0,
      disputed: 0,
      cancelled: 0,
    };
    for (const r of records) {
      if (map[r.status] !== undefined) map[r.status] += 1;
    }
    return map;
  }, [records]);

  return (
    <section className="ts-3d-stage" style={{ display: 'grid', gap: 14 }}>
      <div
        style={{
          background: 'var(--surface-white)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-xl)',
          padding: 18,
          display: 'grid',
          gap: 14,
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <h3 className="editorial-heading" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
              {title} ({filtered.length})
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              Only verified <strong>Confirmed</strong> settlements reduce outstanding balances.
            </p>
          </div>

          {/* Date Range + Member Filter */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {members.length > 0 && (
              <select
                aria-label="Filter settlement history by member"
                className="ts-select"
                style={{ width: 'auto', minWidth: 140, padding: '7px 10px', fontSize: '0.78rem' }}
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
              >
                <option value="all">All Travelers</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="date"
              aria-label="History from date"
              className="ts-input"
              style={{ width: 'auto', padding: '6px 10px', fontSize: '0.76rem' }}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <input
              type="date"
              aria-label="History to date"
              className="ts-input"
              style={{ width: 'auto', padding: '6px 10px', fontSize: '0.76rem' }}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
            {(statusFilter !== 'all' || memberFilter !== 'all' || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setMemberFilter('all');
                  setFromDate('');
                  setToDate('');
                }}
                style={{
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-canvas)',
                  borderRadius: 9999,
                  padding: '6px 11px',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                }}
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Status Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {[
            { key: 'all', label: `All (${counts.all})` },
            { key: 'completed', label: `Confirmed (${counts.completed})` },
            { key: 'awaiting_verification', label: `Verify Pending (${counts.awaiting_verification})` },
            { key: 'pending', label: `Pending (${counts.pending})` },
            { key: 'disputed', label: `Disputed (${counts.disputed})` },
            { key: 'cancelled', label: `Cancelled (${counts.cancelled})` },
          ].map((pill) => (
            <button
              key={pill.key}
              type="button"
              className={`pill-chip ${statusFilter === pill.key ? 'active' : ''}`}
              style={{ padding: '5px 12px', fontSize: '0.75rem' }}
              onClick={() => setStatusFilter(pill.key)}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Transaction Cards */}
        {filtered.length === 0 ? (
          <div
            style={{
              background: 'var(--bg-canvas)',
              borderRadius: 16,
              padding: '22px 16px',
              textAlign: 'center',
              color: 'var(--ink-muted)',
              fontSize: '0.84rem',
            }}
          >
            No settlement transactions match the selected filters yet.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {filtered.map((rec, idx) => {
              const styleMeta = STATUS_STYLE[rec.status] || STATUS_STYLE.completed;
              const StatusIcon = styleMeta.Icon;
              const fromName =
                rec.fromName || memberNameMap.get(String(rec.fromMemberId)) || 'Member';
              const toName =
                rec.toName || memberNameMap.get(String(rec.toMemberId)) || 'Member';
              const isPayer = String(user?.id) === String(rec.fromMemberId);
              const isRecipient = String(user?.id) === String(rec.toMemberId);
              const isOrganizer = tripRole === 'organizer';
              const recipientActive = members.some(
                (m) => String(m.id) === String(rec.toMemberId) && m.status === 'active'
              );

              const canSubmitProof =
                ['pending', 'disputed'].includes(rec.status) && (isPayer || isOrganizer);
              const canVerify =
                ['pending', 'awaiting_verification'].includes(rec.status) &&
                (isRecipient || (!recipientActive && isOrganizer));
              const canCancel =
                ['pending', 'awaiting_verification', 'disputed'].includes(rec.status) &&
                (isPayer || isOrganizer);

              const displayTimestamp = rec.dateTimeIso
                ? new Date(rec.dateTimeIso).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : rec.completedAt || 'Recent';

              const showTimeline = expandedTimelineId === rec.id;

              return (
                <motion.div
                  key={rec.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.18) }}
                  className="ts-3d-card"
                  style={{
                    background:
                      'linear-gradient(155deg, rgba(22, 36, 58, 0.96) 0%, rgba(14, 24, 41, 0.96) 100%)',
                    borderRadius: 18,
                    padding: 16,
                    border: `1px solid ${styleMeta.border}`,
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 9999,
                          background: styleMeta.bg,
                          color: styleMeta.color,
                          fontSize: '0.73rem',
                          fontWeight: 700,
                        }}
                      >
                        {(rec.status === 'pending' || rec.status === 'awaiting_verification') && (
                          <span
                            className="ts-3d-status-dot"
                            style={{ background: styleMeta.color }}
                          />
                        )}
                        <StatusIcon size={13} />
                        {styleMeta.label}
                      </span>
                      {rec.tripTitle && (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--ink-secondary)',
                            background: 'rgba(147, 197, 253, 0.1)',
                            padding: '3px 9px',
                            borderRadius: 9999,
                            fontWeight: 600,
                          }}
                        >
                          {rec.tripTitle}
                        </span>
                      )}
                      <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                        {displayTimestamp}
                      </span>
                    </div>

                    <div
                      className="tabular-nums"
                      style={{
                        fontFamily: 'var(--font-serif)',
                        fontWeight: 700,
                        fontSize: '1.25rem',
                        color: styleMeta.color,
                      }}
                    >
                      {formatPaise(rec.amountPaise)}
                    </div>
                  </div>

                  {/* Visual Payment Flow */}
                  <div
                    style={{
                      background: 'rgba(9, 17, 32, 0.6)',
                      borderRadius: 12,
                      padding: '10px 14px',
                      border: '1px solid rgba(147, 197, 253, 0.1)',
                    }}
                  >
                    <RouteConnector fromLabel={fromName} toLabel={toName} />
                  </div>

                  {/* Metadata & Dispute Notice */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                      fontSize: '0.78rem',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                      <span>
                        Method: <strong>{rec.paymentMethod === 'manual' ? 'Manual Record' : 'UPI'}</strong>
                      </span>
                      {rec.toUpiId && (
                        <span>
                          UPI: <strong>{rec.toUpiId}</strong>
                        </span>
                      )}
                      {rec.upiRef && (
                        <span>
                          Ref/UTR: <strong>{rec.upiRef}</strong>
                        </span>
                      )}
                    </div>

                    {rec.auditTrail?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedTimelineId(showTimeline ? null : rec.id)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: '#93C5FD',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: 0,
                        }}
                      >
                        Audit timeline ({rec.auditTrail.length})
                        {showTimeline ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    )}
                  </div>

                  {rec.status === 'disputed' && rec.disputeReason && (
                    <div
                      style={{
                        background: 'rgba(244, 113, 116, 0.12)',
                        border: '1px solid rgba(244, 113, 116, 0.3)',
                        borderRadius: 10,
                        padding: '8px 12px',
                        fontSize: '0.78rem',
                        color: '#FCA5A5',
                      }}
                    >
                      <strong>Dispute Reason:</strong> {rec.disputeReason}
                    </div>
                  )}

                  {rec.note && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                      Note: {rec.note}
                    </div>
                  )}

                  {/* Workflow Actions */}
                  {(canSubmitProof || canVerify || canCancel) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 2 }}>
                      {canSubmitProof && (
                        <button
                          type="button"
                          onClick={() => openAction(rec.id, 'submit')}
                          disabled={busyId === rec.id}
                          style={{
                            border: 'none',
                            borderRadius: 9999,
                            background: 'var(--btn-ink)',
                            color: '#FFFFFF',
                            padding: '7px 14px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <Send size={12} />
                          Submit UPI Ref
                        </button>
                      )}
                      {canVerify && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerify(rec, 'approve')}
                            disabled={busyId === rec.id}
                            style={{
                              border: 'none',
                              borderRadius: 9999,
                              background: 'var(--accent-success)',
                              color: '#08101C',
                              padding: '7px 14px',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                            }}
                          >
                            <CheckCircle2 size={13} />
                            Verify Receipt
                          </button>
                          <button
                            type="button"
                            onClick={() => openAction(rec.id, 'dispute')}
                            disabled={busyId === rec.id}
                            style={{
                              border: '1px solid rgba(244, 113, 116, 0.35)',
                              borderRadius: 9999,
                              background: 'rgba(244, 113, 116, 0.14)',
                              color: '#FCA5A5',
                              padding: '7px 13px',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                            }}
                          >
                            <XCircle size={13} />
                            Dispute
                          </button>
                        </>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancel(rec)}
                          disabled={busyId === rec.id}
                          style={{
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 9999,
                            background: 'var(--bg-canvas)',
                            color: 'var(--ink-secondary)',
                            padding: '7px 13px',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                          }}
                        >
                          Cancel Request
                        </button>
                      )}
                    </div>
                  )}

                  {/* Inline Submit Proof Drawer */}
                  {activeActionId === rec.id && activeActionType === 'submit' && (
                    <div
                      style={{
                        background: 'rgba(9, 17, 32, 0.72)',
                        borderRadius: 12,
                        padding: 12,
                        display: 'grid',
                        gap: 8,
                        border: '1px solid rgba(125, 211, 252, 0.2)',
                      }}
                    >
                      <input
                        className="ts-input"
                        placeholder="UPI Ref / UTR Number (required)"
                        aria-label="Submitted UPI Reference"
                        value={upiRefInput}
                        onChange={(e) => setUpiRefInput(e.target.value)}
                      />
                      <input
                        className="ts-input"
                        placeholder="Optional payment note"
                        aria-label="Submitted payment note"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => setActiveActionId(null)}
                          style={{
                            border: '1px solid var(--border-subtle)',
                            background: 'transparent',
                            borderRadius: 9999,
                            padding: '6px 12px',
                            fontSize: '0.75rem',
                          }}
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => handleSubmitProof(rec)}
                          style={{
                            border: 'none',
                            background: 'var(--btn-ink)',
                            color: '#FFFFFF',
                            borderRadius: 9999,
                            padding: '6px 14px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                          }}
                        >
                          {busyId === rec.id ? 'Submitting...' : 'Submit for Verification'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Dispute Drawer */}
                  {activeActionId === rec.id && activeActionType === 'dispute' && (
                    <div
                      style={{
                        background: 'rgba(42, 16, 22, 0.65)',
                        borderRadius: 12,
                        padding: 12,
                        display: 'grid',
                        gap: 8,
                        border: '1px solid rgba(244, 113, 116, 0.3)',
                      }}
                    >
                      <input
                        className="ts-input"
                        placeholder="Reason (e.g. Amount not received in bank yet)"
                        aria-label="Dispute reason"
                        value={disputeInput}
                        onChange={(e) => setDisputeInput(e.target.value)}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => setActiveActionId(null)}
                          style={{
                            border: '1px solid var(--border-subtle)',
                            background: 'transparent',
                            borderRadius: 9999,
                            padding: '6px 12px',
                            fontSize: '0.75rem',
                          }}
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => handleVerify(rec, 'dispute')}
                          style={{
                            border: 'none',
                            background: 'var(--accent-danger)',
                            color: '#FFFFFF',
                            borderRadius: 9999,
                            padding: '6px 14px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                          }}
                        >
                          Confirm Dispute
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Expandable Audit Trail */}
                  {showTimeline && rec.auditTrail?.length > 0 && (
                    <div
                      style={{
                        borderTop: '1px solid rgba(147, 197, 253, 0.14)',
                        paddingTop: 10,
                        display: 'grid',
                        gap: 6,
                      }}
                    >
                      {rec.auditTrail.map((entry, eIdx) => (
                        <div
                          key={`${rec.id}-aud-${eIdx}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 10,
                            fontSize: '0.73rem',
                            color: 'var(--ink-muted)',
                          }}
                        >
                          <span>
                            <strong style={{ color: 'var(--ink-secondary)' }}>
                              {entry.actorName || 'Member'}
                            </strong>{' '}
                            ({entry.action}): {entry.note}
                          </span>
                          <span style={{ whiteSpace: 'nowrap' }}>
                            {entry.timestamp
                              ? new Date(entry.timestamp).toLocaleTimeString('en-IN', {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })
                              : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
