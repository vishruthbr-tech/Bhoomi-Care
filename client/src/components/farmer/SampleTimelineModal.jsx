import { CheckCircle2, Circle, X } from 'lucide-react';

const WORKFLOW_STAGES = [
  { id: 'appointment_confirmed', label: '1. Appointment confirmed' },
  { id: 'sample_collected', label: '2. Sample collected' },
  { id: 'sample_received', label: '3. Sample received by laboratory' },
  { id: 'testing_in_progress', label: '4. Testing in progress' },
  { id: 'testing_completed', label: '5. Testing completed' },
  { id: 'report_published', label: '6. Report published' },
];

function SampleTimelineModal({ sampleData, loading, onClose }) {
  if (!loading && !sampleData) return null;

  const currentIdx = WORKFLOW_STAGES.findIndex((s) => s.id === sampleData?.sample_status);

  return (
    <div className="fd-modal-backdrop" role="dialog" aria-modal="true" aria-label="Sample Tracking Timeline">
      <div className="fd-modal">
        <div className="fd-modal-header">
          <h2>
            {loading ? 'Loading Sample Tracking...' : `Sample Tracking · ${sampleData.sample_code}`}
          </h2>
          <button type="button" className="fd-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <p className="fd-empty">Fetching sample QR details and timestamped history...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="fd-list-item" style={{ backgroundColor: 'var(--green-50)' }}>
              <div>
                <div className="fd-list-title">
                  {sampleData.farm_name} · {sampleData.booking_code}
                </div>
                <div className="fd-list-sub">
                  Lab: {sampleData.lab_name} · Condition: {sampleData.sample_condition}
                </div>
              </div>
              {sampleData.qrDataUrl && (
                <img
                  src={sampleData.qrDataUrl}
                  alt={`QR for ${sampleData.sample_code}`}
                  style={{ width: '76px', height: '76px', borderRadius: '6px' }}
                />
              )}
            </div>

            <div>
              <h3 style={{ margin: '0 0 10px', fontSize: '1rem', color: 'var(--green-900)' }}>
                6-Stage Sample Progress
              </h3>
              <div className="fd-list">
                {WORKFLOW_STAGES.map((stage, idx) => {
                  const completed = currentIdx >= idx;
                  return (
                    <div
                      key={stage.id}
                      className={`fd-list-item ${completed ? 'fd-list-item-unread' : ''}`}
                      style={{ alignItems: 'center' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {completed ? (
                          <CheckCircle2 size={18} color="var(--green-700)" />
                        ) : (
                          <Circle size={18} color="var(--text-secondary)" />
                        )}
                        <span style={{ fontWeight: completed ? 700 : 500 }}>{stage.label}</span>
                      </div>
                      <span className={`fd-pill ${completed ? 'fd-pill-green' : 'fd-pill-neutral'}`}>
                        {completed ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1rem', color: 'var(--green-900)' }}>
                Timestamped History
              </h3>
              {(sampleData.history || []).length === 0 ? (
                <p className="fd-empty">No timestamped transitions logged yet.</p>
              ) : (
                <div className="fd-list">
                  {sampleData.history.map((h) => (
                    <div key={h.id} className="fd-list-item">
                      <div>
                        <div className="fd-list-title" style={{ textTransform: 'capitalize' }}>
                          {h.status.replace(/_/g, ' ')}
                        </div>
                        <div className="fd-list-sub">{h.notes}</div>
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
        )}
      </div>
    </div>
  );
}

export default SampleTimelineModal;
