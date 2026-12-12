import React, { useState } from 'react';
import {
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Edit3,
  Home,
  ShoppingBag,
  Trash2,
  Utensils,
} from 'lucide-react';
import { formatOriginalCurrency, formatPaise } from '../../utils/currency';

const CATEGORY_ICON = {
  Stay: { Icon: Home, bg: 'rgba(79, 209, 165, 0.16)', color: '#4FD1A5' },
  Food: { Icon: Utensils, bg: 'rgba(232, 139, 88, 0.18)', color: '#F2A878' },
  Transport: { Icon: Car, bg: 'rgba(116, 166, 214, 0.18)', color: '#8FB8E0' },
  Activities: { Icon: Compass, bg: 'rgba(244, 124, 109, 0.18)', color: '#F47C6D' },
  Shopping: { Icon: ShoppingBag, bg: 'rgba(167, 139, 250, 0.18)', color: '#C4B5FD' },
};

export function ExpenseTimelineRow({
  expense,
  members = [],
  tripTitle,
  canModify = false,
  onEdit,
  onDelete,
}) {
  const [expanded, setExpanded] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const meta = CATEGORY_ICON[expense.category] || CATEGORY_ICON.Food;
  const Icon = meta.Icon;

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const payer = memberMap.get(expense.paidBy);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '82px 1fr',
        gap: 12,
        alignItems: 'start',
      }}
    >
      {/* Left Time / Date Pill */}
      <div
        style={{
          background: 'var(--surface-tint)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 14,
          padding: '10px 8px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: '0.77rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
          {expense.timeLabel || '12:00 p.m.'}
        </div>
        <div style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginTop: 2 }}>
          {expense.date}
        </div>
      </div>

      {/* Right White Expense Card */}
      <div
        style={{
          background: 'var(--surface-white)',
          borderRadius: 'var(--radius-md)',
          padding: '13px 16px',
          boxShadow: '0 6px 18px rgba(20, 41, 38, 0.05)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <span
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: meta.bg,
                color: meta.color,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Icon size={18} />
            </span>

            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--ink-primary)' }}>
                  {expense.title}
                </span>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 9999,
                    background:
                      expense.splitMode === 'custom'
                        ? 'var(--accent-terracotta-soft)'
                        : 'var(--bg-canvas)',
                    color:
                      expense.splitMode === 'custom'
                        ? 'var(--accent-terracotta)'
                        : 'var(--ink-secondary)',
                  }}
                >
                  {expense.splitMode === 'custom' ? 'Custom Split' : 'Equal Split'}
                </span>
              </div>

              <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                Paid by <strong>{payer ? payer.name : 'Member'}</strong>
                {tripTitle ? ` · ${tripTitle}` : ''}
                {expense.originalCurrency && expense.originalCurrency !== 'INR' && (
                  <span style={{ marginLeft: 6, color: 'var(--accent-slate-deep)', fontWeight: 600 }}>
                    ({formatOriginalCurrency(expense.originalCurrency, expense.originalAmountMinor)} @ ₹{expense.exchangeRateToInr})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <span
              className="tabular-nums"
              style={{
                fontFamily: 'var(--font-serif)',
                fontWeight: 700,
                fontSize: '1.08rem',
                color: 'var(--accent-terracotta)',
              }}
            >
              {formatPaise(expense.amountPaise)}
            </span>

            {canModify && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(expense)}
                aria-label={`Edit ${expense.title}`}
                style={{
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-canvas)',
                  width: 28,
                  height: 28,
                  borderRadius: 9,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Edit3 size={13} />
              </button>
            )}

            {canModify && onDelete && (
              <button
                type="button"
                onClick={() => setConfirmingDelete((prev) => !prev)}
                aria-label={`Delete ${expense.title}`}
                style={{
                  border: '1px solid var(--border-subtle)',
                  background: confirmingDelete ? 'var(--accent-danger-soft)' : 'var(--bg-canvas)',
                  color: 'var(--accent-danger)',
                  width: 28,
                  height: 28,
                  borderRadius: 9,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Trash2 size={13} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? 'Hide split details' : 'Show split details'}
              style={{
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-canvas)',
                width: 28,
                height: 28,
                borderRadius: 9,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>
        </div>

        {confirmingDelete && (
          <div
            style={{
              marginTop: 10,
              padding: '8px 12px',
              borderRadius: 12,
              background: 'var(--accent-danger-soft)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-danger)' }}>
              Delete this expense permanently?
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                style={{
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--surface-white)',
                  borderRadius: 9999,
                  padding: '4px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingDelete(false);
                  onDelete(expense.id);
                }}
                style={{
                  border: 'none',
                  background: 'var(--accent-danger)',
                  color: '#FFFFFF',
                  borderRadius: 9999,
                  padding: '4px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                }}
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}

        {expanded && (
          <div
            style={{
              marginTop: 12,
              paddingTop: 12,
              borderTop: '1px dashed var(--border-medium)',
              display: 'grid',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
              <span>
                Category: <strong style={{ color: 'var(--ink-primary)' }}>{expense.category}</strong>
              </span>
              <span>·</span>
              <span>
                Revision: <strong style={{ color: 'var(--ink-primary)' }}>v{(expense.version ?? 0) + 1}</strong>
              </span>
              {expense.originalCurrency && expense.originalCurrency !== 'INR' && (
                <>
                  <span>·</span>
                  <span>
                    Converted from{' '}
                    <strong>{formatOriginalCurrency(expense.originalCurrency, expense.originalAmountMinor)}</strong> @ ₹
                    {expense.exchangeRateToInr}
                  </span>
                </>
              )}
            </div>

            {expense.notes && (
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                Note: {expense.notes}
              </p>
            )}

            <div style={{ display: 'grid', gap: 5 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Member Split Breakdown
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {expense.splits.map((s) => {
                  const m = memberMap.get(s.memberId);
                  return (
                    <span
                      key={s.memberId}
                      className="tabular-nums"
                      style={{
                        fontSize: '0.77rem',
                        fontWeight: 600,
                        background: 'var(--bg-canvas)',
                        padding: '4px 10px',
                        borderRadius: 9999,
                      }}
                    >
                      {m ? m.name.split(' ')[0] : s.memberId}: {formatPaise(s.amountPaise)}
                    </span>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                background: 'var(--bg-canvas)',
                borderRadius: 12,
                padding: '9px 12px',
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <Clock size={12} />
                Expense Audit History
              </div>
              {Array.isArray(expense.auditTrail) && expense.auditTrail.length > 0 ? (
                expense.auditTrail.map((entry, idx) => (
                  <div
                    key={`${entry.action}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                      fontSize: '0.76rem',
                      color: 'var(--ink-secondary)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span>
                      <strong>{entry.actorName || 'Member'}</strong> — {entry.summary || entry.action}
                    </span>
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {entry.timestamp ? new Date(entry.timestamp).toLocaleDateString('en-IN') : expense.date}
                    </span>
                  </div>
                ))
              ) : (
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                  Logged by <strong>{payer ? payer.name : 'Member'}</strong> on {expense.date}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
