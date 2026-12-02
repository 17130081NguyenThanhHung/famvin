import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Đã xảy ra lỗi hiển thị.' };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{ backgroundColor: 'var(--v-bg-primary)', color: 'var(--v-text-primary)' }}
        >
          <div
            className="max-w-md w-full rounded-xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h2 className="text-xl font-semibold">Đã xảy ra sự cố tạm thời</h2>
            <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-lg text-sm font-medium"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              Thử lại
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
