import { Link } from 'react-router-dom';
import { ArrowLeft, Sprout } from 'lucide-react';

function PlaceholderPage({ title, description }) {
  return (
    <section className="section section-mint">
      <div className="container">
        <div
          className="feature-card"
          style={{ maxWidth: '640px', margin: '0 auto', textAlign: 'center', alignItems: 'center' }}
        >
          <div className="feature-icon-box" aria-hidden="true">
            <Sprout size={26} />
          </div>
          <h1 style={{ margin: 0, fontSize: '1.85rem', color: 'var(--green-900)' }}>{title}</h1>
          <p>{description}</p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '8px' }}>
            <Link to="/" className="btn btn-primary">
              <ArrowLeft size={18} aria-hidden="true" />
              Back to Homepage
            </Link>
            <Link to="/labs" className="btn btn-secondary">
              Find Laboratories
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default PlaceholderPage;

