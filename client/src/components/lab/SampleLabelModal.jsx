import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';

function SampleLabelModal({ sample, onClose }) {
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    if (!sample) return;
    if (sample.qrDataUrl) {
      setQrUrl(sample.qrDataUrl);
      return;
    }
    const payload = JSON.stringify({
      type: 'SMART_SOIL_SAMPLE',
      sampleCode: sample.sample_code,
      bookingCode: sample.booking_code,
    });
    QRCode.toDataURL(payload, { width: 240, margin: 2 })
      .then((url) => setQrUrl(url))
      .catch(() => setQrUrl(''));
  }, [sample]);

  if (!sample) return null;

  return (
    <div className="fd-modal-backdrop" role="dialog" aria-modal="true" aria-label="Printable Sample Label">
      <div className="fd-modal" style={{ maxWidth: '480px' }}>
        <div className="fd-modal-header no-print">
          <h2>Printable Sample Label</h2>
          <button type="button" className="fd-close-btn" onClick={onClose} aria-label="Close label">
            <X size={20} />
          </button>
        </div>

        <div
          id="printable-sample-label"
          style={{
            border: '2px dashed var(--green-800)',
            borderRadius: '12px',
            padding: '20px',
            backgroundColor: 'var(--white)',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: '0.78rem',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--green-800)',
              marginBottom: '6px',
            }}
          >
            Smart Soil · Official Sample Label
          </div>

          <h3 style={{ margin: '0 0 12px', fontSize: '1.35rem', color: 'var(--green-900)' }}>
            {sample.sample_code}
          </h3>

          {qrUrl && (
            <img
              src={qrUrl}
              alt={`QR code for ${sample.sample_code}`}
              style={{ width: '180px', height: '180px', margin: '0 auto 12px' }}
            />
          )}

          <div
            style={{
              textAlign: 'left',
              fontSize: '0.88rem',
              borderTop: '1px solid var(--border)',
              paddingTop: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <div>
              <strong>Booking ID:</strong> {sample.booking_code}
            </div>
            <div>
              <strong>Farmer:</strong> {sample.farmer_name}
            </div>
            <div>
              <strong>Farm:</strong> {sample.farm_name} ({sample.soil_type || 'Soil'})
            </div>
            <div>
              <strong>Laboratory:</strong> {sample.lab_name}
            </div>
            <div>
              <strong>Test Package:</strong> {sample.test_package}
            </div>
          </div>
        </div>

        <div
          className="no-print"
          style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}
        >
          <button type="button" className="btn btn-secondary fd-btn-sm" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary fd-btn-sm"
            onClick={() => window.print()}
          >
            <Printer size={16} />
            Print Label
          </button>
        </div>
      </div>
    </div>
  );
}

export default SampleLabelModal;
