import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ExternalLink, FlaskConical, MapPin, Phone, Search } from 'lucide-react';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import LabsMap from '../components/labs/LabsMap';
import './AuthPages.css';
import './FarmerDashboard.css';

function LabsDirectoryPage() {
  const { t } = useLanguage();
  const [labs, setLabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ search: '', district: '', state: '' });

  const fetchLabs = useCallback(async (params = {}) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/appointments/labs', { params });
      setLabs(res.data.data.laboratories || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load soil laboratories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLabs();
  }, [fetchLabs]);

  function handleSearch(e) {
    e.preventDefault();
    fetchLabs(filters);
  }

  return (
    <section className="fd-page">
      <div className="container">
        <div className="fd-header">
          <div className="fd-header-info">
            <span className="section-eyebrow">{t('labs.eyebrow')}</span>
            <h1>{t('labs.title')}</h1>
            <p className="fd-subtitle">
              Search approved laboratories by name or location, inspect available testing services,
              and book an appointment.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSearch}
          className="fd-panel"
          style={{ marginBottom: '22px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' }}
        >
          <div className="fd-form-group" style={{ flex: '2 1 220px' }}>
            <label htmlFor="labSearch">Search Name or Address</label>
            <input
              id="labSearch"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="e.g., GreenLeaf or Krishi Mandi"
            />
          </div>
          <div className="fd-form-group" style={{ flex: '1 1 160px' }}>
            <label htmlFor="labDistrictFilter">District</label>
            <input
              id="labDistrictFilter"
              value={filters.district}
              onChange={(e) => setFilters((p) => ({ ...p, district: e.target.value }))}
              placeholder="e.g., Anand"
            />
          </div>
          <div className="fd-form-group" style={{ flex: '1 1 160px' }}>
            <label htmlFor="labStateFilter">State</label>
            <input
              id="labStateFilter"
              value={filters.state}
              onChange={(e) => setFilters((p) => ({ ...p, state: e.target.value }))}
              placeholder="e.g., Gujarat"
            />
          </div>
          <button type="submit" className="btn btn-primary fd-btn-sm">
            <Search size={16} />
            {t('labs.searchBtn')}
          </button>
        </form>

        {error && (
          <div className="alert-error" style={{ marginBottom: '16px' }}>
            {error}
          </div>
        )}

        {!loading && labs.length > 0 && <LabsMap labs={labs} />}

        {loading ? (
          <div className="fd-panel fd-empty">Loading approved soil laboratories...</div>
        ) : labs.length === 0 ? (
          <div className="fd-panel fd-empty">
            No approved laboratories matched your search criteria.
          </div>
        ) : (
          <div className="fd-farms-grid">
            {labs.map((lab) => (
              <div key={lab.id} className="fd-farm-card">
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '8px',
                      marginBottom: '8px',
                    }}
                  >
                    <h3 className="fd-farm-title">{lab.lab_name}</h3>
                    <span className="fd-pill fd-pill-green">₹{lab.base_fee}</span>
                  </div>

                  <div className="fd-farm-meta">
                    <div className="fd-farm-meta-row">
                      <MapPin size={15} />
                      <span>
                        {lab.address}, {lab.district}, {lab.state}
                      </span>
                    </div>
                    <div className="fd-farm-meta-row">
                      <Phone size={15} />
                      <span>{lab.contact_phone}</span>
                    </div>
                    <div className="fd-farm-meta-row">
                      <FlaskConical size={15} />
                      <span>Daily Capacity: {lab.daily_capacity} samples/day</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
                    {(lab.services_offered || []).map((svc) => (
                      <span key={svc} className="fd-pill fd-pill-neutral">
                        {svc}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="fd-farm-actions">
                  <Link to={`/book-test?labId=${lab.id}`} className="btn btn-primary fd-btn-sm">
                    <Calendar size={15} />
                    {t('labs.bookBtn')}
                  </Link>
                  <a
                    href={
                      lab.latitude && lab.longitude
                        ? `https://www.google.com/maps/dir/?api=1&destination=${lab.latitude},${lab.longitude}`
                        : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                            `${lab.address}, ${lab.district}, ${lab.state}`
                          )}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary fd-btn-sm"
                  >
                    <ExternalLink size={14} />
                    Directions
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default LabsDirectoryPage;
