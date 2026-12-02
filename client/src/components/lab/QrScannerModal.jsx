import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, QrCode, Search, Upload, X } from 'lucide-react';
import api from '../../services/api';

const WORKFLOW_STAGES = [
  { id: 'appointment_confirmed', label: '1. Appointment confirmed' },
  { id: 'sample_collected', label: '2. Sample collected' },
  { id: 'sample_received', label: '3. Sample received by laboratory' },
  { id: 'testing_in_progress', label: '4. Testing in progress' },
  { id: 'testing_completed', label: '5. Testing completed' },
  { id: 'report_published', label: '6. Report published' },
];

function QrScannerModal({ isOpen, onClose, onStatusUpdated }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [scannedSample, setScannedSample] = useState(null);
  const [statusForm, setStatusForm] = useState({
    status: 'sample_received',
    sampleCondition: 'acceptable',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setScannedSample(null);
      setError('');
      setSuccess('');
    }
    return () => stopCamera();
  }, [isOpen, stopCamera]);

  const lookupSample = useCallback(
    async (rawCode) => {
      if (!rawCode) return;
      setLoading(true);
      setError('');
      setSuccess('');
      try {
        const res = await api.get(`/samples/scan/${encodeURIComponent(rawCode)}`);
        const sample = res.data.data.sample;
        setScannedSample(sample);
        setStatusForm({
          status: sample.sample_status || 'sample_received',
          sampleCondition: sample.sample_condition || 'acceptable',
          notes: '',
        });
        stopCamera();
      } catch (err) {
        setScannedSample(null);
        setError(err.response?.data?.message || 'Could not retrieve sample details.');
      } finally {
        setLoading(false);
      }
    },
    [stopCamera]
  );

  async function startCamera() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const scanFrame = () => {
        if (!videoRef.current || !canvasRef.current || !streamRef.current) return;
        const video = videoRef.current;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          const canvas = canvasRef.current;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          if (code && code.data) {
            lookupSample(code.data);
            return;
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (_err) {
      setError(
        'Camera access was denied or unavailable. You can upload a QR image or enter the Sample ID below.'
      );
      stopCamera();
    }
  }

  function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          lookupSample(code.data);
        } else {
          setError('No valid QR code found in the uploaded image.');
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  async function handleUpdateStatus(e) {
    e.preventDefault();
    if (!scannedSample) return;
    setError('');
    setSuccess('');
    setUpdating(true);
    try {
      const res = await api.patch(
        `/samples/${encodeURIComponent(scannedSample.sample_code)}/status`,
        statusForm
      );
      setScannedSample(res.data.data.sample);
      setSuccess(res.data.message || 'Sample status updated.');
      if (onStatusUpdated) await onStatusUpdated();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update sample status.');
    } finally {
      setUpdating(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fd-modal-backdrop" role="dialog" aria-modal="true" aria-label="QR Sample Scanner">
      <div className="fd-modal">
        <div className="fd-modal-header">
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <QrCode size={22} />
            Scan Sample QR Code
          </h2>
          <button type="button" className="fd-close-btn" onClick={onClose} aria-label="Close scanner">
            <X size={20} />
          </button>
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

        {/* Camera & Upload Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
          {!cameraActive ? (
            <button type="button" className="btn btn-primary fd-btn-sm" onClick={startCamera}>
              <Camera size={16} />
              Start Camera Scan
            </button>
          ) : (
            <button type="button" className="btn btn-secondary fd-btn-sm" onClick={stopCamera}>
              Stop Camera
            </button>
          )}

          <label className="btn btn-secondary fd-btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={16} />
            Scan QR Image
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              style={{ display: 'none' }}
            />
          </label>
        </div>

        {cameraActive && (
          <div style={{ marginBottom: '14px', textAlign: 'center' }}>
            <video
              ref={videoRef}
              style={{
                width: '100%',
                maxHeight: '260px',
                borderRadius: '10px',
                backgroundColor: '#000',
              }}
              playsInline
              muted
            />
            <canvas ref={canvasRef} style={{ display: 'none' }} />
          </div>
        )}

        {/* Manual Lookup */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookupSample(manualCode);
          }}
          style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}
        >
          <input
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Or enter Sample ID (e.g., SMP-2026-XXXXXX)..."
            style={{
              flex: 1,
              padding: '10px 12px',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
            }}
          />
          <button type="submit" className="btn btn-secondary fd-btn-sm" disabled={loading}>
            <Search size={15} />
            {loading ? 'Searching...' : 'Lookup'}
          </button>
        </form>

        {/* Scanned Sample Details & Status Updater */}
        {scannedSample && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="fd-list-item" style={{ backgroundColor: 'var(--green-50)' }}>
              <div>
                <div className="fd-list-title">
                  {scannedSample.sample_code} · {scannedSample.farm_name}
                </div>
                <div className="fd-list-sub">
                  Booking: {scannedSample.booking_code} · Farmer: {scannedSample.farmer_name} (
                  {scannedSample.farmer_phone})
                </div>
                <div className="fd-list-sub">
                  Package: {scannedSample.test_package} · Soil: {scannedSample.soil_type}
                </div>
              </div>
              <span className="fd-pill fd-pill-green">
                {scannedSample.sample_status?.replace(/_/g, ' ')}
              </span>
            </div>

            <form className="auth-form" onSubmit={handleUpdateStatus}>
              <div className="auth-grid-2">
                <div className="fd-form-group">
                  <label htmlFor="scanSampleStatus">Update Workflow Status *</label>
                  <select
                    id="scanSampleStatus"
                    value={statusForm.status}
                    onChange={(e) => setStatusForm((p) => ({ ...p, status: e.target.value }))}
                  >
                    {WORKFLOW_STAGES.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fd-form-group">
                  <label htmlFor="scanSampleCondition">Sample Condition</label>
                  <select
                    id="scanSampleCondition"
                    value={statusForm.sampleCondition}
                    onChange={(e) =>
                      setStatusForm((p) => ({ ...p, sampleCondition: e.target.value }))
                    }
                  >
                    <option value="pending">pending</option>
                    <option value="acceptable">acceptable</option>
                    <option value="contaminated">contaminated</option>
                    <option value="insufficient">insufficient</option>
                  </select>
                </div>
              </div>

              <div className="fd-form-group">
                <label htmlFor="scanNotes">Status Update Notes</label>
                <input
                  id="scanNotes"
                  value={statusForm.notes}
                  onChange={(e) => setStatusForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Optional analyst / receiving notes..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary fd-btn-sm" disabled={updating}>
                  {updating ? 'Updating...' : 'Update Sample Status'}
                </button>
              </div>
            </form>

            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: '0.98rem', color: 'var(--green-900)' }}>
                Timestamped Sample History
              </h3>
              <div className="fd-list">
                {(scannedSample.history || []).map((h) => (
                  <div key={h.id} className="fd-list-item">
                    <div>
                      <div className="fd-list-title" style={{ textTransform: 'capitalize' }}>
                        {h.status.replace(/_/g, ' ')}
                      </div>
                      <div className="fd-list-sub">{h.notes}</div>
                    </div>
                    <div className="fd-list-sub" style={{ textAlign: 'right' }}>
                      {new Date(h.created_at).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default QrScannerModal;
