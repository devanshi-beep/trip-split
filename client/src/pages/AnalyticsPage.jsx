import React, { useMemo, useState } from 'react';
import { Copy, Sparkles } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { useTrips } from '../context/TripContext';
import { formatPaise } from '../utils/currency';

const CATEGORY_COLORS = {
  Stay: '#5E7C68',
  Food: '#D96B43',
  Transport: '#5C768D',
  Activities: '#E5A93B',
  Shopping: '#A074B8',
};

export function AnalyticsPage() {
  const {
    trips,
    expenses,
    computedByTrip,
    viewState,
    setViewState,
    simulateRefresh,
    showToast,
  } = useTrips();

  const [selectedTripId, setSelectedTripId] = useState('all');
  const [hoveredCategory, setHoveredCategory] = useState(null);

  const scopedTrips = useMemo(
    () => (selectedTripId === 'all' ? trips : trips.filter((t) => t.id === selectedTripId)),
    [trips, selectedTripId]
  );

  const scopedExpenses = useMemo(
    () =>
      selectedTripId === 'all'
        ? expenses
        : expenses.filter((e) => e.tripId === selectedTripId),
    [expenses, selectedTripId]
  );

  const totalSpentPaise = useMemo(
    () => scopedExpenses.reduce((acc, e) => acc + e.amountPaise, 0),
    [scopedExpenses]
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map();
    for (const exp of scopedExpenses) {
      const prev = map.get(exp.category) || { amountPaise: 0, count: 0 };
      prev.amountPaise += exp.amountPaise;
      prev.count += 1;
      map.set(exp.category, prev);
    }
    const entries = Array.from(map.entries()).map(([category, val]) => ({
      category,
      amountPaise: val.amountPaise,
      count: val.count,
      color: CATEGORY_COLORS[category] || '#D96B43',
    }));
    entries.sort((a, b) => b.amountPaise - a.amountPaise);
    return entries;
  }, [scopedExpenses]);

  const maxTripSpend = useMemo(() => {
    let max = 1;
    for (const t of scopedTrips) {
      const val = computedByTrip[t.id]?.totalSpentPaise || 0;
      if (val > max) max = val;
    }
    return max;
  }, [scopedTrips, computedByTrip]);

  const memberContributions = useMemo(() => {
    const agg = new Map();
    for (const trip of scopedTrips) {
      const comp = computedByTrip[trip.id];
      if (!comp) continue;
      for (const b of comp.balances) {
        const prev = agg.get(b.id) || {
          id: b.id,
          name: b.name,
          paidPaise: 0,
          sharePaise: 0,
        };
        prev.paidPaise += b.paidPaise || 0;
        prev.sharePaise += b.sharePaise || 0;
        agg.set(b.id, prev);
      }
    }
    return Array.from(agg.values()).sort((a, b) => b.paidPaise - a.paidPaise);
  }, [scopedTrips, computedByTrip]);

  const maxMemberAmount = useMemo(() => {
    let max = 1;
    for (const m of memberContributions) {
      max = Math.max(max, m.paidPaise, m.sharePaise);
    }
    return max;
  }, [memberContributions]);

  const dailyTrend = useMemo(() => {
    const map = new Map();
    for (const exp of scopedExpenses) {
      map.set(exp.date, (map.get(exp.date) || 0) + exp.amountPaise);
    }
    return Array.from(map.entries())
      .map(([date, amountPaise]) => ({ date, amountPaise }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);
  }, [scopedExpenses]);

  const maxDaySpend = useMemo(
    () => Math.max(1, ...dailyTrend.map((d) => d.amountPaise)),
    [dailyTrend]
  );

  // Interactive SVG Donut Ring geometry
  const donutSegments = useMemo(() => {
    const total = totalSpentPaise || 1;
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return categoryBreakdown.map((item) => {
      const fraction = item.amountPaise / total;
      const dash = fraction * circumference;
      const seg = {
        ...item,
        dashArray: `${dash} ${circumference - dash}`,
        dashOffset: -offset,
        percent: Math.round(fraction * 100),
      };
      offset += dash;
      return seg;
    });
  }, [categoryBreakdown, totalSpentPaise]);

  const insights = useMemo(() => {
    const list = [];
    if (donutSegments[0]) {
      list.push(
        `${donutSegments[0].category} accounts for ${donutSegments[0].percent}% (${formatPaise(donutSegments[0].amountPaise)}) across ${donutSegments[0].count} ${donutSegments[0].count === 1 ? 'expense' : 'expenses'}.`
      );
    }
    if (memberContributions[0] && totalSpentPaise > 0) {
      const top = memberContributions[0];
      const pct = Math.round((top.paidPaise / totalSpentPaise) * 100);
      list.push(
        `${top.name} fronted ${pct}% of group spend (${formatPaise(top.paidPaise)} vs ${formatPaise(top.sharePaise)} fair share).`
      );
    }
    const foreignCount = scopedExpenses.filter(
      (e) => e.originalCurrency && e.originalCurrency !== 'INR'
    ).length;
    if (foreignCount > 0) {
      list.push(
        `${foreignCount} foreign-currency ${foreignCount === 1 ? 'bill was' : 'bills were'} converted to exact INR paise at explicit rates.`
      );
    }
    return list;
  }, [donutSegments, memberContributions, scopedExpenses, totalSpentPaise]);

  const copySummaryText = () => {
    const lines = [
      `Trip Split Analytics Summary (${selectedTripId === 'all' ? 'All Trips' : scopedTrips[0]?.title || 'Trip'})`,
      `Total Spent: ${formatPaise(totalSpentPaise)} across ${scopedExpenses.length} expenses`,
      ...donutSegments.map(
        (s) => `- ${s.category}: ${formatPaise(s.amountPaise)} (${s.percent}%)`
      ),
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    showToast('Copied analytics summary!');
  };

  const activeSeg = donutSegments.find((s) => s.category === hoveredCategory);

  return (
    <AppShell
      title={
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.65rem, 2.7vw, 2.2rem)' }}>
          Travel <strong>Analytics</strong>
        </h1>
      }
      subtitle="Interactive category breakdown, spending trends, and trip insights."
      headerActions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select
            aria-label="Filter analytics by trip"
            className="ts-select"
            style={{ width: 'auto', flex: '1 1 150px', minWidth: 0, maxWidth: '100%', borderRadius: 9999, padding: '8px 14px' }}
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
            onClick={copySummaryText}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              border: '1px solid var(--border-medium)',
              background: 'var(--surface-white)',
              borderRadius: 'var(--radius-pill)',
              padding: '8px 14px',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            <Copy size={14} />
            Copy Summary
          </button>
        </div>
      }
    >
      {viewState === 'loading' && <LoadingState rows={4} />}
      {viewState === 'error' && <ErrorState onRetry={simulateRefresh} />}
      {viewState === 'empty' && (
        <EmptyState
          title="No analytics data yet"
          description="Log expenses across your trips to unlock spending insights."
          actionLabel="Show Analytics"
          onAction={() => setViewState('ready')}
        />
      )}

      {viewState === 'ready' && (
        <div style={{ display: 'grid', gap: 22 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              gap: 20,
            }}
          >
            {/* Interactive Category Donut Breakdown */}
            <section
              style={{
                background: 'var(--bg-blush)',
                borderRadius: 'var(--radius-xl)',
                padding: 18,
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div
                style={{
                  background: 'var(--surface-white)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 22,
                  display: 'grid',
                  gap: 18,
                }}
              >
                <h2 className="editorial-heading" style={{ fontSize: '1.3rem', fontWeight: 700 }}>
                  Spending by Category
                </h2>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 24 }}>
                  <svg width="150" height="150" viewBox="0 0 150 150" aria-label="Category spending donut chart">
                    <circle
                      cx="75"
                      cy="75"
                      r="58"
                      fill="none"
                      stroke="var(--bg-canvas)"
                      strokeWidth="18"
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.category}
                        cx="75"
                        cy="75"
                        r="58"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={hoveredCategory === seg.category ? '22' : '18'}
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        transform="rotate(-90 75 75)"
                        style={{ cursor: 'pointer', transition: 'stroke-width 0.15s ease' }}
                        onMouseEnter={() => setHoveredCategory(seg.category)}
                        onMouseLeave={() => setHoveredCategory(null)}
                      />
                    ))}
                    <text
                      x="75"
                      y="71"
                      textAnchor="middle"
                      fontSize="11"
                      fill="#8FA6C4"
                      fontWeight="600"
                    >
                      {activeSeg ? activeSeg.category : 'Total'}
                    </text>
                    <text
                      x="75"
                      y="89"
                      textAnchor="middle"
                      fontSize="14"
                      fill="#EEF4FB"
                      fontWeight="700"
                    >
                      {formatPaise(activeSeg ? activeSeg.amountPaise : totalSpentPaise, { compact: true })}
                    </text>
                  </svg>

                  <div style={{ flex: 1, minWidth: 160, display: 'grid', gap: 10 }}>
                    {donutSegments.map((seg) => (
                      <div
                        key={seg.category}
                        onMouseEnter={() => setHoveredCategory(seg.category)}
                        onMouseLeave={() => setHoveredCategory(null)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: '0.86rem',
                          padding: '4px 6px',
                          borderRadius: 8,
                          background:
                            hoveredCategory === seg.category ? 'var(--bg-canvas)' : 'transparent',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                          <span
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: '50%',
                              background: seg.color,
                            }}
                          />
                          {seg.category} ({seg.percent}%)
                        </span>
                        <span className="tabular-nums" style={{ fontWeight: 700 }}>
                          {formatPaise(seg.amountPaise)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Trip Spend Comparison Bars */}
            <section
              style={{
                background: 'var(--bg-sage)',
                borderRadius: 'var(--radius-xl)',
                padding: 18,
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div
                style={{
                  background: 'var(--surface-white)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 22,
                  display: 'grid',
                  gap: 16,
                  height: '100%',
                }}
              >
                <h2 className="editorial-heading" style={{ fontSize: '1.3rem', fontWeight: 700 }}>
                  Trip-by-Trip Spend
                </h2>

                <div style={{ display: 'grid', gap: 14 }}>
                  {scopedTrips.map((t) => {
                    const comp = computedByTrip[t.id];
                    const total = comp?.totalSpentPaise || 0;
                    const budget = Number(t.budgetPaise || 0);
                    const widthPct = Math.max(8, Math.round((total / maxTripSpend) * 100));
                    return (
                      <div key={t.id} style={{ display: 'grid', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', gap: 8 }}>
                          <span style={{ fontWeight: 700 }}>{t.title}</span>
                          <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--accent-terracotta)' }}>
                            {formatPaise(total)}
                            {budget > 0 && (
                              <span style={{ color: 'var(--ink-muted)', fontWeight: 500, fontSize: '0.76rem' }}>
                                {' '}
                                / {formatPaise(budget)} ({comp?.budgetUsedPercent || 0}%)
                              </span>
                            )}
                          </span>
                        </div>
                        <div
                          style={{
                            height: 12,
                            borderRadius: 9999,
                            background: 'var(--bg-canvas)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${widthPct}%`,
                              height: '100%',
                              borderRadius: 9999,
                              background:
                                budget > 0 && total > budget
                                  ? 'var(--accent-danger)'
                                  : 'var(--btn-ink)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Second Row: Member Contribution vs Share + Daily Spending Trend */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              gap: 20,
            }}
          >
            {/* Member Paid vs Fair Share */}
            <section
              style={{
                background: 'var(--bg-slate)',
                borderRadius: 'var(--radius-xl)',
                padding: 18,
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div style={{ background: 'var(--surface-white)', borderRadius: 'var(--radius-lg)', padding: 22, display: 'grid', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <h2 className="editorial-heading" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Paid vs. Fair Share
                  </h2>
                  <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    Dark = Paid · Coral = Share
                  </span>
                </div>

                {memberContributions.map((m) => (
                  <div key={m.id} style={{ display: 'grid', gap: 5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                      <strong>{m.name}</strong>
                      <span className="tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                        {formatPaise(m.paidPaise)} / {formatPaise(m.sharePaise)}
                      </span>
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <div style={{ height: 7, borderRadius: 9999, background: 'var(--bg-canvas)' }}>
                        <div
                          style={{
                            width: `${Math.round((m.paidPaise / maxMemberAmount) * 100)}%`,
                            height: '100%',
                            borderRadius: 9999,
                            background: 'var(--btn-ink)',
                          }}
                        />
                      </div>
                      <div style={{ height: 7, borderRadius: 9999, background: 'var(--bg-canvas)' }}>
                        <div
                          style={{
                            width: `${Math.round((m.sharePaise / maxMemberAmount) * 100)}%`,
                            height: '100%',
                            borderRadius: 9999,
                            background: 'var(--accent-terracotta)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Daily Spend Bar Chart + Smart Insights */}
            <section
              style={{
                background: 'var(--bg-mint)',
                borderRadius: 'var(--radius-xl)',
                padding: 18,
                boxShadow: 'var(--shadow-soft)',
                display: 'grid',
                gap: 14,
              }}
            >
              <div style={{ background: 'var(--surface-white)', borderRadius: 'var(--radius-lg)', padding: 22, display: 'grid', gap: 14 }}>
                <h2 className="editorial-heading" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  Daily Spend Trend
                </h2>

                {dailyTrend.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                    No dated expenses yet.
                  </p>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 110, paddingTop: 10 }}>
                    {dailyTrend.map((d) => {
                      const heightPct = Math.max(12, Math.round((d.amountPaise / maxDaySpend) * 100));
                      return (
                        <div
                          key={d.date}
                          title={`${d.date}: ${formatPaise(d.amountPaise)}`}
                          style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 5,
                            height: '100%',
                            justifyContent: 'flex-end',
                          }}
                        >
                          <div
                            style={{
                              width: '100%',
                              maxWidth: 34,
                              height: `${heightPct}%`,
                              borderRadius: '10px 10px 4px 4px',
                              background: 'var(--accent-terracotta)',
                            }}
                          />
                          <span style={{ fontSize: '0.67rem', color: 'var(--ink-muted)' }}>
                            {d.date.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {insights.length > 0 && (
                  <div
                    style={{
                      borderTop: '1px dashed var(--border-medium)',
                      paddingTop: 12,
                      display: 'grid',
                      gap: 7,
                    }}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent-terracotta)' }}>
                      <Sparkles size={14} />
                      Spending Insights
                    </div>
                    {insights.map((line, i) => (
                      <div key={i} style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                        • {line}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Split Mode Summary */}
          <section
            style={{
              background: 'var(--surface-white)',
              borderRadius: 'var(--radius-xl)',
              padding: 22,
              boxShadow: 'var(--shadow-soft)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
              gap: 16,
            }}
          >
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                Total Logged Expenses
              </div>
              <div className="editorial-heading" style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 4 }}>
                {scopedExpenses.length}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                Equal Splits
              </div>
              <div className="editorial-heading" style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 4 }}>
                {scopedExpenses.filter((e) => e.splitMode === 'equal').length}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                Custom Splits
              </div>
              <div className="editorial-heading" style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 4 }}>
                {scopedExpenses.filter((e) => e.splitMode === 'custom').length}
              </div>
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
