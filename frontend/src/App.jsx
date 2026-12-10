import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import SubmitReport from './pages/SubmitReport.jsx';
import AdminPanel from './pages/AdminPanel.jsx';
import ReportDetail from './pages/ReportDetail.jsx';

function AuthShell() {
  const { user, loading, logout } = useAuth();
  const [authView, setAuthView] = useState('login');
  const [activePage, setActivePage] = useState('dashboard');
  const [editingReport, setEditingReport] = useState(null);
  const [viewingReportId, setViewingReportId] = useState(null);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      setActivePage('admin');
    } else {
      setActivePage('dashboard');
    }
  }, [user?.id, user?.role]);

  if (loading) {
    return <p style={{ padding: '2rem', fontFamily: 'sans-serif' }}>Loading session...</p>;
  }

  if (user) {
    const isAdmin = user.role === 'ADMIN';

    const handleOpenNew = () => {
      setEditingReport(null);
      setViewingReportId(null);
      setActivePage('submit');
    };

    const handleOpenEdit = (report) => {
      setEditingReport(report);
      setViewingReportId(null);
      setActivePage('submit');
    };

    const handleOpenReport = (report) => {
      setEditingReport(null);
      setViewingReportId(report.id);
      setActivePage('detail');
    };

    const handleBackToDashboard = () => {
      setEditingReport(null);
      setViewingReportId(null);
      setActivePage('dashboard');
    };

    return (
      <div style={{ maxWidth: '1050px', margin: '2rem auto', padding: '0 1rem', fontFamily: 'sans-serif' }}>
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: '1rem',
            marginBottom: '1.5rem',
            borderBottom: '1px solid #d1d5db',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div>
            <h1 style={{ margin: '0 0 0.25rem 0', fontSize: '1.5rem' }}>🛡️ BugBounty Platform</h1>
            <span style={{ fontSize: '0.9rem', color: '#4b5563' }}>
              Signed in as <strong>{user.username}</strong> ({user.email}) — Role:{' '}
              <code>{user.role}</code>
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setActivePage('admin')}
                  style={{
                    padding: '0.5rem 0.9rem',
                    cursor: 'pointer',
                    fontWeight: activePage === 'admin' ? 'bold' : 'normal',
                  }}
                >
                  Admin Triage
                </button>
                <button
                  type="button"
                  onClick={handleBackToDashboard}
                  style={{
                    padding: '0.5rem 0.9rem',
                    cursor: 'pointer',
                    fontWeight: activePage === 'dashboard' ? 'bold' : 'normal',
                  }}
                >
                  My Reports
                </button>
              </>
            )}

            <button
              type="button"
              onClick={logout}
              style={{ padding: '0.5rem 1rem', cursor: 'pointer' }}
            >
              Logout
            </button>
          </div>
        </header>

  {activePage === 'admin' && isAdmin ? (
    <AdminPanel />
  ) : activePage === 'dashboard' ? (
    <Dashboard
      onNewReport={handleOpenNew}
      onEditReport={handleOpenEdit}
      onViewReport={handleOpenReport}
    />
  ) : activePage === 'detail' ? (
    <ReportDetail reportId={viewingReportId} onBack={handleBackToDashboard} />
  ) : (
    <SubmitReport
      initialReport={editingReport}
      onCancel={handleBackToDashboard}
      onSuccess={handleBackToDashboard}
    />
  )}
        </div>
      );
    }

  return authView === 'login' ? (
    <Login onSwitchToRegister={() => setAuthView('register')} />
  ) : (
    <Register onSwitchToLogin={() => setAuthView('login')} />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthShell />
    </AuthProvider>
  );
}