import { useCallback, useEffect, useState } from 'react';
import { BookmarkCheck, Info, Leaf, Sprout, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

const SOIL_TYPES = ['Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Loamy', 'Clay', 'Other'];
const IRRIGATION_TYPES = ['Rainfed', 'Canal', 'Borewell', 'Drip', 'Sprinkler', 'Other'];
const SEASONS = [
  { value: 'Kharif', label: 'Kharif (Rainy / Monsoon)' },
  { value: 'Rabi', label: 'Rabi (Winter)' },
  { value: 'Zaid', label: 'Zaid (Summer)' },
  { value: 'Perennial', label: 'Perennial (Year-round)' },
  { value: 'All', label: 'All Seasons' },
];

function getLevelPill(level) {
  if (level === 'high') return 'fd-pill fd-pill-green';
  if (level === 'moderate') return 'fd-pill fd-pill-amber';
  return 'fd-pill fd-pill-neutral';
}

function CropRecommendationTab({ farms = [], reports = [], profile = null }) {
  const { t } = useLanguage();
  const [catalog, setCatalog] = useState([]);
  const [savedList, setSavedList] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [selectedReportId, setSelectedReportId] = useState('');

  const [form, setForm] = useState({
    ph: '',
    nitrogen: '',
    phosphorus: '',
    potassium: '',
    organicCarbon: '',
    ec: '',
    soilType: 'Loamy',
    irrigationType: 'Rainfed',
    season: 'Rabi',
    district: profile?.district || '',
    state: profile?.state || '',
    cropPreferences: [],
  });

  const [advisory, setAdvisory] = useState(null);
  const [saveTitle, setSaveTitle] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadCatalogAndSaved = useCallback(async () => {
    try {
      const [catRes, savedRes] = await Promise.all([
        api.get('/recommendations/catalog'),
        api.get('/recommendations/saved'),
      ]);
      setCatalog(catRes.data.data.crops || []);
      setSavedList(savedRes.data.data.savedRecommendations || []);
    } catch (_err) {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    loadCatalogAndSaved();
  }, [loadCatalogAndSaved]);

  function handleSelectFarm(farmIdVal) {
    setSelectedFarmId(farmIdVal);
    const farm = farms.find((f) => String(f.id) === String(farmIdVal));
    if (farm) {
      setForm((p) => ({
        ...p,
        soilType: farm.soil_type || p.soilType,
        irrigationType: farm.irrigation_type || p.irrigationType,
        district: farm.district || p.district,
        state: farm.state || p.state,
      }));
    }
  }

  function handleSelectReport(reportIdVal) {
    setSelectedReportId(reportIdVal);
    const rep = reports.find((r) => String(r.id) === String(reportIdVal));
    if (rep) {
      setForm((p) => ({
        ...p,
        ph: rep.ph ?? p.ph,
        nitrogen: rep.nitrogen ?? p.nitrogen,
        phosphorus: rep.phosphorus ?? p.phosphorus,
        potassium: rep.potassium ?? p.potassium,
        organicCarbon: rep.organic_carbon ?? p.organicCarbon,
        ec: rep.ec ?? p.ec,
      }));
      if (rep.farm_id) {
        handleSelectFarm(String(rep.farm_id));
      }
    }
  }

  function togglePreference(cropName) {
    setForm((p) => {
      const exists = p.cropPreferences.includes(cropName);
      return {
        ...p,
        cropPreferences: exists
          ? p.cropPreferences.filter((c) => c !== cropName)
          : [...p.cropPreferences, cropName],
      };
    });
  }

  async function handleGenerate(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setGenerating(true);
    try {
      const res = await api.post('/recommendations/generate', {
        farmId: selectedFarmId ? Number(selectedFarmId) : null,
        reportId: selectedReportId ? Number(selectedReportId) : null,
        ...form,
        ph: Number(form.ph),
        nitrogen: Number(form.nitrogen),
        phosphorus: Number(form.phosphorus),
        potassium: Number(form.potassium),
      });
      const result = res.data.data.advisory;
      setAdvisory(result);
      const farmLabel = farms.find((f) => String(f.id) === String(selectedFarmId))?.farm_name || 'My Farm';
      setSaveTitle(`${form.season} Advisory — ${farmLabel}`);
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not generate crop recommendations.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!advisory) return;
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const res = await api.post('/recommendations/save', {
        farmId: selectedFarmId ? Number(selectedFarmId) : null,
        reportId: selectedReportId ? Number(selectedReportId) : null,
        title: saveTitle || `${form.season} Crop Advisory`,
        inputs: advisory.inputs,
        recommendedCrops: advisory.recommendedCrops,
        soilManagementSuggestions: advisory.soilManagementSuggestions,
        advisoryDisclaimer: advisory.advisoryDisclaimer,
      });
      setFeedback(res.data.message || 'Saved recommendation.');
      await loadCatalogAndSaved();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save recommendation.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSaved(id) {
    try {
      await api.delete(`/recommendations/saved/${id}`);
      await loadCatalogAndSaved();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete saved recommendation.');
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="fd-panel">
        <div className="fd-panel-header">
          <h2>
            <Leaf size={18} />
            {t('crops.title')}
          </h2>
        </div>

        <div className="alert-warning" style={{ marginBottom: '16px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
          <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            Recommendations use expert-reviewed agronomic rules for soil pH, NPK, soil type,
            irrigation, and season. Always treat results as advisory alongside local weather and
            agronomist guidance.
          </span>
        </div>

        {error && (
          <div className="alert-error" style={{ marginBottom: '14px' }}>
            {error}
          </div>
        )}
        {feedback && (
          <div className="alert-success" style={{ marginBottom: '14px' }}>
            {feedback}
          </div>
        )}

        <form className="auth-form" onSubmit={handleGenerate}>
          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="recFarm">Pre-fill from Registered Farm (Optional)</label>
              <select
                id="recFarm"
                value={selectedFarmId}
                onChange={(e) => handleSelectFarm(e.target.value)}
              >
                <option value="">-- Enter manually --</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.farm_name} ({f.soil_type}, {f.irrigation_type}, {f.district})
                  </option>
                ))}
              </select>
            </div>

            <div className="fd-form-group">
              <label htmlFor="recReport">Pre-fill from Verified Soil Report (Optional)</label>
              <select
                id="recReport"
                value={selectedReportId}
                onChange={(e) => handleSelectReport(e.target.value)}
              >
                <option value="">-- Enter soil values manually --</option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.report_code} — {r.farm_name} (pH {r.ph}, N:{r.nitrogen})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="recPh">Soil pH (0 - 14) *</label>
              <input
                id="recPh"
                type="number"
                step="0.01"
                min="0"
                max="14"
                value={form.ph}
                onChange={(e) => setForm((p) => ({ ...p, ph: e.target.value }))}
                required
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="recN">Nitrogen (kg/ha) *</label>
              <input
                id="recN"
                type="number"
                step="0.01"
                min="0"
                value={form.nitrogen}
                onChange={(e) => setForm((p) => ({ ...p, nitrogen: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="recP">Phosphorus (kg/ha) *</label>
              <input
                id="recP"
                type="number"
                step="0.01"
                min="0"
                value={form.phosphorus}
                onChange={(e) => setForm((p) => ({ ...p, phosphorus: e.target.value }))}
                required
              />
            </div>
            <div className="fd-form-group">
              <label htmlFor="recK">Potassium (kg/ha) *</label>
              <input
                id="recK"
                type="number"
                step="0.01"
                min="0"
                value={form.potassium}
                onChange={(e) => setForm((p) => ({ ...p, potassium: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="recSoilType">Soil Type *</label>
              <select
                id="recSoilType"
                value={form.soilType}
                onChange={(e) => setForm((p) => ({ ...p, soilType: e.target.value }))}
              >
                {SOIL_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="fd-form-group">
              <label htmlFor="recSeason">Target Season *</label>
              <select
                id="recSeason"
                value={form.season}
                onChange={(e) => setForm((p) => ({ ...p, season: e.target.value }))}
              >
                {SEASONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="auth-grid-2">
            <div className="fd-form-group">
              <label htmlFor="recIrrigation">Irrigation Type *</label>
              <select
                id="recIrrigation"
                value={form.irrigationType}
                onChange={(e) => setForm((p) => ({ ...p, irrigationType: e.target.value }))}
              >
                {IRRIGATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="fd-form-group">
              <label htmlFor="recLocation">Farm Location (District, State)</label>
              <input
                id="recLocation"
                value={`${form.district}${form.state ? `, ${form.state}` : ''}`}
                onChange={(e) => {
                  const [d = '', s = ''] = e.target.value.split(',');
                  setForm((p) => ({ ...p, district: d.trim(), state: s.trim() }));
                }}
                placeholder="e.g., Anand, Gujarat"
              />
            </div>
          </div>

          <div className="fd-form-group">
            <label>Crop Preferences (Optional — prioritized if selected)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {catalog.map((c) => {
                const selected = form.cropPreferences.includes(c.cropName);
                return (
                  <button
                    key={c.cropName}
                    type="button"
                    className={`fd-tab ${selected ? 'fd-tab-active' : ''}`}
                    style={{ border: '1px solid var(--border)', padding: '5px 10px', minHeight: '32px', fontSize: '0.84rem' }}
                    onClick={() => togglePreference(c.cropName)}
                  >
                    {c.cropName}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={generating}>
              <Sprout size={16} />
              {generating ? 'Evaluating Agronomic Rules...' : 'Generate Crop Recommendations'}
            </button>
          </div>
        </form>
      </div>

      {/* Advisory Results */}
      {advisory && (
        <div className="fd-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="fd-panel-header" style={{ marginBottom: 0 }}>
            <h2>Recommended Crops ({advisory.recommendedCrops.length})</h2>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                value={saveTitle}
                onChange={(e) => setSaveTitle(e.target.value)}
                placeholder="Title to save..."
                style={{ padding: '7px 10px', border: '1px solid var(--border)', borderRadius: '6px' }}
              />
              <button
                type="button"
                className="btn btn-primary fd-btn-sm"
                onClick={handleSave}
                disabled={saving}
              >
                <BookmarkCheck size={15} />
                {saving ? 'Saving...' : 'Save Recommendation'}
              </button>
            </div>
          </div>

          <div className="alert-warning">{advisory.advisoryDisclaimer}</div>

          <div className="fd-grid-2">
            {advisory.recommendedCrops.map((crop) => (
              <div key={crop.cropName} className="fd-farm-card">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <h3 className="fd-farm-title" style={{ margin: 0 }}>
                      {crop.cropName}
                      {crop.isPreferredMatch && (
                        <span className="fd-pill fd-pill-green" style={{ marginLeft: '8px' }}>
                          Preferred
                        </span>
                      )}
                    </h3>
                    <span className={getLevelPill(crop.suitabilityLevel)}>
                      {crop.suitabilityScore}% · {crop.suitabilityLevel}
                    </span>
                  </div>
                  <div className="fd-list-sub" style={{ marginBottom: '8px' }}>
                    <strong>Season:</strong> {crop.season} · <strong>Ideal pH:</strong>{' '}
                    {crop.suitabilityConditions.idealPh} · <strong>Soils:</strong>{' '}
                    {crop.suitabilityConditions.preferredSoils.join(', ')}
                  </div>
                  <div className="fd-list-sub" style={{ marginBottom: '6px' }}>
                    <strong>Why Recommended:</strong> {crop.rationale}
                  </div>
                  <div className="fd-list-sub">
                    <strong>Agricultural Guidance:</strong> {crop.agriculturalGuidance}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div>
            <h3 style={{ margin: '6px 0 10px', color: 'var(--green-900)' }}>
              Soil-Management Suggestions
            </h3>
            <div className="fd-list">
              {advisory.soilManagementSuggestions.map((s, idx) => (
                <div key={idx} className="fd-list-item">
                  <div>
                    <div className="fd-list-title">{s.area}</div>
                    <div className="fd-list-sub">{s.recommendation}</div>
                  </div>
                  <span
                    className={`fd-pill ${
                      s.severity === 'optimal' ? 'fd-pill-green' : 'fd-pill-amber'
                    }`}
                  >
                    {s.severity.replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Saved Recommendations */}
      <div className="fd-panel">
        <div className="fd-panel-header">
          <h2>Saved Crop Recommendations ({savedList.length})</h2>
        </div>
        {savedList.length === 0 ? (
          <div className="fd-empty">No saved crop recommendations yet.</div>
        ) : (
          <div className="fd-list">
            {savedList.map((item) => (
              <div key={item.id} className="fd-list-item">
                <div>
                  <div className="fd-list-title">{item.title}</div>
                  <div className="fd-list-sub">
                    {item.farm_name ? `Farm: ${item.farm_name} · ` : ''}
                    pH {item.inputs?.ph} · Season: {item.inputs?.season} · Top crop:{' '}
                    {item.recommended_crops?.[0]?.cropName || '—'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary fd-btn-sm"
                    onClick={() =>
                      setAdvisory({
                        inputs: item.inputs,
                        recommendedCrops: item.recommended_crops,
                        soilManagementSuggestions: item.soil_management_suggestions,
                        advisoryDisclaimer: item.advisory_disclaimer,
                      })
                    }
                  >
                    View
                  </button>
                  <button
                    type="button"
                    className="btn fd-btn-sm fd-btn-danger"
                    onClick={() => handleDeleteSaved(item.id)}
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default CropRecommendationTab;
