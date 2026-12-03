import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, Sprout } from 'lucide-react';
import { getDashboardPath, useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './AuthPages.css';

function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!identifier.trim() || !password) {
      setError(t('validation.required'));
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(identifier.trim(), password);
      const target = location.state?.from || getDashboardPath(loggedInUser.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || t('validation.invalidCredentials')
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
            <h1>{t('auth.signInTitle')}</h1>
            <p>{t('auth.signInSubtitle')}</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-field">
              <label htmlFor="login-identifier">{t('auth.identifierLabel')}</label>
              <input
                id="login-identifier"
                type="text"
                required
                placeholder={t('auth.identifierPlaceholder')}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="login-password">{t('auth.passwordLabel')}</label>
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
              {submitting ? t('auth.signingIn') : t('auth.signInBtn')}
            </button>
          </form>

          <div className="auth-links">
            <Link to="/forgot-password">{t('auth.forgotPassword')}</Link>
            <Link to="/register">{t('auth.newFarmer')}</Link>
            <Link to="/lab-application">{t('auth.labApplyTitle')}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default LoginPage;

