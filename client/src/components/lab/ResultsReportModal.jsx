import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import api from '../../services/api';

const OVERALL_STATUSES = ['poor', 'moderate', 'good', 'optimal'];

function ResultsReportModal({ appointment, isApproved, onClose, onSaveResults, onPublishReport }) {
  const [resultsForm, setResultsForm] = useState({
    testedBy: '',
    verifiedBy: '',
    ph: '',
    ec: '',
    organicCarbon: '',
    nitrogen: '',
    phosphorus: '',
    potassium: '',
    sulphur: '',
    zinc: '',
    iron: '',
    boron: '',
    additionalParameters: [],
  });
  const [reportForm, setReportForm] = useState({
    healthScore: '',
    overallStatus: 'good',
    labRemarks: '',
  });
  const [resultStatus, setResultStatus] = useState('draft');
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!appointment) return;
    setError('');
    setSuccess('');
    setResultStatus(appointment.result_status || 'draft');
    setResultsForm({
      testedBy: appointment.tested_by || '',
      verifiedBy: appointment.verified_by || '',
      ph: appointment.ph ?? '',
      ec: appointment.ec ?? '',
      organicCarbon: appointment.organic_carbon ?? '',
      nitrogen: appointment.nitrogen ?? '',
      phosphorus: appointment.phosphorus ?? '',
      potassium: appointment.potassium ?? '',
      sulphur: appointment.sulphur ?? '',
      zinc: appointment.zinc ?? '',
      iron: appointment.iron ?? '',
      boron: appointment.boron ?? '',
      additionalParameters: Array.isArray(appointment.additional_parameters)
        ? appointment.additional_parameters
        : [],
    });
    setReportForm({
      healthScore: appointment.health_score ?? '',
      overallStatus: appointment.overall_status || 'good',
      labRemarks: appointment.lab_remarks || '',
    });

    setLoadingHistory(true);
    api
      .get(`/lab/appointments/${appointment.id}/results`)
      .then((res) => {
        setHistory(res.data.data.history || []);
        if (res.data.data.result?.result_status) {
          setResultStatus(res.data.data.result.result_status);
        }
      })
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false));
  }, [appointment]);

  if (!appointment) return null;

  const isVerifiedOrPublished = ['verified', 'published'].includes(resultStatus);

  function addExtraParam() {
    setResultsForm((p) => ({
      ...p,
      additionalParameters: [...p.additionalParameters, { name: '', value: '', unit: 'mg/kg' }],
    }));
  }

  function updateExtraParam(idx, field, val) {
    setResultsForm((p) => ({
      ...p,
      additionalParameters: p.additionalParameters.map((item, i) =>
        i === idx ? { ...item, [field]: val } : item
      ),
    }));
  }

  function removeExtraParam(idx) {
    setResultsForm((p) => ({
      ...p,
      additionalParameters: p.additionalParameters.filter((_, i) => i !== idx),
    }));
  }

  async function submitResults(action) {
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await onSaveResults(appointment.id, {
        ...resultsForm,
        action,
      });
      const res = await api.get(`/lab/appointments/${appointment.id}/results`);
      setHistory(res.data.data.history || []);
      const nextStatus = res.data.data.result?.result_status || (action === 'verify' ? 'verified' : 'draft');
      setResultStatus(nextStatus);
      setSuccess(
        action === 'verify'
          ? 'Results reviewed and verified! You can now publish the finalized report below.'
          : 'Incomplete test record saved as draft.'
      );
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not save test results.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePublish(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await onPublishReport(appointment.id, {
        ...reportForm,
        healthScore: Number(reportForm.healthScore),
      });
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not publish report.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fd-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Test Results and Report Publication"
    >
      <div className="fd-modal" style={{ maxWidth: '720px' }}>
        <div className="fd-modal-header">
          <div>
            <h2>Soil Test Result Entry · {appointment.booking_code}</h2>
            <div className="fd-list-sub">
              Sample ID: <strong>{appointment.sample_code || `SMP-${appointment.booking_code}`}</strong>{' '}
              · Farm: <strong>{appointment.farm_name}</strong> · Farmer:{' '}
              <strong>{appointment.farmer_name}</strong>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className={`fd-pill ${isVerifiedOrPublished ? 'fd-pill-green' : 'fd-pill-amber'}`}>
              {resultStatus}
            </span>
            <button type="button" className="fd-close-btn" onClick={onClose} aria-label="Close modal">
              <X size={20} />
            </button>
          </div>
        </div>

        {error && (
          <div className="alert-error" style={{ marginBottom: '14px' }}>
            {error}
          </div>
        )}
        {success && (
          <div className="alert-success" style={{ marginBottom: '14px' }}>
            {success}
          </div>
        )}

        <form
          className="auth-form"
          onSubmit={(e) => {
            e.preventDefault();
            submitResults('verify');
          }}
        >
          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="testedBy">Testing Analyst Name *</label>
              <input
                id="testedBy"
                value={resultsForm.testedBy}
                onChange={(e) => setResultsForm((p) => ({ ...p, testedBy: e.target.value }))}
                placeholder="Lab technician / analyst"
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="verifiedBy">Verifying Staff Member</label>
              <input
                id="verifiedBy"
                value={resultsForm.verifiedBy}
                onChange={(e) => setResultsForm((p) => ({ ...p, verifiedBy: e.target.value }))}
                placeholder="Senior analyst / lab director"
              />
            </div>
          </div>

          <h3 style={{ margin: '6px 0 0', fontSize: '0.98rem', color: 'var(--green-900)' }}>
            Required Core Parameters
          </h3>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="ph">Soil pH (0 - 14)</label>
              <input
                id="ph"
                type="number"
                step="0.01"
                min="0"
                max="14"
                value={resultsForm.ph}
                onChange={(e) => setResultsForm((p) => ({ ...p, ph: e.target.value }))}
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="ec">Electrical Conductivity (dS/m)</label>
              <input
                id="ec"
                type="number"
                step="0.01"
                min="0"
                value={resultsForm.ec}
                onChange={(e) => setResultsForm((p) => ({ ...p, ec: e.target.value }))}
              />
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="organicCarbon">Organic Carbon (%)</label>
              <input
                id="organicCarbon"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={resultsForm.organicCarbon}
                onChange={(e) => setResultsForm((p) => ({ ...p, organicCarbon: e.target.value }))}
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="nitrogen">Nitrogen (kg/ha)</label>
              <input
                id="nitrogen"
                type="number"
                step="0.01"
                min="0"
                value={resultsForm.nitrogen}
                onChange={(e) => setResultsForm((p) => ({ ...p, nitrogen: e.target.value }))}
              />
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="phosphorus">Phosphorus (kg/ha)</label>
              <input
                id="phosphorus"
                type="number"
                step="0.01"
                min="0"
                value={resultsForm.phosphorus}
                onChange={(e) => setResultsForm((p) => ({ ...p, phosphorus: e.target.value }))}
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="potassium">Potassium (kg/ha)</label>
              <input
                id="potassium"
                type="number"
                step="0.01"
                min="0"
                value={resultsForm.potassium}
                onChange={(e) => setResultsForm((p) => ({ ...p, potassium: e.target.value }))}
              />
            </div>
          </div>

          <h3 style={{ margin: '6px 0 0', fontSize: '0.98rem', color: 'var(--green-900)' }}>
            Additional Laboratory-Tested Parameters (Optional)
          </h3>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="sulphur">Sulphur (mg/kg)</label>
              <input
                id="sulphur"
                type="number"
                step="0.01"
                min="0"
                value={resultsForm.sulphur}
                onChange={(e) => setResultsForm((p) => ({ ...p, sulphur: e.target.value }))}
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="zinc">Zinc (mg/kg)</label>
              <input
                id="zinc"
                type="number"
                step="0.01"
                min="0"
                value={resultsForm.zinc}
                onChange={(e) => setResultsForm((p) => ({ ...p, zinc: e.target.value }))}
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="iron">Iron (mg/kg)</label>
              <input
                id="iron"
                type="number"
                step="0.01"
                min="0"
                value={resultsForm.iron}
                onChange={(e) => setResultsForm((p) => ({ ...p, iron: e.target.value }))}
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="boron">Boron (mg/kg)</label>
              <input
                id="boron"
                type="number"
                step="0.01"
                min="0"
                value={resultsForm.boron}
                onChange={(e) => setResultsForm((p) => ({ ...p, boron: e.target.value }))}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>Custom Parameters</span>
              <button type="button" className="btn btn-secondary fd-btn-sm" onClick={addExtraParam}>
                <Plus size={14} /> Add Parameter
              </button>
            </div>
            {resultsForm.additionalParameters.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  placeholder="Parameter (e.g., Copper)"
                  value={item.name}
                  onChange={(e) => updateExtraParam(idx, 'name', e.target.value)}
                  style={{ flex: 2, padding: '8px', border: '1px solid var(--border)', borderRadius: '6px' }}
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Value"
                  value={item.value}
                  onChange={(e) => updateExtraParam(idx, 'value', e.target.value)}
                  style={{ flex: 1, padding: '8px', border: '1px solid var(--border)', borderRadius: '6px' }}
                />
                <input
                  placeholder="Unit"
                  value={item.unit}
                  onChange={(e) => updateExtraParam(idx, 'unit', e.target.value)}
                  style={{ flex: 1, padding: '8px', border: '1px solid var(--border)', borderRadius: '6px' }}
                />
                <button
                  type="button"
                  className="btn fd-btn-sm fd-btn-danger"
                  onClick={() => removeExtraParam(idx)}
                  aria-label="Remove parameter"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary fd-btn-sm"
              disabled={submitting || !isApproved || resultStatus === 'published'}
              onClick={() => submitResults('draft')}
            >
              Save as Draft
            </button>
            <button
              type="submit"
              className="btn btn-primary fd-btn-sm"
              disabled={submitting || !isApproved}
            >
              {submitting ? 'Saving...' : 'Review & Verify Results'}
            </button>
          </div>
        </form>

        <hr style={{ margin: '20px 0', border: 'none', borderTop: '1px solid var(--border)' }} />

        <form className="auth-form" onSubmit={handlePublish}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--green-900)' }}>
            Publish Finalized Soil Health Report
          </h3>
          {!isApproved && (
            <div className="alert-warning">
              Unapproved laboratories cannot publish soil reports.
            </div>
          )}
          {isApproved && !isVerifiedOrPublished && (
            <div className="alert-warning">
              Please review and verify all 6 required soil parameters above before publishing.
            </div>
          )}

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="healthScore">Health Score (0 - 100) *</label>
              <input
                id="healthScore"
                type="number"
                min="0"
                max="100"
                value={reportForm.healthScore}
                onChange={(e) => setReportForm((p) => ({ ...p, healthScore: e.target.value }))}
                required
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="overallStatus">Overall Soil Status *</label>
              <select
                id="overallStatus"
                value={reportForm.overallStatus}
                onChange={(e) => setReportForm((p) => ({ ...p, overallStatus: e.target.value }))}
              >
                {OVERALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="fd-form-group">
            <label htmlFor="labRemarks">Lab Remarks &amp; Advisory</label>
            <textarea
              id="labRemarks"
              rows={3}
              value={reportForm.labRemarks}
              onChange={(e) => setReportForm((p) => ({ ...p, labRemarks: e.target.value }))}
              placeholder="Summary of soil health and key recommendations..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" className="btn btn-secondary fd-btn-sm" onClick={onClose}>
              Close
            </button>
            <button
              type="submit"
              className="btn btn-primary fd-btn-sm"
              disabled={submitting || !isApproved || !isVerifiedOrPublished}
            >
              {appointment.report_id ? 'Update Published Report' : 'Publish Finalized Report'}
            </button>
          </div>
        </form>

        <hr style={{ margin: '20px 0', border: 'none', borderTop: '1px solid var(--border)' }} />

        <div>
          <h3 style={{ margin: '0 0 8px', fontSize: '0.98rem', color: 'var(--green-900)' }}>
            Result Entry History
          </h3>
          {loadingHistory ? (
            <p className="fd-list-sub">Loading result history...</p>
          ) : history.length === 0 ? (
            <p className="fd-list-sub">No result entries recorded yet.</p>
          ) : (
            <div className="fd-list">
              {history.map((h) => (
                <div key={h.id} className="fd-list-item">
                  <div>
                    <div className="fd-list-title" style={{ textTransform: 'capitalize' }}>
                      {h.action.replace(/_/g, ' ')}
                    </div>
                    <div className="fd-list-sub">Staff: {h.staff_name || 'Lab Staff'}</div>
                  </div>
                  <div className="fd-list-sub">
                    {new Date(h.created_at).toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ResultsReportModal;
