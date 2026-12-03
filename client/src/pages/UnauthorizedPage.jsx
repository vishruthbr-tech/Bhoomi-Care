import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { getDashboardPath, useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

function UnauthorizedPage() {
  const { user, isAuthenticated } = useAuth();
  const { t } = useLanguage();

  return (
    <section className="section section-mint">
      <div className="container">
        <div
          className="feature-card"
          style={{ maxWidth: '580px', margin: '0 auto', textAlign: 'center', alignItems: 'center' }}
        >
          <div className="feature-icon-box" aria-hidden="true">
            <ShieldAlert size={26} />
          </div>
          <h1 style={{ margin: 0, fontSize: '1.8rem', color: 'var(--green-900)' }}>
            {t('common.unauthorizedTitle')}
          </h1>
          <p>{t('common.unauthorizedDesc')}</p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link to={isAuthenticated ? getDashboardPath(user.role) : '/login'} className="btn btn-primary">
              {isAuthenticated ? t('nav.dashboard') : t('nav.signIn')}
            </Link>
            <Link to="/" className="btn btn-secondary">
              {t('common.goHome')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default UnauthorizedPage;

