import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const SOIL_TYPES = ['Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Loamy', 'Clay', 'Other'];
const IRRIGATION_TYPES = ['Rainfed', 'Canal', 'Borewell', 'Drip', 'Sprinkler', 'Other'];

const EMPTY_FORM = {
  farmName: '',
  areaAcres: '',
  village: '',
  district: '',
  state: '',
  soilType: 'Loamy',
  irrigationType: 'Rainfed',
  previousCrop: '',
};

function FarmModal({ isOpen, initialFarm, defaultLocation, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialFarm) {
      setForm({
        farmName: initialFarm.farm_name || '',
        areaAcres: initialFarm.area_acres ?? '',
        village: initialFarm.village || '',
        district: initialFarm.district || '',
        state: initialFarm.state || '',
        soilType: initialFarm.soil_type || 'Loamy',
        irrigationType: initialFarm.irrigation_type || 'Rainfed',
        previousCrop: initialFarm.previous_crop || '',
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        village: defaultLocation?.village || '',
        district: defaultLocation?.district || '',
        state: defaultLocation?.state || '',
      });
    }
  }, [isOpen, initialFarm, defaultLocation]);

  if (!isOpen) return null;

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSave(
        {
          ...form,
          areaAcres: Number(form.areaAcres),
        },
        initialFarm?.id || null
      );
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not save farm details.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fd-modal-backdrop" role="dialog" aria-modal="true" aria-label="Farm Details">
      <div className="fd-modal">
        <div className="fd-modal-header">
          <h2>{initialFarm ? 'Edit Farm Details' : 'Add New Farm'}</h2>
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
              <label htmlFor="farmName">Farm / Plot Name *</label>
              <input
                id="farmName"
                name="farmName"
                value={form.farmName}
                onChange={handleChange}
                placeholder="e.g., East Canal Plot"
                required
              />
            </div>

            <div className="fd-form-group">
              <label htmlFor="areaAcres">Land Area (Acres) *</label>
              <input
                id="areaAcres"
                name="areaAcres"
                type="number"
                step="0.01"
                min="0.01"
                value={form.areaAcres}
                onChange={handleChange}
                placeholder="e.g., 4.5"
                required
              />
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="village">Village / Locality</label>
              <input
                id="village"
                name="village"
                value={form.village}
                onChange={handleChange}
                placeholder="e.g., Kheda"
              />
            </div>

            <div className="fd-form-group">
              <label htmlFor="district">District *</label>
              <input
                id="district"
                name="district"
                value={form.district}
                onChange={handleChange}
                placeholder="e.g., Anand"
                required
              />
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="state">State *</label>
              <input
                id="state"
                name="state"
                value={form.state}
                onChange={handleChange}
                placeholder="e.g., Gujarat"
                required
              />
            </div>

            <div className="fd-form-group">
              <label htmlFor="previousCrop">Previous / Current Crop</label>
              <input
                id="previousCrop"
                name="previousCrop"
                value={form.previousCrop}
                onChange={handleChange}
                placeholder="e.g., Wheat, Rice, Cotton"
              />
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="soilType">Soil Type *</label>
              <select id="soilType" name="soilType" value={form.soilType} onChange={handleChange}>
                {SOIL_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="fd-form-group">
              <label htmlFor="irrigationType">Irrigation Type *</label>
              <select
                id="irrigationType"
                name="irrigationType"
                value={form.irrigationType}
                onChange={handleChange}
              >
                {IRRIGATION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button type="button" className="btn btn-secondary fd-btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary fd-btn-sm" disabled={submitting}>
              {submitting ? 'Saving...' : initialFarm ? 'Save Changes' : 'Add Farm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default FarmModal;
