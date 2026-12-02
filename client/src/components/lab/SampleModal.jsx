import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const SAMPLE_CONDITIONS = ['pending', 'acceptable', 'contaminated', 'insufficient'];

function SampleModal({ appointment, onClose, onSave }) {
  const [form, setForm] = useState({
    sampleCode: '',
    collectorName: '',
    sampleCondition: 'acceptable',
    nextStatus: 'sample_collected',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!appointment) return;
    setError('');
    setForm({
      sampleCode: appointment.sample_code || `SMP-${appointment.booking_code}`,
      collectorName: appointment.collector_name || '',
      sampleCondition: appointment.sample_condition || 'acceptable',
      nextStatus: appointment.status === 'testing' ? 'testing' : 'sample_collected',
      notes: appointment.sample_notes || '',
    });
  }, [appointment]);

  if (!appointment) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSave(appointment.id, form);
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not save sample record.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fd-modal-backdrop" role="dialog" aria-modal="true" aria-label="Manage Sample">
      <div className="fd-modal">
        <div className="fd-modal-header">
          <h2>Sample Management · {appointment.booking_code}</h2>
          <button type="button" className="fd-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="alert-error" style={{ marginBottom: '14px' }}>
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="sampleCode">Sample Code *</label>
              <input
                id="sampleCode"
                value={form.sampleCode}
                onChange={(e) => setForm((p) => ({ ...p, sampleCode: e.target.value }))}
                required
              />
            </div>

            <div className="fd-form-group">
              <label htmlFor="collectorName">Collector Name</label>
              <input
                id="collectorName"
                value={form.collectorName}
                onChange={(e) => setForm((p) => ({ ...p, collectorName: e.target.value }))}
                placeholder="e.g., Field Technician / Self Drop-off"
              />
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="sampleCondition">Sample Condition *</label>
              <select
                id="sampleCondition"
                value={form.sampleCondition}
                onChange={(e) => setForm((p) => ({ ...p, sampleCondition: e.target.value }))}
              >
                {SAMPLE_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>

            <div className="fd-form-group">
              <label htmlFor="nextStatus">Workflow Stage *</label>
              <select
                id="nextStatus"
                value={form.nextStatus}
                onChange={(e) => setForm((p) => ({ ...p, nextStatus: e.target.value }))}
              >
                <option value="sample_collected">Sample Collected / Received</option>
                <option value="testing">In Lab Testing</option>
              </select>
            </div>
          </div>

          <div className="fd-form-group">
            <label htmlFor="sampleNotes">Sample Notes</label>
            <textarea
              id="sampleNotes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Weight, moisture, packaging condition..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button type="button" className="btn btn-secondary fd-btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary fd-btn-sm" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Sample'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SampleModal;
