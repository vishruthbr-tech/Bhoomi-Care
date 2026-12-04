import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, FlaskConical, LogIn, QrCode, ShieldCheck, Sprout } from 'lucide-react';
import BhoomiCareLogo from '../components/BhoomiCareLogo';
import { getDashboardPath, useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './AuthPages.css';

const INFO_TABS = [
  {
    id: 'highlights',
    label: 'Highlights',
    heading: 'Turn Soil Into Reliable Data for Everyday Decisions',
    body: 'Soil analysis must keep up with increasing sample volumes, tighter turnaround times, and the need for consistent, comparable results across farms and seasons.',
    points: [
      { icon: FlaskConical, title: 'Accredited Lab Reports', desc: 'Verified pH, NPK, EC, and organic carbon values directly from partner soil laboratories.' },
      { icon: QrCode, title: 'QR Sample Tracking', desc: 'Follow every soil sample from farm collection to lab testing and published PDF reports.' },
      { icon: Sprout, title: 'Smart Crop & Fertilizer Guidance', desc: 'Auto-fetch verified soil test results into crop selection and fertilizer calculators.' },
    ],
  },
  {
    id: 'features',
    label: 'Features',
    heading: 'Built for Farmers, Soil Laboratories & Agricultural Advisors',
    body: 'Every role works on one connected platform—eliminating manual paperwork while keeping laboratory measurements clearly separated from advisory guidance.',
    points: [
      { icon: CheckCircle2, title: 'One-Click Test Auto-Fill', desc: 'Select any verified soil test to automatically populate crop and fertilizer calculators.' },
      { icon: ShieldCheck, title: 'Role-Based Access Control', desc: 'Dedicated portals for Farmers, Soil Testing Laboratories, and Portal Administrators.' },
      { icon: Sprout, title: 'Multilingual & Voice Support', desc: 'Available in English, Kannada, and Hindi with built-in agricultural assistant support.' },
    ],
  },
  {
    id: 'more',
    label: 'More Information',
    heading: 'Transparent, Science-Backed Soil Management',
    body: 'BhoomiCare connects farmers with nearby verified soil laboratories, provides real-time status notifications, and stores historical farm records securely.',
    points: [
      { icon: FlaskConical, title: 'Standardized Soil Metrics', desc: 'Track pH, electrical conductivity, organic carbon, and primary macronutrients over time.' },
      { icon: QrCode, title: 'Instant Digital Records', desc: 'Download structured PDF soil health reports anytime from your farmer dashboard.' },
      { icon: CheckCircle2, title: 'New to BhoomiCare?', desc: 'Register your farm in minutes or apply to onboard your soil testing laboratory.' },
    ],
  },
];

function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activeInfoTab, setActiveInfoTab] = useState('highlights');

  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const currentTab = INFO_TABS.find((tab) => tab.id === activeInfoTab) || INFO_TABS[0];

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
    <div className="login-page-shell">
      {/* Top Dark Soil-Inspired Hero Banner (inspired by scientific analyzer layout) */}
      <section className="login-hero">
        <div className="container login-hero-inner">
          <div className="login-hero-brand">
            <BhoomiCareLogo size={54} />
            <div>
              <span className="login-hero-eyebrow">EVALUATION OF SOIL PROPERTIES</span>
              <h1 className="login-hero-title">BHOOMICARE SOIL PORTAL</h1>
            </div>
          </div>
          <div className="login-hero-divider" aria-hidden="true" />
          <p className="login-hero-desc">
            BhoomiCare is a ready-to-use digital platform for soil health characterization. It provides
            data-driven soil insights from laboratory measurements, helping farmers and laboratories
            generate reliable crop and fertilizer decisions without adding complexity to workflows.
          </p>
        </div>
        <div className="login-hero-angle" aria-hidden="true" />
      </section>

      {/* Clean White Lower Section */}
      <section className="login-lower">
        <div className="container">
          <div className="login-info-tabs" role="tablist" aria-label="BhoomiCare Overview">
            {INFO_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeInfoTab === tab.id}
                className={`login-info-tab ${activeInfoTab === tab.id ? 'login-info-tab-active' : ''}`}
                onClick={() => setActiveInfoTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="login-main-grid">
            {/* Left Info Column */}
            <div className="login-info-col">
              <h2>{currentTab.heading}</h2>
              <div className="login-info-underline" aria-hidden="true" />
              <p className="login-info-lead">{currentTab.body}</p>

              <div className="login-feature-list">
                {currentTab.points.map((point) => {
                  const Icon = point.icon;
                  return (
                    <div key={point.title} className="login-feature-item">
                      <div className="login-feature-icon" aria-hidden="true">
                        <Icon size={20} />
                      </div>
                      <div>
                        <h3>{point.title}</h3>
                        <p>{point.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Sign-In Card */}
            <div className="login-card-col">
              <div className="auth-card login-auth-card">
                <div className="auth-header">
                  <div className="bhoomicare-badge-wrap">
                    <BhoomiCareLogo size={64} />
                    <span className="bhoomicare-brand-pill">BhoomiCare</span>
                  </div>
                  <h2>{t('auth.signInTitle')}</h2>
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
          </div>
        </div>
      </section>
    </div>
  );
}

export default LoginPage;
