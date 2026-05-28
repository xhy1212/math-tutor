import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 32,
          color: '#9CA3AF',
          fontFamily: 'inherit',
          textAlign: 'center',
          gap: 12,
        }}>
          <p style={{ fontSize: 16, color: '#F3F4F6' }}>出了点问题</p>
          <p style={{ fontSize: 13 }}>{this.state.error?.message ?? '未知错误'}</p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            style={{
              marginTop: 8,
              padding: '10px 24px',
              borderRadius: 12,
              border: 'none',
              background: '#4DA3FF',
              color: '#fff',
              fontSize: 14,
              fontFamily: 'inherit',
              cursor: 'pointer',
            }}
          >
            重新加载
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
