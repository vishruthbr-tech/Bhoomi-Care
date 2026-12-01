import { X } from 'lucide-react';

function ReportDetailModal({ reportData, loading, onClose }) {
  if (!loading && !reportData) return null;

  const report = reportData?.report;
  const crops = reportData?.cropRecommendations || [];
  const fertilizers = reportData?.fertilizerGuidelines || [];

  return (
    <div className="fd-modal-backdrop" role="dialog" aria-modal="true" aria-label="Soil Report Detail">
      <div className="fd-modal">
        <div className="fd-modal-header">
          <h2>{loading ? 'Loading Soil Report...' : `Soil Health Report · ${report.report_code}`}</h2>
          <button type="button" className="fd-close-btn" onClick={onClose} aria-label="Close report">
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <p className="fd-empty">Fetching full soil test results and recommendations...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="fd-list-item" style={{ backgroundColor: 'var(--green-50)' }}>
              <div>
                <div className="fd-list-title">
                  {report.farm_name} ({report.soil_type} · {report.area_acres} acres)
                </div>
                <div className="fd-list-sub">
                  Lab: {report.lab_name} · Booking: {report.booking_code}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--green-900)' }}>
                  {report.health_score}/100
                </div>
                <span className="fd-pill fd-pill-green">{report.overall_status}</span>
              </div>
            </div>

            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1rem', color: 'var(--green-900)' }}>
                Measured Soil Parameters
              </h3>
              <div className="fd-metrics-grid">
                <div className="fd-metric-box">
                  <span>pH Level</span>
                  <strong>{report.ph}</strong>
                </div>
                <div className="fd-metric-box">
                  <span>EC (dS/m)</span>
                  <strong>{report.ec}</strong>
                </div>
                <div className="fd-metric-box">
                  <span>Organic Carbon (%)</span>
                  <strong>{report.organic_carbon}%</strong>
                </div>
                <div className="fd-metric-box">
                  <span>Nitrogen (kg/ha)</span>
                  <strong>{report.nitrogen}</strong>
                </div>
                <div className="fd-metric-box">
                  <span>Phosphorus (kg/ha)</span>
                  <strong>{report.phosphorus}</strong>
                </div>
                <div className="fd-metric-box">
                  <span>Potassium (kg/ha)</span>
                  <strong>{report.potassium}</strong>
                </div>
              </div>
            </div>

            {report.lab_remarks && (
              <div className="alert-success">
                <strong>Lab Remarks:</strong> {report.lab_remarks}
              </div>
            )}

            {crops.length > 0 && (
              <div>
                <h3 style={{ margin: '0 0 8px', fontSize: '1rem', color: 'var(--green-900)' }}>
                  Recommended Crops
                </h3>
                <div className="fd-list">
                  {crops.map((c) => (
                    <div key={c.id} className="fd-list-item">
                      <div>
                        <div className="fd-list-title">
                          {c.crop_name} ({c.season})
                        </div>
                        <div className="fd-list-sub">{c.rationale}</div>
                      </div>
                      <span className="fd-pill fd-pill-green">
                        {c.suitability_score}% · {c.suitability_level}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {fertilizers.length > 0 && (
              <div>
                <h3 style={{ margin: '0 0 8px', fontSize: '1rem', color: 'var(--green-900)' }}>
                  Fertilizer & Amendment Plan
                </h3>
                <div className="fd-list">
                  {fertilizers.map((f) => (
                    <div key={f.id} className="fd-list-item">
                      <div>
                        <div className="fd-list-title">
                          {f.nutrient_or_amendment} — {f.recommended_product} ({f.dosage_per_acre})
                        </div>
                        <div className="fd-list-sub">
                          {f.application_timing}
                          {f.organic_alternative ? ` · Organic: ${f.organic_alternative}` : ''}
                        </div>
                      </div>
                      <span
                        className={`fd-pill ${
                          f.current_level === 'low'
                            ? 'fd-pill-amber'
                            : f.current_level === 'optimal'
                              ? 'fd-pill-green'
                              : 'fd-pill-neutral'
                        }`}
                      >
                        {f.current_level}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default ReportDetailModal;
