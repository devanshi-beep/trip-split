import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, MapPin, Star, Users } from 'lucide-react';
import { SmartImage } from '../ui/SmartImage';
import { resolveTripCoverImage } from '../../data/destinations';
import { formatPaise } from '../../utils/currency';

const THEME_BG = {
  mint: 'var(--bg-mint)',
  sage: 'var(--bg-sage)',
  slate: 'var(--bg-slate)',
  blush: 'var(--bg-blush)',
  apricot: 'var(--bg-apricot)',
};

const STATUS_BADGE = {
  active: { label: 'Active Trip', bg: 'rgba(79, 209, 165, 0.18)', color: '#4FD1A5' },
  settling: { label: 'Settling Up', bg: 'rgba(244, 193, 109, 0.18)', color: '#F4C16D' },
  settled: { label: 'All Settled', bg: 'rgba(143, 184, 224, 0.18)', color: '#B8D4F0' },
};

export function TripCard({ trip, totalSpentPaise = 0, userNetPaise = 0 }) {
  const bg = THEME_BG[trip.theme] || THEME_BG.mint;
  const statusInfo = STATUS_BADGE[trip.status] || STATUS_BADGE.active;
  const budgetPaise = Number(trip.budgetPaise || 0);
  const budgetPct = budgetPaise > 0 ? Math.round((totalSpentPaise / budgetPaise) * 100) : 0;
  const isOverBudget = budgetPaise > 0 && totalSpentPaise > budgetPaise;
  const isNearBudget = budgetPaise > 0 && !isOverBudget && budgetPct >= 80;

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      style={{
        background: bg,
        borderRadius: 'var(--radius-xl)',
        padding: 16,
        boxShadow: 'var(--shadow-card)',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        position: 'relative',
      }}
    >
      {/* Top Row: Location & Status */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.78rem',
            fontWeight: 600,
            color: 'var(--ink-primary)',
            background: 'rgba(15, 27, 46, 0.72)',
            border: '1px solid var(--border-subtle)',
            padding: '5px 10px',
            borderRadius: 9999,
          }}
        >
          <MapPin size={13} />
          {trip.location || 'Shared Trip'}
        </span>

        <span
          style={{
            fontSize: '0.74rem',
            fontWeight: 700,
            padding: '5px 10px',
            borderRadius: 9999,
            background: statusInfo.bg,
            color: statusInfo.color,
          }}
        >
          {statusInfo.label}
        </span>
      </div>

      {/* White-Framed Destination Photography */}
      <Link to={`/trips/${trip.id}`} style={{ display: 'block' }}>
        <div className="framed-illustration photo-zoom-container" style={{ position: 'relative' }}>
          <SmartImage
            src={resolveTripCoverImage(trip)}
            alt={trip.location ? `${trip.title} — ${trip.location}` : trip.title}
            fallbackVariant={trip.illustration}
            height={164}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(12,22,40,0.08) 0%, rgba(12,22,40,0) 48%, rgba(12,22,40,0.78) 100%)',
              pointerEvents: 'none',
            }}
          />
          <div
            className="glass-panel"
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              borderRadius: 9999,
              padding: '4px 10px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.76rem',
              fontWeight: 700,
              boxShadow: '0 4px 12px rgba(20,41,38,0.12)',
            }}
          >
            {trip.rating}
            <Star size={12} fill="#E5A93B" color="#E5A93B" />
          </div>
          {trip.category && (
            <span
              className="glass-dark"
              style={{
                position: 'absolute',
                bottom: 10,
                left: 10,
                borderRadius: 9999,
                padding: '3px 10px',
                fontSize: '0.72rem',
                fontWeight: 600,
                letterSpacing: '0.02em',
              }}
            >
              {trip.category}
            </span>
          )}
        </div>
      </Link>

      {/* Crisp White Bottom Info Sheet */}
      <Link
        to={`/trips/${trip.id}`}
        style={{
          background: 'var(--surface-white)',
          borderRadius: 'var(--radius-lg)',
          padding: '14px 16px',
          display: 'grid',
          gap: 10,
          boxShadow: '0 6px 18px rgba(20, 41, 38, 0.05)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <h3
              className="editorial-heading"
              style={{
                fontSize: '1.15rem',
                fontWeight: 700,
                marginBottom: 3,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {trip.title}
            </h3>
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
              {trip.subtitle}
            </p>
          </div>
          <span
            className="tabular-nums"
            style={{
              fontFamily: 'var(--font-serif)',
              fontWeight: 700,
              fontSize: '1.18rem',
              color: 'var(--accent-terracotta)',
              flexShrink: 0,
            }}
          >
            {formatPaise(totalSpentPaise)}
          </span>
        </div>

        {budgetPaise > 0 && (
          <div style={{ display: 'grid', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
              <span>Budget {formatPaise(budgetPaise)}</span>
              <span
                className="tabular-nums"
                style={{
                  fontWeight: 700,
                  color: isOverBudget
                    ? 'var(--accent-danger)'
                    : isNearBudget
                    ? '#9B6B16'
                    : 'var(--accent-success)',
                }}
              >
                {budgetPct}% used
              </span>
            </div>
            <div style={{ height: 5, borderRadius: 9999, background: 'rgba(20,41,38,0.08)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.min(budgetPct, 100)}%`,
                  height: '100%',
                  borderRadius: 9999,
                  background: isOverBudget
                    ? 'var(--accent-danger)'
                    : isNearBudget
                    ? '#D99B26'
                    : 'var(--accent-success)',
                }}
              />
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 8,
            borderTop: '1px solid var(--border-subtle)',
            gap: 8,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: '0.78rem',
              color: 'var(--ink-secondary)',
              fontWeight: 500,
            }}
          >
            <Calendar size={13} />
            {trip.dateRange}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              {trip.members.slice(0, 3).map((m, idx) => (
                <span
                  key={m.id}
                  title={m.name}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: m.color || '#FCEAD7',
                    color: '#132033',
                    border: '2px solid var(--surface-white)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    marginLeft: idx === 0 ? 0 : -7,
                  }}
                >
                  {m.initials}
                </span>
              ))}
              {trip.members.length > 3 && (
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: 'var(--btn-ink)',
                    color: '#FFFFFF',
                    border: '2px solid var(--surface-white)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    marginLeft: -7,
                  }}
                >
                  +{trip.members.length - 3}
                </span>
              )}
            </div>

            <span
              className="tabular-nums"
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                color:
                  userNetPaise > 0
                    ? 'var(--accent-success)'
                    : userNetPaise < 0
                    ? 'var(--accent-danger)'
                    : 'var(--ink-muted)',
              }}
            >
              {userNetPaise > 0
                ? `+${formatPaise(userNetPaise)}`
                : userNetPaise < 0
                ? formatPaise(userNetPaise)
                : 'Settled'}
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
