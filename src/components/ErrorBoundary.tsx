import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  handleReset = () => {
    window.location.hash = '';
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main
          style={{
            minHeight: '100dvh',
            display: 'grid',
            placeItems: 'center',
            padding: '24px',
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: '460px',
              padding: '28px',
              borderRadius: '14px',
              border: '1px solid var(--border-subtle, #e2e8f0)',
              background: 'var(--bg-surface, #f8fafc)',
              textAlign: 'center',
            }}
          >
            <h1 style={{ margin: '0 0 10px', fontSize: '1.25rem' }}>
              Something went wrong
            </h1>
            <p style={{ margin: '0 0 18px', fontSize: '0.9rem', opacity: 0.8 }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                border: 'none',
                background: '#2563eb',
                color: '#fff',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reload LASER Docs
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
