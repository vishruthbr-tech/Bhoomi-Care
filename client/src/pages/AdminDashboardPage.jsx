import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './AuthPages.css';

function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const [data, setData] = useState({
    stats: { farmers: 0, approved_labs: 0, pending_labs: 0 },
    laboratories: [],
  });
  const [rejectionReasons, setRejectionReasons] = useState({});
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get('/admin/dashboard');
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load admin dashboard.');
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  async function handleVerifyLab(labId, status) {
    setError('');
    setActionMessage('');
    try {
      const reason = status === 'rejected' ? rejectionReasons[labId] || '' : undefined;
      const res = await api.patch(`/admin/labs/${labId}/verify`, {
        status,
        rejectionReason: reason,
      });
      setActionMessage(res.data.message);
      await fetchDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update laboratory status.');
    }
  }

  return (
    <section className="auth-section">
      <div className="container">
        <div className="dashboard-header">
          <div>
            <span className="section-eyebrow">Administrator Portal</span>
            <h1>Welcome, {user?.fullName}</h1>
          </div>
          <button type="button" className="btn btn-secondary" onClick={logout}>
            Logout
          </button>
        </div>

        {error && (
          <div className="alert-error" style={{ marginBottom: '16px' }}>
            {error}
          </div>
        )}
        {actionMessage && (
          <div className="alert-success" style={{ marginBottom: '16px' }}>
            {actionMessage}
          </div>
        )}

        <div className="dashboard-stats">
          <div className="feature-card">
            <h3>Registered Farmers</h3>
            <strong style={{ fontSize: '1.8rem', color: 'var(--green-800)' }}>
              {data.stats.farmers}
            </strong>
          </div>
          <div className="feature-card">
            <h3>Approved Laboratories</h3>
            <strong style={{ fontSize: '1.8rem', color: 'var(--green-800)' }}>
              {data.stats.approved_labs}
            </strong>
          </div>
          <div className="feature-card">
            <h3>Pending Applications</h3>
            <strong style={{ fontSize: '1.8rem', color: 'var(--green-800)' }}>
              {data.stats.pending_labs}
            </strong>
          </div>
        </div>

        <h2 style={{ color: 'var(--green-900)', marginBottom: '12px' }}>
          Laboratory Applications &amp; Approval
        </h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Laboratory &amp; Contact</th>
                <th>Registration &amp; Location</th>
                <th>Document</th>
                <th>Status</th>
                <th>Review Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.laboratories.map((lab) => (
                <tr key={lab.id}>
                  <td>
                    <strong>{lab.lab_name}</strong>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      {lab.owner_name} · {lab.email}
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Phone: {lab.contact_phone}
                    </div>
                  </td>
                  <td>
                    <div>License: {lab.license_number}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      {lab.address}, {lab.district}, {lab.state}
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Capacity: {lab.daily_capacity}/day · Fee: INR {lab.base_fee}
                    </div>
                  </td>
                  <td>
                    {lab.accreditation_doc_url ? (
                      <a
                        href={lab.accreditation_doc_url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: 'var(--green-800)', fontWeight: 600, textDecoration: 'underline' }}
                      >
                        View Document
                      </a>
                    ) : (
                      <span style={{ color: 'var(--text-secondary)' }}>None attached</span>
                    )}
                  </td>
                  <td>
                    <span style={{ textTransform: 'capitalize', fontWeight: 700 }}>
                      {lab.verification_status}
                    </span>
                    {lab.rejection_reason && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--danger-text)', marginTop: '4px' }}>
                        {lab.rejection_reason}
                      </div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '180px' }}>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {lab.verification_status !== 'approved' && (
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ minHeight: '36px', padding: '6px 12px', fontSize: '0.86rem' }}
                            onClick={() => handleVerifyLab(lab.id, 'approved')}
                          >
                            Approve
                          </button>
                        )}
                        {lab.verification_status !== 'rejected' && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ minHeight: '36px', padding: '6px 12px', fontSize: '0.86rem' }}
                            onClick={() => handleVerifyLab(lab.id, 'rejected')}
                          >
                            Reject
                          </button>
                        )}
                      </div>
                      {lab.verification_status !== 'rejected' && (
                        <input
                          type="text"
                          placeholder="Rejection reason (optional)"
                          value={rejectionReasons[lab.id] || ''}
                          onChange={(e) =>
                            setRejectionReasons((prev) => ({
                              ...prev,
                              [lab.id]: e.target.value,
                            }))
                          }
                          style={{
                            padding: '6px 8px',
                            fontSize: '0.82rem',
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius-sm)',
                          }}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export default AdminDashboardPage;
