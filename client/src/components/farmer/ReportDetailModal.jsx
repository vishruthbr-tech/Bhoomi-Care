import { useState } from 'react';
import { Download, X } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

function formatDate(val) {
  if (!val) return '—';
  return new Date(val).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function ReportDetailModal({ reportData, loading, onClose }) {
  const { t } = useLanguage();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  if (!loading && !reportData) return null;

  const report = reportData?.report;
  const parameters = reportData?.parameters || [];
  const crops = reportData?.cropRecommendations || [];
  const fertilizers = reportData?.fertilizerGuidelines || [];

  async function handleDownloadPdf() {
    if (!report) return;
    setDownloading(true);
    setDownloadError('');
    try {
      const res = await api.get(`/reports/${report.id}/pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Soil-Report-${report.report_code}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (_err) {
      setDownloadError('Could not download PDF report.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="fd-modal-backdrop" role="dialog" aria-modal="true" aria-label="Soil Report Detail">
      <div className="fd-modal" style={{ maxWidth: '780px' }}>
        <div className="fd-modal-header">
          <h2>
            {loading
              ? t('common.loading')
              : `${t('report.title')} · ${report.report_code}`}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {!loading && report && (
              <button
                type="button"
                className="btn btn-primary fd-btn-sm"
                onClick={handleDownloadPdf}
                disabled={downloading}
              >
                <Download size={15} />
                {downloading ? t('common.loading') : t('report.downloadPdf')}
              </button>
            )}
            <button type="button" className="fd-close-btn" onClick={onClose} aria-label="Close report">
              <X size={20} />
            </button>
          </div>
        </div>

        {downloadError && (
          <div className="alert-error" style={{ marginBottom: '12px' }}>
            {downloadError}
          </div>
        )}

        {loading ? (
          <p className="fd-empty">Fetching verified soil test results and report details...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Top Summary & QR Code */}
            <div className="fd-list-item" style={{ backgroundColor: 'var(--green-50)', alignItems: 'center' }}>
              <div>
                <div className="fd-list-title">
                  {report.farm_name} ({report.soil_type} · {report.area_acres} acres)
                </div>
                <div className="fd-list-sub">
                  Sample ID: <strong>{report.sample_code || '—'}</strong> · Booking:{' '}
                  <strong>{report.booking_code}</strong>
                </div>
                <div className="fd-list-sub">
                  Tested: {formatDate(report.tested_at)} · Published:{' '}
                  {formatDate(report.published_at)}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--green-900)' }}>
                    {report.health_score}/100
                  </div>
                  <span className="fd-pill fd-pill-green">{report.overall_status}</span>
                </div>
                {report.qrDataUrl && (
                  <img
                    src={report.qrDataUrl}
                    alt={`QR for ${report.report_code}`}
                    style={{ width: '74px', height: '74px', borderRadius: '6px' }}
                  />
                )}
              </div>
            </div>

            {/* Farmer & Laboratory Details */}
            <div className="auth-grid-2">
              <div className="fd-list-item">
                <div>
                  <div className="fd-list-title">{t('report.farmerSection')}</div>
                  <div className="fd-list-sub">
                    <strong>{report.farmer_name}</strong> ({report.farmer_phone || '—'})
                  </div>
                  <div className="fd-list-sub">
                    {report.farmer_village ? `${report.farmer_village}, ` : ''}
                    {report.farmer_district || report.district}, {report.farmer_state || report.state}
                  </div>
                  <div className="fd-list-sub">
                    Irrigation: {report.irrigation_type || '—'} · Prev. Crop:{' '}
                    {report.previous_crop || '—'}
                  </div>
                </div>
              </div>

              <div className="fd-list-item">
                <div>
                  <div className="fd-list-title">{t('report.labSection')}</div>
                  <div className="fd-list-sub">
                    <strong>{report.lab_name}</strong>
                  </div>
                  <div className="fd-list-sub">
                    License: {report.license_number || '—'} · Phone: {report.lab_phone || '—'}
                  </div>
                  <div className="fd-list-sub">
                    {report.lab_address || `${report.lab_district}, ${report.lab_state}`}
                  </div>
                </div>
              </div>
            </div>

            {/* Soil Parameter Analysis Table */}
            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1rem', color: 'var(--green-900)' }}>
                {t('report.analysisSection')}
              </h3>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>{t('report.colParameter')}</th>
                      <th>{t('report.colMeasured')}</th>
                      <th>{t('report.colUnit')}</th>
                      <th>{t('report.colReference')}</th>
                      <th>{t('report.colInterpretation')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parameters.map((p) => (
                      <tr key={p.key}>
                        <td>
                          <strong>{p.parameter}</strong>
                        </td>
                        <td>
                          <strong>{p.value}</strong>
                        </td>
                        <td>{p.unit}</td>
                        <td>{p.referenceRange}</td>
                        <td>
                          <strong>{t(`report.status.${p.status}`, p.status)}:</strong>{' '}
                          {p.interpretation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Laboratory Verification Details */}
            <div className="fd-list-item" style={{ backgroundColor: 'var(--green-50)' }}>
              <div>
                <div className="fd-list-title">{t('report.verificationSection')}</div>
                <div className="fd-list-sub">
                  Tested By: <strong>{report.tested_by || '—'}</strong> · Verified By:{' '}
                  <strong>{report.verified_by || report.tested_by || '—'}</strong> (
                  {formatDate(report.verified_at || report.published_at)})
                </div>
                {report.lab_remarks && (
                  <div className="fd-list-sub" style={{ marginTop: '4px' }}>
                    <strong>Remarks:</strong> {report.lab_remarks}
                  </div>
                )}
              </div>
              <span className="fd-pill fd-pill-green">{report.result_status || 'verified'}</span>
            </div>

            {/* Crop Recommendations */}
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

            {/* Fertilizer Guidelines */}
            {fertilizers.length > 0 && (
              <div>
                <h3 style={{ margin: '0 0 8px', fontSize: '1rem', color: 'var(--green-900)' }}>
                  Fertilizer &amp; Amendment Plan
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
