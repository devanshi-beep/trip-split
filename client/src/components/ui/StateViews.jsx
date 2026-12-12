import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { EmptyJournalIllustration } from '../illustrations/TravelIllustrations';

export function LoadingState({ rows = 3, label = 'Loading your travel journal...' }) {
  return (
    <div
      role="status"
      aria-label={label}
      style={{
        background: 'var(--surface-white)',
        borderRadius: 'var(--radius-xl)',
        padding: 28,
        boxShadow: 'var(--shadow-soft)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div className="ts-skeleton" style={{ width: '38%', height: 26 }} />
        <div className="ts-skeleton" style={{ width: 96, height: 32, borderRadius: 9999 }} />
      </div>
      <div style={{ display: 'grid', gap: 14 }}>
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            style={{
              display: 'grid',
              gridTemplateColumns: '64px 1fr 110px',
              gap: 14,
              alignItems: 'center',
            }}
          >
            <div className="ts-skeleton" style={{ height: 48, borderRadius: 14 }} />
            <div style={{ display: 'grid', gap: 8 }}>
              <div className="ts-skeleton" style={{ height: 16, width: '62%' }} />
              <div className="ts-skeleton" style={{ height: 12, width: '40%' }} />
            </div>
            <div className="ts-skeleton" style={{ height: 24, borderRadius: 9999 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title = 'Nothing logged here yet',
  description = 'Your travel ledger is clean and waiting for the first entry.',
  actionLabel,
  onAction,
}) {
  return (
    <div
      style={{
        background: 'var(--surface-white)',
        borderRadius: 'var(--radius-xl)',
        padding: '40px 24px',
        textAlign: 'center',
        boxShadow: 'var(--shadow-soft)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <EmptyJournalIllustration />
      <h3
        className="editorial-heading"
        style={{ fontSize: '1.35rem', marginTop: 14, marginBottom: 8 }}
      >
        {title}
      </h3>
      <p
        style={{
          color: 'var(--ink-secondary)',
          maxWidth: 400,
          margin: '0 auto 20px',
          fontSize: '0.94rem',
          lineHeight: 1.55,
        }}
      >
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          style={{
            background: 'var(--btn-ink)',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: 'var(--radius-pill)',
            padding: '11px 22px',
            fontWeight: 600,
            fontSize: '0.9rem',
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Could not sync travel data',
  description = 'Something interrupted the connection while loading this section. Please try again.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      style={{
        background: 'var(--accent-danger-soft)',
        borderRadius: 'var(--radius-xl)',
        padding: '32px 24px',
        textAlign: 'center',
        border: '1px solid rgba(198, 71, 50, 0.22)',
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 16,
          background: 'var(--surface-white)',
          color: 'var(--accent-danger)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 12,
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        <AlertCircle size={22} />
      </div>
      <h3
        className="editorial-heading"
        style={{ fontSize: '1.25rem', marginBottom: 6 }}
      >
        {title}
      </h3>
      <p
        style={{
          color: 'var(--ink-secondary)',
          maxWidth: 420,
          margin: '0 auto 18px',
          fontSize: '0.92rem',
          lineHeight: 1.5,
        }}
      >
        {description}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: 'var(--btn-ink)',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: 'var(--radius-pill)',
            padding: '10px 20px',
            fontWeight: 600,
            fontSize: '0.88rem',
          }}
        >
          <RefreshCw size={15} />
          Retry
        </button>
      )}
    </div>
  );
}

/**
 * Clean state-inspector pill bar so the user can verify Ready / Loading / Empty / Error UI states
 * across pages during Phase 1 frontend review.
 */
export function ViewStateBar({ viewState, onChange }) {
  const states = [
    { id: 'ready', label: 'Data' },
    { id: 'loading', label: 'Loading' },
    { id: 'empty', label: 'Empty' },
    { id: 'error', label: 'Error' },
  ];

  return (
    <div
      aria-label="UI state preview"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: 4,
        background: 'var(--surface-tint)',
        borderRadius: 9999,
        border: '1px solid var(--border-subtle)',
      }}
    >
      <span
        style={{
          fontSize: '0.74rem',
          fontWeight: 600,
          color: 'var(--ink-muted)',
          padding: '0 8px',
        }}
      >
        Preview:
      </span>
      {states.map((st) => {
        const active = viewState === st.id;
        return (
          <button
            key={st.id}
            type="button"
            onClick={() => onChange(st.id)}
            style={{
              border: 'none',
              borderRadius: 9999,
              padding: '5px 11px',
              fontSize: '0.75rem',
              fontWeight: 600,
              background: active ? 'var(--btn-ink)' : 'transparent',
              color: active ? '#FFFFFF' : 'var(--ink-secondary)',
              transition: 'all 0.15s ease',
            }}
          >
            {st.label}
          </button>
        );
      })}
    </div>
  );
}
