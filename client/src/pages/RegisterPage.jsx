import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FlaskConical, Sprout, UserPlus } from 'lucide-react';
import { getDashboardPath, useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './AuthPages.css';

function RegisterPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    village: '',
    district: '',
    state: '',
    pincode: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!/^[0-9]{10,15}$/.test(form.phone.trim())) {
      setError('Phone number must be 10 to 15 digits.');
      return;
    }
    if (form.password.length < 8) {
      setError(t('validation.passwordMin'));
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        role: 'farmer',
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        village: form.village.trim(),
        district: form.district.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
      });
      navigate(getDashboardPath(result.data.user.role), { replace: true });
    } catch (err) {
      const firstFieldError = err.response?.data?.errors?.[0]?.message;
      setError(
        firstFieldError || err.response?.data?.message || 'Registration failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-section">
      <div className="container">
        <div className="auth-card" style={{ maxWidth: '580px' }}>
          <div className="auth-header">
            <div className="feature-icon-box" style={{ margin: '0 auto' }} aria-hidden="true">
              <Sprout size={24} />
            </div>
            <h1>{t('auth.registerTitle')}</h1>
            <p>{t('auth.registerSubtitle')}</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {error && (
              <div className="alert-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-field">
              <label htmlFor="reg-fullname">Full Name</label>
              <input
                id="reg-fullname"
                name="fullName"
                type="text"
                required
                placeholder="e.g., Ramesh Patel"
                value={form.fullName}
                onChange={handleChange}
              />
            </div>

            <div className="auth-grid-2">
              <div className="form-field">
                <label htmlFor="reg-email">Email Address</label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={handleChange}
                />
              </div>
              <div className="form-field">
                <label htmlFor="reg-phone">Phone Number</label>
                <input
                  id="reg-phone"
                  name="phone"
                  type="tel"
                  required
                  placeholder="10-digit mobile"
                  value={form.phone}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="auth-grid-2">
              <div className="form-field">
                <label htmlFor="reg-district">District</label>
                <input
                  id="reg-district"
                  name="district"
                  type="text"
                  required
                  placeholder="e.g., Anand"
                  value={form.district}
                  onChange={handleChange}
                />
              </div>
              <div className="form-field">
                <label htmlFor="reg-state">State</label>
                <input
                  id="reg-state"
                  name="state"
                  type="text"
                  required
                  placeholder="e.g., Gujarat"
                  value={form.state}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="auth-grid-2">
              <div className="form-field">
                <label htmlFor="reg-village">Village (Optional)</label>
                <input
                  id="reg-village"
                  name="village"
                  type="text"
                  placeholder="e.g., Kheda"
                  value={form.village}
                  onChange={handleChange}
                />
              </div>
              <div className="form-field">
                <label htmlFor="reg-pincode">Pincode (Optional)</label>
                <input
                  id="reg-pincode"
                  name="pincode"
                  type="text"
                  placeholder="e.g., 388001"
                  value={form.pincode}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="auth-grid-2">
              <div className="form-field">
                <label htmlFor="reg-password">Password (min 8 chars)</label>
                <input
                  id="reg-password"
                  name="password"
                  type="password"
                  required
                  value={form.password}
                  onChange={handleChange}
                />
              </div>
              <div className="form-field">
                <label htmlFor="reg-confirm">Confirm Password</label>
                <input
                  id="reg-confirm"
                  name="confirmPassword"
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={handleChange}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <UserPlus size={18} aria-hidden="true" />
              {submitting ? 'Creating Farmer Account...' : 'Register as Farmer'}
            </button>
          </form>

          <div
            style={{
              marginTop: '20px',
              padding: '14px',
              backgroundColor: 'var(--green-50)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <span style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
              Representing a soil-testing laboratory?
            </span>
            <Link
              to="/lab-application"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 600,
                color: 'var(--green-800)',
              }}
            >
              <FlaskConical size={16} aria-hidden="true" />
              Submit Lab Application
            </Link>
          </div>

          <div className="auth-links">
            <Link to="/login">Already have an account? Sign In</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default RegisterPage;
