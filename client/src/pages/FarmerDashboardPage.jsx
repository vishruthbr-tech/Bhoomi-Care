import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './AuthPages.css';

function FarmerDashboardPage() {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState({ farms: 0, appointments: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/farmer/dashboard')
      .then((res) => setStats(res.data.data.stats))
      .catch((err) => setError(err.response?.data?.message || 'Could not load dashboard.'));
  }, []);

  return (
    <section className="auth-section">
      <div className="container">
        <div className="dashboard-header">
          <div>
            <span className="section-eyebrow">Farmer Portal</span>
            <h1>Welcome, {user?.fullName}</h1>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Link to="/book-test" className="btn btn-primary">
              Book Soil Test
            </Link>
            <button type="button" className="btn btn-secondary" onClick={logout}>
              Logout
            </button>
          </div>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <div className="dashboard-stats">
          <div className="feature-card">
            <h3>Registered Farms</h3>
            <strong style={{ fontSize: '1.8rem', color: 'var(--green-800)' }}>{stats.farms}</strong>
          </div>
          <div className="feature-card">
            <h3>Soil Appointments</h3>
            <strong style={{ fontSize: '1.8rem', color: 'var(--green-800)' }}>
              {stats.appointments}
            </strong>
          </div>
          <div className="feature-card">
            <h3>District</h3>
            <strong style={{ fontSize: '1.25rem', color: 'var(--green-800)' }}>
              {user?.district}, {user?.state}
            </strong>
          </div>
        </div>
      </div>
    </section>
  );
}

export default FarmerDashboardPage;

