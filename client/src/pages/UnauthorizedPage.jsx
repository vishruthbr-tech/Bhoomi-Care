import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { getDashboardPath, useAuth } from '../context/AuthContext';

function UnauthorizedPage() {
  const { user, isAuthenticated } = useAuth();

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
            Access Denied
          </h1>
          <p>You do not have permission to view this page with your current account role.</p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link to={isAuthenticated ? getDashboardPath(user.role) : '/login'} className="btn btn-primary">
              {isAuthenticated ? 'Go to My Dashboard' : 'Sign In'}
            </Link>
            <Link to="/" className="btn btn-secondary">
              Back to Homepage
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default UnauthorizedPage;

