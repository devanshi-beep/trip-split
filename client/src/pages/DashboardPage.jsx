import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Compass,
  Landmark,
  Mountain,
  Plus,
  Receipt,
  RefreshCw,
  Sparkles,
  Trees,
  Umbrella,
  Wallet,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { TripCard } from '../components/trips/TripCard';
import { ExpenseTimelineRow } from '../components/expenses/ExpenseTimelineRow';
import { RouteConnector } from '../components/illustrations/TravelIllustrations';
import { SmartImage } from '../components/ui/SmartImage';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { HERO_MEDIA } from '../data/destinations';
import { useTrips } from '../context/TripContext';
import { aiApi, extractApiErrorMessage } from '../services/api';
import { formatPaise } from '../utils/currency';

const CATEGORY_FILTERS = [
  { id: 'All', label: 'All Trips', Icon: Sparkles },
  { id: 'Mountains', label: 'Mountains', Icon: Mountain },
  { id: 'Forests', label: 'Forests', Icon: Trees },
  { id: 'Coastal', label: 'Coastal', Icon: Umbrella },
  { id: 'Heritage', label: 'Heritage', Icon: Landmark },
];

export function DashboardPage() {
  const {
    user,
    isAuthenticated,
    trips,
    expenses,
    completedSettlements,
    computedByTrip,
    globalMetrics,
    viewState,
    setViewState,
    isPreviewMode,
    openAddExpense,
    simulateRefresh,
  } = useTrips();

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [aiTripId, setAiTripId] = useState('');
  const [aiInsights, setAiInsights] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFetchError, setAiFetchError] = useState('');
  const [aiRefreshKey, setAiRefreshKey] = useState(0);

  useEffect(() => {
    if (trips.length === 0) {
      setAiTripId('');
      return;
    }
    if (!aiTripId || !trips.some((t) => t.id === aiTripId)) {
      setAiTripId(trips[0].id);
    }
  }, [trips, aiTripId]);

  useEffect(() => {
    let active = true;
    if (
      !aiTripId ||
      isPreviewMode ||
      !isAuthenticated ||
      viewState !== 'ready' ||
      typeof aiApi?.getInsights !== 'function'
    ) {
      return undefined;
    }
    setAiLoading(true);
    setAiFetchError('');
    aiApi
      .getInsights(aiTripId)
      .then((data) => {
        if (!active) return;
        setAiInsights(data);
      })
      .catch((err) => {
        if (!active) return;
        setAiFetchError(
          extractApiErrorMessage(err, 'TripMate AI insights are temporarily unavailable.')
        );
      })
      .finally(() => {
        if (active) setAiLoading(false);
      });
    return () => {
      active = false;
    };
  }, [aiTripId, isPreviewMode, isAuthenticated, viewState, aiRefreshKey]);

  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      const catOk = selectedCategory === 'All' || t.category === selectedCategory;
      const statusOk =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? t.status !== 'settled' : t.status === 'settled');
      return catOk && statusOk;
    });
  }, [trips, selectedCategory, statusFilter]);

  const recentExpenses = useMemo(() => expenses.slice(0, 4), [expenses]);
  const tripMap = useMemo(() => new Map(trips.map((t) => [t.id, t])), [trips]);

  const recentActivity = useMemo(() => {
    const items = [];
    for (const exp of expenses.slice(0, 5)) {
      const trip = tripMap.get(exp.tripId);
      const payer = trip?.members?.find((m) => m.id === exp.paidBy);
      items.push({
        id: `exp-${exp.id}`,
        type: 'expense',
        date: exp.date || '',
        title: `${payer ? payer.name.split(' ')[0] : 'Member'} paid ${formatPaise(exp.amountPaise)} for ${exp.title}`,
        sub: `${trip?.title || 'Trip'} · ${exp.category}`,
        initials: payer?.initials || 'TS',
        bg: payer?.color || '#FCEAD7',
      });
    }
    for (const s of completedSettlements.slice(0, 4)) {
      const trip = tripMap.get(s.tripId);
      items.push({
        id: `settle-${s.id}`,
        type: 'settlement',
        date: s.completedAt || '',
        title: `${s.fromName?.split(' ')[0] || 'Member'} settled ${formatPaise(s.amountPaise)} with ${s.toName?.split(' ')[0] || 'Member'}`,
        sub: `${trip?.title || s.tripTitle || 'Trip'} · UPI ${s.upiRef || 'Confirmed'}`,
        initials: '✓',
        bg: 'rgba(52, 211, 153, 0.18)',
      });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  }, [expenses, completedSettlements, tripMap]);
  const categoryBreakdown = useMemo(() => {
    const totals = {};
    let grand = 0;
    for (const exp of expenses) {
      const cat = exp.category || 'Other';
      totals[cat] = (totals[cat] || 0) + (exp.amountPaise || 0);
      grand += exp.amountPaise || 0;
    }
    const palette = [
      'var(--accent-terracotta)',
      'var(--accent-success)',
      '#60A5FA',
      '#F4C16D',
      '#A78BFA',
    ];
    return Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, amountPaise], idx) => ({
        name,
        amountPaise,
        pct: grand > 0 ? Math.round((amountPaise / grand) * 100) : 0,
        color: palette[idx % palette.length],
      }));
  }, [expenses]);

  return (
    <AppShell
      title={
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.65rem, 2.7vw, 2.25rem)' }}>
          Let&apos;s travel <strong>{user?.firstName || 'Traveler'}</strong>
        </h1>
      }
      subtitle="Here is your live travel expense & UPI settlement snapshot."
      headerActions={
        <button
          type="button"
          onClick={() => openAddExpense()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            border: 'none',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--btn-ink)',
            color: '#FFFFFF',
            padding: '10px 18px',
            fontWeight: 600,
            fontSize: '0.86rem',
          }}
        >
          <Plus size={16} />
          Log Expense
        </button>
      }
    >
      {viewState === 'loading' && <LoadingState rows={4} />}
      {viewState === 'error' && <ErrorState onRetry={simulateRefresh} />}
      {viewState === 'empty' && (
        <EmptyState
          title="Your travel journal is empty"
          description="Create your first group trip or log a shared expense to see balances and settlements."
          actionLabel={isPreviewMode ? 'Restore Demo Trips' : 'Create Your First Trip'}
          onAction={() => (isPreviewMode ? setViewState('ready') : openAddExpense())}
        />
      )}

      {viewState === 'ready' && (
        <div style={{ display: 'grid', gap: 26 }}>
          {/* Immersive Welcome Destination Banner */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            style={{
              position: 'relative',
              borderRadius: 'var(--radius-xl)',
              overflow: 'hidden',
              minHeight: 204,
              boxShadow: 'var(--shadow-float)',
            }}
          >
            <div style={{ position: 'absolute', inset: 0 }}>
              <SmartImage
                src={HERO_MEDIA.dashboardBanner}
                alt="Scenic mountain lake travel landscape"
                fallbackVariant="mountains"
                height={240}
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
                  'linear-gradient(105deg, rgba(11, 21, 38, 0.90) 0%, rgba(19, 36, 62, 0.72) 54%, rgba(28, 49, 82, 0.42) 100%)',
              }}
            />
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                padding: 'clamp(20px, 3vw, 30px)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 20,
                color: '#FFFFFF',
                minHeight: 204,
              }}
            >
              <div style={{ maxWidth: 560, display: 'grid', gap: 10 }}>
                <span
                  className="glass-dark"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    width: 'fit-content',
                    borderRadius: 9999,
                    padding: '5px 12px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                  }}
                >
                  <Compass size={13} />
                  {globalMetrics.activeTripsCount} Active · {globalMetrics.completedTripsCount} Completed Trips
                </span>
                <h2
                  className="editorial-heading"
                  style={{ fontSize: 'clamp(1.45rem, 2.5vw, 2rem)', color: '#FFFFFF', fontWeight: 700 }}
                >
                  Every shared trip, balanced to the last paise.
                </h2>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'rgba(255,255,255,0.84)', lineHeight: 1.55 }}>
                  Track group budgets, split shared expenses equally or custom, and settle dues via instant UPI handoff.
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <Link
                  to="/trips"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    background: 'var(--accent-terracotta)',
                    color: '#FFFFFF',
                    borderRadius: 'var(--radius-pill)',
                    padding: '11px 18px',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    boxShadow: '0 8px 20px rgba(217, 107, 67, 0.35)',
                  }}
                >
                  <Plus size={15} />
                  Create Trip
                </Link>
                <Link
                  to="/analytics"
                  className="glass-dark"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    borderRadius: 'var(--radius-pill)',
                    padding: '11px 18px',
                    fontWeight: 600,
                    fontSize: '0.86rem',
                  }}
                >
                  <BarChart3 size={15} />
                  Expense Charts
                </Link>
              </div>
            </div>
          </motion.section>

          {/* Animated Summary Metric Cards */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
              gap: 16,
            }}
          >
            {[
              {
                label: 'Total Group Spend',
                rawValue: globalMetrics.totalSpentPaise,
                formatter: formatPaise,
                sub: `Across ${trips.length} trips`,
                bg: 'var(--bg-blush)',
                valColor: 'var(--ink-primary)',
              },
              {
                label: 'Owed to You',
                rawValue: globalMetrics.totalOwedToUserPaise,
                formatter: formatPaise,
                sub: 'Net positive credits',
                bg: 'var(--bg-mint)',
                valColor: 'var(--accent-success)',
              },
              {
                label: 'You Owe',
                rawValue: globalMetrics.totalUserOwesPaise,
                formatter: formatPaise,
                sub: 'Ready for UPI payout',
                bg: 'var(--bg-apricot)',
                valColor: 'var(--accent-terracotta)',
              },
              {
                label: 'Pending Transfers',
                rawValue: globalMetrics.allPendingTransfers.length,
                formatter: (n) => String(n),
                sub: 'Minimum-cash-flow plan',
                bg: 'var(--bg-slate)',
                valColor: 'var(--ink-primary)',
              },
            ].map((stat, idx) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                whileHover={{ y: -3 }}
                style={{
                  background: stat.bg,
                  borderRadius: 'var(--radius-xl)',
                  padding: 14,
                  boxShadow: 'var(--shadow-soft)',
                }}
              >
                <div
                  style={{
                    background: 'var(--surface-white)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '16px 18px',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                    {stat.label}
                  </div>
                  <div
                    className="tabular-nums"
                    style={{
                      fontFamily: 'var(--font-serif)',
                      fontWeight: 700,
                      fontSize: '1.75rem',
                      color: stat.valColor,
                      margin: '6px 0 4px',
                    }}
                  >
                    <AnimatedCounter value={stat.rawValue} formatter={stat.formatter} />
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                    {stat.sub}
                  </div>
                </div>
              </motion.div>
            ))}
          </section>

          {/* Group Budget Overview & Remaining Budget */}
          <section
            style={{
              background: 'var(--surface-white)',
              borderRadius: 'var(--radius-xl)',
              padding: 20,
              boxShadow: 'var(--shadow-soft)',
              border: '1px solid var(--border-subtle)',
              display: 'grid',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 13,
                    background: 'var(--bg-mint)',
                    color: 'var(--ink-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Wallet size={19} />
                </span>
                <div>
                  <h2 className="editorial-heading" style={{ fontSize: '1.22rem', fontWeight: 700 }}>
                    Group Budget Overview
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                    Shared spending progress across your budgeted trips
                  </p>
                </div>
              </div>

              {globalMetrics.totalBudgetPaise > 0 ? (
                <span
                  className="pill-chip"
                  style={{
                    background:
                      globalMetrics.remainingBudgetPaise < 0
                        ? 'var(--accent-danger-soft)'
                        : globalMetrics.budgetUsedPercent >= 80
                        ? 'rgba(244, 193, 109, 0.18)'
                        : 'rgba(79, 209, 165, 0.18)',
                    color:
                      globalMetrics.remainingBudgetPaise < 0
                        ? 'var(--accent-danger)'
                        : globalMetrics.budgetUsedPercent >= 80
                        ? '#F4C16D'
                        : '#4FD1A5',
                    borderColor: 'transparent',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                  }}
                >
                  {globalMetrics.remainingBudgetPaise < 0 ? (
                    <>
                      <AlertTriangle size={14} />
                      Over budget by {formatPaise(Math.abs(globalMetrics.remainingBudgetPaise))}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} />
                      Remaining Budget: {formatPaise(globalMetrics.remainingBudgetPaise)}
                    </>
                  )}
                </span>
              ) : (
                <Link
                  to="/trips"
                  style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent-terracotta)' }}
                >
                  Set trip budgets →
                </Link>
              )}
            </div>

            {globalMetrics.totalBudgetPaise > 0 && (
              <div style={{ display: 'grid', gap: 8 }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: 10,
                    fontSize: '0.84rem',
                  }}
                >
                  <span>
                    Total Group Budget:{' '}
                    <strong className="tabular-nums">{formatPaise(globalMetrics.totalBudgetPaise)}</strong>
                  </span>
                  <span>
                    Spent:{' '}
                    <strong className="tabular-nums">{formatPaise(globalMetrics.budgetedSpentPaise)}</strong> (
                    <strong>{globalMetrics.budgetUsedPercent}%</strong> used)
                  </span>
                </div>
                <div style={{ height: 9, borderRadius: 9999, background: 'rgba(20,41,38,0.08)', overflow: 'hidden' }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(globalMetrics.budgetUsedPercent, 100)}%` }}
                    transition={{ duration: 0.6 }}
                    style={{
                      height: '100%',
                      borderRadius: 9999,
                      background:
                        globalMetrics.remainingBudgetPaise < 0
                          ? 'var(--accent-danger)'
                          : globalMetrics.budgetUsedPercent >= 80
                          ? '#D99B26'
                          : 'var(--accent-success)',
                    }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Active vs Completed Trips + Category Chips */}
          <section style={{ display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[
                  { id: 'all', label: `All (${trips.length})` },
                  { id: 'active', label: `Active Trips (${globalMetrics.activeTripsCount})` },
                  { id: 'completed', label: `Completed Trips (${globalMetrics.completedTripsCount})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`pill-chip ${statusFilter === tab.id ? 'active' : ''}`}
                    onClick={() => setStatusFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                {CATEGORY_FILTERS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={`pill-chip ${selectedCategory === id ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(id)}
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                ))}

                <Link
                  to="/trips"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    color: 'var(--accent-terracotta)',
                    marginLeft: 6,
                  }}
                >
                  View all trips
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>

            {filteredTrips.length === 0 ? (
              <EmptyState
                title={`No ${selectedCategory} trips yet`}
                description="Switch category or create a new trip in this destination style."
                actionLabel="Show All Trips"
                onAction={() => setSelectedCategory('All')}
              />
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 265px), 1fr))',
                  gap: 18,
                }}
              >
                {filteredTrips.map((trip) => {
                  const comp = computedByTrip[trip.id];
                  return (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      totalSpentPaise={comp?.totalSpentPaise || 0}
                      userNetPaise={comp?.userNetPaise || 0}
                    />
                  );
                })}
              </div>
            )}
          </section>

          {/* Bottom Split: Recent Expenses Timeline + Pending Settlements */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              gap: 22,
              alignItems: 'start',
            }}
          >
            {/* Timeline Expenses */}
            <div
              style={{
                background: 'var(--bg-sage)',
                borderRadius: 'var(--radius-xl)',
                padding: 20,
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h2 className="editorial-heading" style={{ fontSize: '1.3rem', fontWeight: 700 }}>
                  Recent Timeline
                </h2>
                <Link to="/expenses" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                  All expenses →
                </Link>
              </div>
              <div style={{ display: 'grid', gap: 12 }}>
                {recentExpenses.length === 0 ? (
                  <div
                    style={{
                      background: 'var(--surface-white)',
                      borderRadius: 'var(--radius-md)',
                      padding: 20,
                      textAlign: 'center',
                      fontSize: '0.88rem',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    No expenses recorded yet. Click <strong>Log Expense</strong> to get started.
                  </div>
                ) : (
                  recentExpenses.map((exp) => {
                    const trip = tripMap.get(exp.tripId);
                    return (
                      <ExpenseTimelineRow
                        key={exp.id}
                        expense={exp}
                        members={trip?.members || []}
                        tripTitle={trip?.title}
                      />
                    );
                  })
                )}
              </div>
            </div>

            {/* Minimum Settlement Preview */}
            <div
              style={{
                background: 'var(--bg-slate)',
                borderRadius: 'var(--radius-xl)',
                padding: 20,
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h2 className="editorial-heading" style={{ fontSize: '1.3rem', fontWeight: 700 }}>
                  Settlement Queue
                </h2>
                <Link to="/settlements" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                  Settle via UPI →
                </Link>
              </div>

              <div style={{ display: 'grid', gap: 10 }}>
                {globalMetrics.allPendingTransfers.slice(0, 4).map((t) => (
                  <div
                    key={t.id}
                    style={{
                      background: 'var(--surface-white)',
                      borderRadius: 'var(--radius-md)',
                      padding: '13px 15px',
                      display: 'grid',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                      <span>{t.tripTitle}</span>
                      <span>{t.upiId}</span>
                    </div>
                    <RouteConnector
                      fromLabel={t.fromMember.name.split(' ')[0]}
                      toLabel={`${t.toMember.name.split(' ')[0]} · ${formatPaise(t.amountPaise)}`}
                    />
                  </div>
                ))}

                {globalMetrics.allPendingTransfers.length === 0 && (
                  <div
                    style={{
                      background: 'var(--surface-white)',
                      borderRadius: 'var(--radius-md)',
                      padding: 20,
                      textAlign: 'center',
                      fontSize: '0.9rem',
                      color: 'var(--accent-success)',
                      fontWeight: 600,
                    }}
                  >
                    Every trip is completely settled!
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Compact TripMate AI Insights & Budget Advisor */}
          {trips.length > 0 && (
            <section
              aria-label="TripMate AI Insights"
              style={{
                background: 'var(--surface-white)',
                borderRadius: 'var(--radius-xl)',
                padding: 20,
                boxShadow: 'var(--shadow-soft)',
                border: '1px solid var(--border-medium)',
                display: 'grid',
                gap: 14,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 12,
                      background: 'var(--btn-ink)',
                      color: '#FFFFFF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Bot size={18} />
                  </span>
                  <div>
                    <h2 className="editorial-heading" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      TripMate AI Insights
                    </h2>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                      Free-tier AI spending observations &amp; budget warnings anchored to your ledger
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {trips.length > 1 && (
                    <select
                      aria-label="Select trip for AI dashboard insights"
                      className="ts-select"
                      style={{ width: 'auto', minWidth: 160, borderRadius: 9999 }}
                      value={aiTripId}
                      onChange={(e) => setAiTripId(e.target.value)}
                    >
                      {trips.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setAiRefreshKey((k) => k + 1)}
                    disabled={aiLoading || isPreviewMode}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--surface-soft)',
                      color: 'var(--ink-secondary)',
                      borderRadius: 9999,
                      padding: '7px 12px',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <RefreshCw size={12} />
                    {aiLoading ? 'Analyzing...' : 'Refresh'}
                  </button>
                  <Link
                    to={aiTripId ? `/assistant?tripId=${aiTripId}` : '/assistant'}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      borderRadius: 'var(--radius-pill)',
                      background: 'var(--accent-terracotta)',
                      color: '#FFFFFF',
                      padding: '8px 14px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                    }}
                  >
                    Open TripMate AI
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>

              {(aiFetchError || aiInsights?.aiError) && (
                <div
                  style={{
                    background: 'var(--accent-gold-soft)',
                    color: 'var(--accent-gold)',
                    borderRadius: 12,
                    padding: '9px 13px',
                    fontSize: '0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <span>{aiFetchError || aiInsights.aiError}</span>
                  <button
                    type="button"
                    onClick={() => setAiRefreshKey((k) => k + 1)}
                    style={{
                      border: 'none',
                      background: 'var(--surface-white)',
                      color: 'var(--ink-primary)',
                      borderRadius: 9999,
                      padding: '4px 10px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                    }}
                  >
                    Retry
                  </button>
                </div>
              )}

              {aiInsights?.advisor ? (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                    gap: 12,
                  }}
                >
                  <div style={{ background: 'var(--surface-soft)', borderRadius: 14, padding: 14, display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--accent-terracotta)' }}>
                      SPENDING SNAPSHOT
                    </div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                      {aiInsights.advisor.headline}
                    </div>
                    {aiInsights.advisor.spendingInsights?.[0] && (
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                        {aiInsights.advisor.spendingInsights[0]}
                      </div>
                    )}
                  </div>
                  <div style={{ background: 'var(--surface-soft)', borderRadius: 14, padding: 14, display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--accent-success)' }}>
                      BUDGET &amp; SETTLEMENTS
                    </div>
                    <div style={{ fontSize: '0.81rem', color: 'var(--ink-primary)' }}>
                      {aiInsights.advisor.budgetAdvice || 'No budget warning triggered.'}
                    </div>
                    {aiInsights.advisor.settlementHighlight && (
                      <div style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)' }}>
                        {aiInsights.advisor.settlementHighlight}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                  {isPreviewMode
                    ? 'Sign in to unlock live TripMate AI spending analysis, budget warnings, and settlement explanations.'
                    : aiLoading
                    ? 'Analyzing your trip ledger...'
                    : 'Click Open TripMate AI to chat with your trip expenses, budgets, and minimum settlement plan.'}
                </div>
              )}
            </section>
          )}

          {/* Interactive Spend Breakdown & Recent Group Activity */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              gap: 22,
              alignItems: 'start',
            }}
          >
            {/* Category Chart Card */}
            <div
              style={{
                background: 'var(--surface-white)',
                borderRadius: 'var(--radius-xl)',
                padding: 22,
                boxShadow: 'var(--shadow-soft)',
                border: '1px solid var(--border-subtle)',
                display: 'grid',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 className="editorial-heading" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Spending by Category
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                    Breakdown across all logged travel expenses
                  </p>
                </div>
                <Link
                  to="/analytics"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: 'var(--accent-terracotta)',
                  }}
                >
                  Open full charts
                  <ArrowRight size={14} />
                </Link>
              </div>

              {categoryBreakdown.length === 0 ? (
                <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', padding: '12px 0' }}>
                  No category spending recorded yet.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {categoryBreakdown.map((item) => (
                    <Link
                      key={item.name}
                      to="/analytics"
                      style={{
                        background: 'var(--bg-canvas)',
                        borderRadius: 'var(--radius-lg)',
                        padding: '12px 14px',
                        display: 'grid',
                        gap: 7,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem' }}>
                        <strong style={{ color: 'var(--ink-primary)' }}>{item.name}</strong>
                        <span className="tabular-nums" style={{ fontWeight: 700, color: item.color }}>
                          {formatPaise(item.amountPaise)} · {item.pct}%
                        </span>
                      </div>
                      <div style={{ height: 7, background: 'rgba(20,41,38,0.08)', borderRadius: 9999, overflow: 'hidden' }}>
                        <motion.div
                          initial={{ width: 0 }}
                          whileInView={{ width: `${Math.max(item.pct, 6)}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.55 }}
                          style={{ height: '100%', background: item.color, borderRadius: 9999 }}
                        />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Group Activity Feed */}
            <div
              style={{
                background: 'var(--bg-blush)',
                borderRadius: 'var(--radius-xl)',
                padding: 22,
                boxShadow: 'var(--shadow-soft)',
                display: 'grid',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 className="editorial-heading" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  Recent Group Activity
                </h2>
                <Receipt size={18} color="var(--accent-terracotta)" />
              </div>

              {recentActivity.length === 0 ? (
                <div
                  style={{
                    background: 'var(--surface-white)',
                    borderRadius: 'var(--radius-md)',
                    padding: 18,
                    fontSize: '0.86rem',
                    color: 'var(--ink-muted)',
                  }}
                >
                  Recent expenses and settlements will appear here.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {recentActivity.map((act) => (
                    <div
                      key={act.id}
                      style={{
                        background: 'var(--surface-white)',
                        borderRadius: 'var(--radius-md)',
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <span
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 11,
                          background: act.bg,
                          color: act.type === 'settlement' ? '#34D399' : '#0F172A',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          flexShrink: 0,
                        }}
                      >
                        {act.initials}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                          {act.title}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                          {act.sub} · {act.date}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
