import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Printer } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { RouteConnector } from '../components/illustrations/TravelIllustrations';
import { EmptyState } from '../components/ui/StateViews';
import { useTrips } from '../context/TripContext';
import { formatPaise } from '../utils/currency';

export function TripSummaryPage() {
  const { tripId } = useParams();
  const { trips, computedByTrip, showToast } = useTrips();

  const trip = trips.find((t) => t.id === tripId);
  const computed = trip ? computedByTrip[trip.id] : null;

  if (!trip || !computed) {
    return (
      <AppShell title="Trip Summary">
        <EmptyState
          title="Trip summary unavailable"
          description="We could not find this trip in your active trips."
        />
      </AppShell>
    );
  }

  const shareText = [
    `Trip Split Summary — ${trip.title}${trip.location ? ` (${trip.location})` : ''}`,
    `Dates: ${trip.dateRange} | Travelers: ${trip.members.length} | Total Spent: ${formatPaise(computed.totalSpentPaise)}${
      trip.budgetPaise > 0 ? ` | Budget: ${formatPaise(trip.budgetPaise)}` : ''
    }`,
    '',
    'Member Balances:',
    ...computed.balances.map(
      (b) =>
        `- ${b.name}: Paid ${formatPaise(b.paidPaise || 0)}, Share ${formatPaise(b.sharePaise || 0)}, Net ${formatPaise(b.netPaise)}`
    ),
    '',
    'Minimum UPI Settlement Plan:',
    ...(computed.pendingTransfers.length === 0
      ? ['- Everyone is completely settled!']
      : computed.pendingTransfers.map(
          (t) =>
            `- ${t.fromMember.name} pays ${formatPaise(t.amountPaise)} to ${t.toMember.name} (${t.upiId})`
        )),
  ].join('\n');

  const copySummary = () => {
    navigator.clipboard?.writeText(shareText);
    showToast('Copied shareable trip summary!');
  };

  return (
    <AppShell
      title={
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.65rem, 2.7vw, 2.2rem)' }}>
          Shareable <strong>Trip Summary</strong>
        </h1>
      }
      subtitle={`${trip.title} · ${trip.dateRange}`}
      showStatePreview={false}
      headerActions={
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to={`/trips/${trip.id}`} className="squircle-btn" aria-label="Back to trip details">
            <ArrowLeft size={18} />
          </Link>
          <button
            type="button"
            onClick={() => window.print?.()}
            className="squircle-btn"
            aria-label="Print summary"
          >
            <Printer size={17} />
          </button>
          <button
            type="button"
            onClick={copySummary}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              border: 'none',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--btn-ink)',
              color: '#FFFFFF',
              padding: '10px 18px',
              fontWeight: 700,
              fontSize: '0.86rem',
            }}
          >
            <Copy size={15} />
            Copy Summary
          </button>
        </div>
      }
    >
      <div
        style={{
          background: 'var(--bg-sage)',
          borderRadius: 'var(--radius-xl)',
          padding: 20,
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div
          style={{
            background: 'var(--surface-white)',
            borderRadius: 'var(--radius-lg)',
            padding: 26,
            display: 'grid',
            gap: 22,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 className="editorial-heading" style={{ fontSize: '1.7rem', fontWeight: 700 }}>
                {trip.title}
              </h2>
              <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)', fontSize: '0.9rem' }}>
                {trip.location ? `${trip.location} · ` : ''}
                {trip.dateRange} · {trip.members.length} travelers · {computed.tripExpenses.length} expenses
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                Total Group Spend
              </div>
              <div
                className="tabular-nums"
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 700,
                  fontSize: '1.9rem',
                  color: 'var(--accent-terracotta)',
                }}
              >
                {formatPaise(computed.totalSpentPaise)}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <h3 className="editorial-heading" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
              Member Ledger Breakdown
            </h3>
            {computed.balances.map((b) => (
              <div
                key={b.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'var(--bg-canvas)',
                  fontSize: '0.88rem',
                }}
              >
                <span>
                  <strong>{b.name}</strong> (Paid {formatPaise(b.paidPaise || 0)} · Share {formatPaise(b.sharePaise || 0)})
                </span>
                <strong
                  className="tabular-nums"
                  style={{
                    color:
                      b.netPaise > 0
                        ? 'var(--accent-success)'
                        : b.netPaise < 0
                        ? 'var(--accent-danger)'
                        : 'var(--ink-muted)',
                  }}
                >
                  {b.netPaise > 0
                    ? `Gets ${formatPaise(b.netPaise)}`
                    : b.netPaise < 0
                    ? `Owes ${formatPaise(-b.netPaise)}`
                    : 'Settled'}
                </strong>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <h3 className="editorial-heading" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
              Minimum UPI Settlement Instructions
            </h3>
            {computed.pendingTransfers.length === 0 ? (
              <div style={{ color: 'var(--accent-success)', fontWeight: 700, fontSize: '0.92rem' }}>
                Everyone in this trip is completely settled!
              </div>
            ) : (
              computed.pendingTransfers.map((t) => (
                <div
                  key={t.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: '1px solid var(--border-subtle)',
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <RouteConnector
                    fromLabel={t.fromMember.name}
                    toLabel={`${t.toMember.name} · ${formatPaise(t.amountPaise)}`}
                  />
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    Recipient UPI: <strong>{t.upiId}</strong>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
