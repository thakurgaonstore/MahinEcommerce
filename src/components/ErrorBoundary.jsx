import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', background: '#f8fafc', textAlign: 'center' }}>
          <div style={{ background: '#fff', padding: '28px', borderRadius: '16px', border: '1px solid #e2e8f0', maxWidth: '400px' }}>
            <h2 style={{ margin: '0 0 8px', color: '#0f172a' }}>একটি সাময়িক ত্রুটি ঘটেছে</h2>
            <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#64748b' }}>অনুগ্রহ করে পৃষ্ঠাটি রিলোড করুন।</p>
            <button onClick={() => window.location.reload()} style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '700', cursor: 'pointer' }}>
              পুনরায় লোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
