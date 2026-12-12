import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Compass,
  Home,
  LogOut,
  Map,
  Menu,
  Plus,
  Receipt,
  Settings,
  X,
} from 'lucide-react';
import { useTrips } from '../../context/TripContext';
import { AddExpenseModal } from '../expenses/AddExpenseModal';
import { ViewStateBar } from '../ui/StateViews';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/trips', label: 'My Trips', icon: Map },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/settlements', label: 'Settlements', icon: ArrowLeftRight },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/profile', label: 'Profile & Settings', icon: Settings },
];

export function AppShell({
  title,
  subtitle,
  children,
  showStatePreview = true,
  headerActions,
}) {
  const {
    user,
    globalMetrics,
    realtimeConnected,
    isPreviewMode,
    viewState,
    setViewState,
    openAddExpense,
    isAddExpenseOpen,
    closeAddExpense,
    defaultExpenseTripId,
    toast,
    logoutUser,
  } = useTrips();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="app-container">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(20,41,38,0.28)',
            zIndex: 55,
          }}
        />
      )}

      {/* Desktop + Slide-over Mobile Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`app-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Link
            to="/"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}
          >
            <span
              style={{
                width: 38,
                height: 38,
                borderRadius: 13,
                background: 'var(--btn-ink)',
                color: '#FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Compass size={20} />
            </span>
            <div>
              <div
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 700,
                  fontSize: '1.15rem',
                  lineHeight: 1.1,
                }}
              >
                Trip Split
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                Expense &amp; UPI Ledger
              </div>
            </div>
          </Link>

          {mobileMenuOpen && (
            <button
              type="button"
              className="squircle-btn"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Quick Add Expense CTA */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            openAddExpense();
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '13px 16px',
            borderRadius: 'var(--radius-pill)',
            border: 'none',
            background: 'var(--accent-terracotta)',
            color: '#FFFFFF',
            fontWeight: 700,
            fontSize: '0.9rem',
            boxShadow: '0 10px 22px rgba(217, 107, 67, 0.28)',
          }}
        >
          <Plus size={18} />
          Add Expense
        </button>

        {/* Live Collaboration Status Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            padding: '6px 11px',
            borderRadius: 9999,
            background: 'rgba(25, 40, 62, 0.78)',
            border: '1px solid var(--border-subtle)',
            fontSize: '0.73rem',
            fontWeight: 600,
            color: 'var(--ink-secondary)',
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: realtimeConnected
                ? 'var(--accent-success)'
                : isPreviewMode
                ? '#D99B26'
                : 'var(--ink-muted)',
            }}
          />
          <span>
            {realtimeConnected
              ? 'Live Socket.IO Sync'
              : isPreviewMode
              ? 'Local Preview Mode'
              : 'Sync Connected'}
          </span>
        </div>

        {/* Navigation Links */}
        <nav style={{ display: 'grid', gap: 6, flex: 1, alignContent: 'start' }}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '11px 14px',
                  borderRadius: 'var(--radius-md)',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: '0.92rem',
                  background: isActive ? 'var(--surface-white)' : 'transparent',
                  color: isActive ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                  boxShadow: isActive ? '0 8px 20px rgba(5,11,22,0.3)' : 'none',
                  transition: 'all 0.16s ease',
                })}
              >
                {({ isActive }) => (
                  <>
                    <span
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 10,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: isActive ? 'var(--accent-terracotta-soft)' : 'transparent',
                        color: isActive ? 'var(--accent-terracotta)' : 'var(--ink-secondary)',
                      }}
                    >
                      <Icon size={17} />
                    </span>
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.to === '/settlements' && (globalMetrics?.allPendingTransfers?.length || 0) > 0 && (
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 9999,
                          background: 'var(--accent-terracotta-soft)',
                          color: 'var(--accent-terracotta)',
                        }}
                      >
                        {globalMetrics.allPendingTransfers.length}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* User Footer Card */}
        <div
          style={{
            background: 'var(--surface-white)',
            borderRadius: 'var(--radius-lg)',
            padding: 12,
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <Link
            to="/profile"
            style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}
          >
            <span
              style={{
                width: 38,
                height: 38,
                borderRadius: 13,
                background: user.avatarColor,
                color: '#132033',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.85rem',
                flexShrink: 0,
              }}
            >
              {user.initials}
            </span>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user.name}
              </div>
              <div
                style={{
                  fontSize: '0.73rem',
                  color: 'var(--ink-muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user.upiId}
              </div>
            </div>
          </Link>
          <button
            type="button"
            title="Sign out"
            aria-label="Sign out"
            onClick={() => {
              logoutUser();
              navigate('/login');
            }}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--ink-muted)',
              padding: 6,
            }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <div className="app-main">
        <header
          style={{
            maxWidth: 1180,
            width: '100%',
            margin: '0 auto 24px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="squircle-btn mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>

            <div>
              {typeof title === 'string' ? (
                <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.55rem, 2.5vw, 2.1rem)' }}>
                  {title}
                </h1>
              ) : (
                title
              )}
              {subtitle && (
                <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            {showStatePreview && (
              <ViewStateBar viewState={viewState} onChange={setViewState} />
            )}
            {headerActions}
            <Link
              to="/settlements"
              className="squircle-btn"
              aria-label="Settlement notifications"
              style={{ position: 'relative' }}
            >
              <Bell size={18} />
              {(globalMetrics?.allPendingTransfers?.length || 0) > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 7,
                    minWidth: 16,
                    height: 16,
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
                  {globalMetrics.allPendingTransfers.length}
                </span>
              )}
            </Link>
            <Link
              to="/profile"
              aria-label="Open profile"
              style={{
                width: 42,
                height: 42,
                borderRadius: 14,
                background: user.avatarColor,
                color: '#132033',
                border: '2px solid var(--border-crisp)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.85rem',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              {user.initials}
            </Link>
          </div>
        </header>

        <main id="main-content" className="app-content">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Floating Bottom Bar (Pinterest Ref #2 Screen 1 inspired) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = location.pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-label={item.label}
              style={{
                width: 44,
                height: 40,
                borderRadius: 14,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: active ? 'var(--accent-terracotta-soft)' : 'transparent',
                color: active ? 'var(--accent-terracotta)' : 'var(--ink-muted)',
              }}
            >
              <Icon size={19} />
            </Link>
          );
        })}
        <button
          type="button"
          aria-label="Add expense"
          onClick={() => openAddExpense()}
          style={{
            width: 44,
            height: 40,
            borderRadius: 14,
            border: 'none',
            background: 'var(--btn-ink)',
            color: '#FFFFFF',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Plus size={19} />
        </button>
      </nav>

      {/* Global Add Expense Modal */}
      <AddExpenseModal
        isOpen={isAddExpenseOpen}
        onClose={closeAddExpense}
        initialTripId={defaultExpenseTripId}
      />

      {/* Floating Toast */}
      <div aria-live="polite" aria-atomic="true">
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              style={{
                position: 'fixed',
                bottom: 24,
                right: 24,
                zIndex: 90,
                background: 'var(--btn-ink)',
                color: '#FFFFFF',
                border: '1px solid var(--border-medium)',
                padding: '12px 18px',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.86rem',
                fontWeight: 600,
                boxShadow: 'var(--shadow-float)',
              }}
            >
              {toast.message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
