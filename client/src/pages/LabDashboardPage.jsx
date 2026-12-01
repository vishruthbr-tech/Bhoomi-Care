import { useEffect, useState } from 'react';
import { CalendarCheck, FileCheck2, FlaskConical, Lock } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './AuthPages.css';

function LabDashboardPage() {
  const { user, logout } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/lab/dashboard')
      .then((res) => setDashboard(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load lab dashboard.'));
  }, []);

  const status = dashboard?.verificationStatus || user?.verificationStatus || 'pending';
  const isApproved = status === 'approved';

  return (
    <section className="auth-section">
      <div className="container">
        <div className="dashboard-header">
          <div>
            <span className="section-eyebrow">Laboratory Portal</span>
            <h1>{user?.labName || user?.fullName}</h1>
          </div>
          <button type="button" className="btn btn-secondary" onClick={logout}>
            Logout
          </button>
        </div>

        {error && <div className="alert-error">{error}</div>}

        {status === 'pending' && (
          <div className="alert-warning" style={{ marginBottom: '20px' }}>
            <strong>Application Status: PENDING</strong> — Your laboratory application is awaiting
            administrator review. Managing appointments, entering verified test results, and
            publishing soil reports are locked until approval.
          </div>
        )}

        {status === 'rejected' && (
          <div className="alert-error" style={{ marginBottom: '20px' }}>
            <strong>Application Rejected:</strong> {user?.rejectionReason || 'Contact administrator.'}
          </div>
        )}

        {isApproved && (
          <div className="alert-success" style={{ marginBottom: '20px' }}>
            <strong>Verified Laboratory:</strong> Your laboratory is approved. All management
            features are unlocked.
          </div>
        )}

        <div className="dashboard-stats">
          <div className="feature-card">
            <h3>Application Status</h3>
            <strong style={{ fontSize: '1.35rem', textTransform: 'uppercase', color: 'var(--green-800)' }}>
              {status}
            </strong>
          </div>
          <div className="feature-card">
            <h3>Assigned Appointments</h3>
            <strong style={{ fontSize: '1.8rem', color: 'var(--green-800)' }}>
              {dashboard?.stats?.appointments ?? 0}
            </strong>
          </div>
          <div className="feature-card">
            <h3>Contact Email</h3>
            <strong style={{ fontSize: '1.05rem', color: 'var(--green-800)' }}>{user?.email}</strong>
          </div>
        </div>

        <h2 style={{ color: 'var(--green-900)', marginBottom: '12px' }}>
          Laboratory Management Features
        </h2>
        <div className="dashboard-stats">
          <div className="feature-card" style={{ opacity: isApproved ? 1 : 0.7 }}>
            <div className="feature-icon-box" aria-hidden="true">
              {isApproved ? <CalendarCheck size={22} /> : <Lock size={22} />}
            </div>
            <h3>Manage Appointments</h3>
            <p>
              {isApproved
                ? 'Approve incoming farmer bookings and schedule sample pickups.'
                : 'Locked until administrator approves your laboratory.'}
            </p>
          </div>

          <div className="feature-card" style={{ opacity: isApproved ? 1 : 0.7 }}>
            <div className="feature-icon-box" aria-hidden="true">
              {isApproved ? <FlaskConical size={22} /> : <Lock size={22} />}
            </div>
            <h3>Enter Verified Test Results</h3>
            <p>
              {isApproved
                ? 'Record pH, Organic Carbon, NPK, and micronutrient measurements.'
                : 'Locked until administrator approves your laboratory.'}
            </p>
          </div>

          <div className="feature-card" style={{ opacity: isApproved ? 1 : 0.7 }}>
            <div className="feature-icon-box" aria-hidden="true">
              {isApproved ? <FileCheck2 size={22} /> : <Lock size={22} />}
            </div>
            <h3>Publish Soil Reports</h3>
            <p>
              {isApproved
                ? 'Generate and publish digital Soil Health Cards to farmers.'
                : 'Locked until administrator approves your laboratory.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default LabDashboardPage;
