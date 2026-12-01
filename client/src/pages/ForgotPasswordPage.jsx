import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import api from '../services/api';
import './AuthPages.css';

function ForgotPasswordPage() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devToken, setDevToken] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleRequestReset(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      setMessage(res.data.message);
      if (res.data?.data?.devResetToken) {
        setDevToken(res.data.data.devResetToken);
        setToken(res.data.data.devResetToken);
      }
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not process reset request.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/auth/reset-password', {
        token: token.trim(),
        newPassword,
      });
      setMessage(res.data.message);
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-section">
      <div className="container">
        <div className="auth-card">
          <div className="auth-header">
            <div className="feature-icon-box" style={{ margin: '0 auto' }} aria-hidden="true">
              <KeyRound size={24} />
            </div>
            <h1>Reset Your Password</h1>
            <p>Request a reset token and choose a new password</p>
          </div>

          {error && (
            <div className="alert-error" role="alert" style={{ marginBottom: '14px' }}>
              {error}
            </div>
          )}

          {message && (
            <div className="alert-success" role="status" style={{ marginBottom: '14px' }}>
              {message}
            </div>
          )}

          {devToken && step === 2 && (
            <div className="alert-warning" style={{ marginBottom: '14px', wordBreak: 'break-all' }}>
              <strong>Development Reset Token:</strong> {devToken}
            </div>
          )}

          {step === 1 && (
            <form className="auth-form" onSubmit={handleRequestReset}>
              <div className="form-field">
                <label htmlFor="fp-email">Registered Email Address</label>
                <input
                  id="fp-email"
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Generating Token...' : 'Request Reset Token'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form className="auth-form" onSubmit={handleResetPassword}>
              <div className="form-field">
                <label htmlFor="fp-token">Reset Token</label>
                <input
                  id="fp-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="fp-newpass">New Password (min 8 chars)</label>
                <input
                  id="fp-newpass"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          )}

          {step === 3 && (
            <Link to="/login" className="btn btn-primary" style={{ width: '100%' }}>
              Proceed to Sign In
            </Link>
          )}

          <div className="auth-links">
            <Link to="/login">Back to Sign In</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ForgotPasswordPage;

