import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Clock,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useTrips } from '../../context/TripContext';

const CATEGORY_META = {
  payment_reminder: {
    label: 'Reminder',
    color: '#F4C16D',
    bg: 'rgba(244, 193, 109, 0.16)',
    Icon: Clock,
  },
  settlement_requested: {
    label: 'Verification',
    color: '#7DD3FC',
    bg: 'rgba(125, 211, 252, 0.16)',
    Icon: Bell,
  },
  settlement_confirmed: {
    label: 'Confirmed',
    color: '#4FD1A5',
    bg: 'rgba(79, 209, 165, 0.16)',
    Icon: ShieldCheck,
  },
  settlement_disputed: {
    label: 'Disputed',
    color: '#F47174',
    bg: 'rgba(244, 113, 116, 0.16)',
    Icon: ShieldAlert,
  },
  budget_warning: {
    label: 'Budget Alert',
    color: '#F4C16D',
    bg: 'rgba(244, 193, 109, 0.18)',
    Icon: AlertTriangle,
  },
  member_joined: {
    label: 'Group',
    color: '#93C5FD',
    bg: 'rgba(147, 197, 253, 0.16)',
    Icon: UserPlus,
  },
  expense_added: {
    label: 'Expense',
    color: '#7DD3FC',
    bg: 'rgba(125, 211, 252, 0.14)',
    Icon: Receipt,
  },
  expense_edited: {
    label: 'Expense Edit',
    color: '#93C5FD',
    bg: 'rgba(147, 197, 253, 0.14)',
    Icon: Receipt,
  },
};

function formatTimeAgo(iso) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export function NotificationCenter() {
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useTrips();

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const filteredNotifications = useMemo(() => {
    const list = Array.isArray(notifications) ? notifications : [];
    if (filter === 'all') return list;
    if (filter === 'settlement') {
      return list.filter((n) =>
        ['settlement_requested', 'settlement_confirmed', 'settlement_disputed'].includes(n.category)
      );
    }
    if (filter === 'expense') {
      return list.filter((n) =>
        ['expense_added', 'expense_edited', 'member_joined'].includes(n.category)
      );
    }
    return list.filter((n) => n.category === filter);
  }, [notifications, filter]);

  const badgeCount = unreadNotificationCount || 0;

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        className="squircle-btn ts-3d-badge"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        style={{ position: 'relative' }}
      >
        <Bell size={18} />
        {badgeCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: 5,
              right: 6,
              minWidth: 17,
              height: 17,
              padding: '0 4px',
              borderRadius: 9999,
              background: 'var(--accent-terracotta)',
              color: '#FFFFFF',
              fontSize: '0.62rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {badgeCount > 99 ? '99+' : badgeCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Notification Center"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="ts-notification-popover"
          >
            <div
              style={{
                padding: '14px 16px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>Notifications</span>
                  {unreadNotificationCount > 0 && (
                    <span
                      style={{
                        background: 'var(--accent-terracotta-soft)',
                        color: 'var(--accent-terracotta)',
                        borderRadius: 9999,
                        padding: '2px 8px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                      }}
                    >
                      {unreadNotificationCount} unread
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                  In-app real-time updates &amp; reminders
                </div>
              </div>

              {unreadNotificationCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  style={{
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-canvas)',
                    borderRadius: 9999,
                    padding: '5px 10px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <CheckCheck size={13} />
                  Mark all read
                </button>
              )}
            </div>

            {/* Category Filters */}
            <div
              style={{
                padding: '8px 14px',
                display: 'flex',
                gap: 6,
                flexWrap: 'wrap',
                borderBottom: '1px solid var(--border-subtle)',
                background: 'rgba(10, 17, 30, 0.5)',
              }}
            >
              {[
                { key: 'all', label: 'All' },
                { key: 'payment_reminder', label: 'Reminders' },
                { key: 'settlement', label: 'Settlements' },
                { key: 'expense', label: 'Activity' },
                { key: 'budget_warning', label: 'Budgets' },
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  className={`pill-chip ${filter === pill.key ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: '0.71rem' }}
                  onClick={() => setFilter(pill.key)}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* List */}
            <div style={{ overflowY: 'auto', padding: 12, display: 'grid', gap: 9 }}>
              {filteredNotifications.length === 0 ? (
                <div
                  style={{
                    padding: '24px 14px',
                    textAlign: 'center',
                    color: 'var(--ink-muted)',
                    fontSize: '0.82rem',
                  }}
                >
                  No notifications in this view right now.
                </div>
              ) : (
                filteredNotifications.map((item) => {
                  const meta = CATEGORY_META[item.category] || CATEGORY_META.expense_added;
                  const CatIcon = meta.Icon;
                  const targetLink = item.metadata?.tripId
                    ? `/trips/${item.metadata.tripId}`
                    : '/settlements';

                  return (
                    <div
                      key={item._id}
                      className="ts-3d-card-subtle"
                      style={{
                        borderRadius: 14,
                        padding: '11px 12px',
                        background: item.read
                          ? 'rgba(18, 29, 46, 0.68)'
                          : 'rgba(26, 44, 72, 0.92)',
                        border: item.read
                          ? '1px solid var(--border-subtle)'
                          : '1px solid rgba(125, 211, 252, 0.34)',
                        display: 'grid',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            padding: '2px 8px',
                            borderRadius: 9999,
                            background: meta.bg,
                            color: meta.color,
                            fontSize: '0.68rem',
                            fontWeight: 700,
                          }}
                        >
                          <CatIcon size={11} />
                          {meta.label}
                        </span>
                        <span style={{ fontSize: '0.69rem', color: 'var(--ink-muted)' }}>
                          {formatTimeAgo(item.createdAt)}
                        </span>
                      </div>

                      <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--ink-primary)' }}>
                        {item.title}
                      </div>
                      <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                        {item.message}
                      </p>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 2 }}>
                        <Link
                          to={targetLink}
                          onClick={() => setOpen(false)}
                          style={{ fontSize: '0.72rem', fontWeight: 700, color: '#7DD3FC' }}
                        >
                          View details →
                        </Link>
                        {!item.read ? (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(item._id)}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#4FD1A5',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: 0,
                            }}
                          >
                            <Check size={12} />
                            Mark read
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.69rem', color: 'var(--ink-muted)' }}>Read</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div
              style={{
                padding: '10px 14px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'rgba(10, 17, 30, 0.7)',
              }}
            >
              <Link
                to="/settlements"
                onClick={() => setOpen(false)}
                style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-terracotta)' }}
              >
                Open Settlement Desk →
              </Link>
              <Link
                to="/profile"
                onClick={() => setOpen(false)}
                style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}
              >
                Alert Settings
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
