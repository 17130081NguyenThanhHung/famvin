import React from 'react';

interface Props {
  children: React.ReactNode;
  scope?: 'page' | 'section';
  title?: string;
  resetLabel?: string;
  resetKey?: string | number;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Đã xảy ra lỗi hiển thị.' };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  private handleReset = () => {
    this.props.onReset?.();
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      const isSection = this.props.scope === 'section';
      return (
        <div
          role="alert"
          data-testid={isSection ? 'section-error-boundary' : 'page-error-boundary'}
          className={
            isSection
              ? 'py-10 px-4 flex items-center justify-center'
              : 'min-h-screen flex items-center justify-center p-6'
          }
          style={{
            backgroundColor: isSection ? 'transparent' : 'var(--v-bg-primary)',
            color: 'var(--v-text-primary)',
          }}
        >
          <div
            className="max-w-md w-full rounded-xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h2 className="text-xl font-semibold">
              {this.props.title ?? 'Đã xảy ra sự cố tạm thời'}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 rounded-lg text-sm font-medium transition-opacity hover:opacity-90 min-h-[40px]"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              {this.props.resetLabel ?? 'Thử lại'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
