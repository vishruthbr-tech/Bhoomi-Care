import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, Sprout } from 'lucide-react';
import { getDashboardPath, useAuth } from '../context/AuthContext';
import './AuthPages.css';

function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!identifier.trim() || !password) {
      setError('Please enter both your email/phone and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(identifier.trim(), password);
      const target = location.state?.from || getDashboardPath(loggedInUser.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to sign in. Please check your credentials.'
      );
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
              <Sprout size={24} />
            </div>
            <h1>Sign In to Smart Soil</h1>
            <p>Access your Farmer, Laboratory, or Administrator portal</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-field">
              <label htmlFor="login-identifier">Email or Phone Number</label>
              <input
                id="login-identifier"
                type="text"
                required
                placeholder="e.g., ramesh.farmer@smartsoil.org"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <div className="password-input-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <LogIn size={18} aria-hidden="true" />
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="auth-links">
            <Link to="/forgot-password">Forgot Password?</Link>
            <Link to="/register">Farmer Registration</Link>
            <Link to="/lab-application">Lab Application</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default LoginPage;

