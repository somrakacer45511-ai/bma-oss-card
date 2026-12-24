import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/tokens.css';
import './styles/app.css';
import './styles/print.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AppErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#f1f4f2',
            fontFamily: '"IBM Plex Sans Thai", "Sarabun", system-ui, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: 460,
              width: '100%',
              background: '#fff',
              borderRadius: 14,
              padding: 28,
              border: '1px solid #e5b8b8',
              boxShadow: '0 12px 32px rgba(15, 23, 42, 0.08)',
              textAlign: 'center',
            }}
          >
            <h1 style={{ margin: '0 0 8px', fontSize: 20, color: '#0f1e19' }}>
              เกิดข้อผิดพลาดในการแสดงผล
            </h1>
            <p style={{ margin: '0 0 16px', fontSize: 14, color: '#475569' }}>
              ข้อมูลบัตรของคุณยังปลอดภัยอยู่ในฐานข้อมูล IndexedDB ในเบราว์เซอร์
            </p>
            {this.state.errorMessage && (
              <pre
                style={{
                  background: '#f1f5f9',
                  padding: 12,
                  borderRadius: 8,
                  fontSize: 12,
                  textAlign: 'left',
                  overflowX: 'auto',
                }}
              >
                {this.state.errorMessage}
              </pre>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                marginTop: 12,
                padding: '10px 20px',
                borderRadius: 8,
                border: 0,
                background: '#095236',
                color: '#fff',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              รีโหลดหน้าเว็บ
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
