import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    const rawMsg = error?.message || 'An unexpected interface error occurred.';
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk [\d]+ failed/i.test(
        rawMsg
      );
    return {
      hasError: true,
      isChunkError,
      errorMessage: isChunkError
        ? 'A newer version of Trip Split was deployed. Reload the page to continue seamlessly.'
        : rawMsg,
    };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            minHeight: '100vh',
            background: 'var(--bg-canvas)',
            color: 'var(--ink-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <div
            style={{
              maxWidth: 480,
              width: '100%',
              background: 'var(--surface-white)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-xl)',
              padding: 28,
              display: 'grid',
              gap: 14,
              textAlign: 'center',
              boxShadow: 'var(--shadow-float)',
            }}
          >
            <h1 className="editorial-heading" style={{ fontSize: '1.6rem', margin: 0 }}>
              Something went wrong
            </h1>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              {this.state.errorMessage}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  const wasChunk = this.state.isChunkError;
                  this.setState({ hasError: false, isChunkError: false, errorMessage: '' });
                  if (wasChunk) {
                    window.location.reload();
                  } else {
                    window.location.assign('/dashboard');
                  }
                }}
                style={{
                  border: 'none',
                  borderRadius: 'var(--radius-pill)',
                  padding: '11px 20px',
                  background: 'var(--btn-ink)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                }}
              >
                Reload Dashboard
              </button>
              <a
                href="/"
                style={{
                  border: '1px solid var(--border-medium)',
                  borderRadius: 'var(--radius-pill)',
                  padding: '11px 20px',
                  fontWeight: 600,
                }}
              >
                Back to Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
