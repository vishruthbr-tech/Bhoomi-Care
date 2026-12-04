import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Globe, LogOut, Menu, X } from 'lucide-react';
import BhoomiCareLogo from './BhoomiCareLogo';
import { getDashboardPath, useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './Navbar.css';

const NAV_LINKS = [
  { key: 'nav.about', hash: 'about' },
  { key: 'nav.howItWorks', hash: 'how-it-works' },
  { key: 'nav.services', hash: 'services' },
  { key: 'nav.labs', to: '/labs' },
  { key: 'nav.faq', hash: 'faq' },
  { key: 'nav.contact', hash: 'contact' },
];

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { language, setLanguage, languages, t } = useLanguage();

  function handleSectionNav(hash) {
    setMenuOpen(false);
    if (location.pathname !== '/') {
      navigate(`/#${hash}`);
      return;
    }
    const target = document.getElementById(hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    navigate('/login');
  }

  return (
    <header className="site-header">
      <div className="container navbar-inner">
        <Link to="/" className="brand-logo" onClick={() => setMenuOpen(false)}>
          <span className="brand-icon" aria-hidden="true" style={{ background: 'transparent', padding: 0 }}>
            <BhoomiCareLogo size={38} />
          </span>
          <span className="brand-text">
            <strong>{t('brand.name')}</strong>
            <small>{t('brand.tagline')}</small>
          </span>
        </Link>

        <button
          type="button"
          className="mobile-menu-btn"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

        <nav className={`nav-links ${menuOpen ? 'nav-links-open' : ''}`} aria-label="Main navigation">
          {NAV_LINKS.map((item) =>
            item.to ? (
              <Link
                key={item.key}
                to={item.to}
                className="nav-link"
                onClick={() => setMenuOpen(false)}
              >
                {t(item.key)}
              </Link>
            ) : (
              <button
                key={item.key}
                type="button"
                className="nav-link nav-link-btn"
                onClick={() => handleSectionNav(item.hash)}
              >
                {t(item.key)}
              </button>
            )
          )}

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.88rem',
              color: 'var(--text-secondary)',
            }}
          >
            <Globe size={15} aria-hidden="true" />
            <select
              aria-label={t('nav.language')}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              style={{
                padding: '6px 8px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--white)',
                fontSize: '0.86rem',
                fontFamily: 'inherit',
                cursor: 'pointer',
              }}
            >
              {languages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel}
                </option>
              ))}
            </select>
          </label>

          {isAuthenticated ? (
            <>
              <Link
                to={getDashboardPath(user.role)}
                className="btn btn-primary nav-cta"
                onClick={() => setMenuOpen(false)}
              >
                {t('nav.dashboard')}
              </Link>
              <button
                type="button"
                className="btn btn-secondary nav-cta"
                onClick={handleLogout}
              >
                <LogOut size={16} aria-hidden="true" />
                {t('nav.logout')}
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="btn btn-secondary nav-cta"
                onClick={() => setMenuOpen(false)}
              >
                {t('nav.signIn')}
              </Link>
              <Link
                to="/register"
                className="btn btn-primary nav-cta"
                onClick={() => setMenuOpen(false)}
              >
                {t('nav.register')}
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
