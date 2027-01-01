import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearAllLocalOverrides } from '../utils/dataLoader';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Lỗi hiển thị không xác định.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[EchoHub ErrorBoundary]', error, info.componentStack);
  }

  private handleResetLocalAndReload = () => {
    clearAllLocalOverrides();
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: 'var(--bg-canvas)',
        }}
      >
        <div
          className="surface-card"
          style={{
            maxWidth: '540px',
            width: '100%',
            borderColor: 'rgba(217, 56, 58, 0.45)',
          }}
        >
          <h1 style={{ fontSize: '1.2rem', marginBottom: '10px' }}>
            Ứng dụng gặp sự cố dữ liệu hiển thị
          </h1>
          <p
            style={{
              fontSize: '0.88rem',
              color: 'var(--text-secondary)',
              marginBottom: '14px',
            }}
          >
            Nguyên nhân thường do dữ liệu lưu cục bộ trên trình duyệt không khớp
            cấu trúc mới. Bạn có thể tải lại trang hoặc xóa bản ghi đè cục bộ để
            khôi phục nguyên trạng từ dữ liệu gốc trên web.
          </p>
          <pre
            className="mono-num"
            style={{
              fontSize: '0.78rem',
              background: 'var(--bg-input)',
              padding: '10px 12px',
              borderRadius: '8px',
              overflowX: 'auto',
              marginBottom: '16px',
              color: '#ff9496',
            }}
          >
            {this.state.message}
          </pre>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => window.location.reload()}
            >
              Tải lại trang
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={this.handleResetLocalAndReload}
            >
              Xóa bản cục bộ & Khôi phục dữ liệu gốc
            </button>
          </div>
        </div>
      </div>
    );
  }
}
