import { useCallback, useEffect, useState } from 'react';
import { BookmarkCheck, Calculator, Database, Edit3, Info, Trash2 } from 'lucide-react';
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

function FertilizerCalculatorTab({ farms = [], reports = [] }) {
  const { t } = useLanguage();
  const [guidelines, setGuidelines] = useState({ crops: [], units: [] });
  const [history, setHistory] = useState([]);

  const [inputMode, setInputMode] = useState(reports.length > 0 ? 'auto' : 'manual');
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [selectedReportId, setSelectedReportId] = useState(
    reports.length > 0 ? String(reports[0].id) : ''
  );
  const [form, setForm] = useState({
    cropName: 'Wheat',
    areaValue: '',
    areaUnit: 'acres',
    nitrogen: '',
    phosphorus: '',
    potassium: '',
    ph: '',
  });

  const [result, setResult] = useState(null);
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadGuidelinesAndHistory = useCallback(async () => {
    try {
      const [guideRes, histRes] = await Promise.all([
        api.get('/fertilizer/guidelines'),
        api.get('/fertilizer/history'),
      ]);
      setGuidelines(guideRes.data.data || { crops: [], units: [] });
      setHistory(histRes.data.data.history || []);
    } catch (_err) {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    loadGuidelinesAndHistory();
  }, [loadGuidelinesAndHistory]);

  const applyReportToForm = useCallback(
    (reportIdVal) => {
      setSelectedReportId(reportIdVal);
      const rep = reports.find((r) => String(r.id) === String(reportIdVal));
      if (!rep) return;

      const linkedFarm = farms.find((f) => String(f.id) === String(rep.farm_id));
      if (rep.farm_id) setSelectedFarmId(String(rep.farm_id));

      setForm((p) => ({
        ...p,
        areaValue: rep.area_acres ?? linkedFarm?.area_acres ?? p.areaValue,
        areaUnit: 'acres',
        nitrogen: rep.nitrogen ?? p.nitrogen,
        phosphorus: rep.phosphorus ?? p.phosphorus,
        potassium: rep.potassium ?? p.potassium,
        ph: rep.ph ?? p.ph,
      }));
    },
    [reports, farms]
  );

  // Auto-populate when in auto-fetch mode
  useEffect(() => {
    if (inputMode === 'auto' && reports.length > 0) {
      const targetId = selectedReportId || String(reports[0].id);
      applyReportToForm(targetId);
    }
  }, [inputMode, reports, selectedReportId, applyReportToForm]);

  function handleSelectFarm(farmIdVal) {
    setSelectedFarmId(farmIdVal);
    const farm = farms.find((f) => String(f.id) === String(farmIdVal));
    if (farm) {
      setForm((p) => ({
        ...p,
        areaValue: farm.area_acres ?? p.areaValue,
        areaUnit: 'acres',
      }));
    }
  }

  async function handleCalculate(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setCalculating(true);
    try {
      const res = await api.post('/fertilizer/calculate', {
        farmId: selectedFarmId ? Number(selectedFarmId) : null,
        reportId: selectedReportId ? Number(selectedReportId) : null,
        cropName: form.cropName,
        areaValue: Number(form.areaValue),
        areaUnit: form.areaUnit,
        nitrogen: form.nitrogen !== '' ? Number(form.nitrogen) : undefined,
        phosphorus: form.phosphorus !== '' ? Number(form.phosphorus) : undefined,
        potassium: form.potassium !== '' ? Number(form.potassium) : undefined,
        ph: form.ph !== '' ? Number(form.ph) : null,
      });
      setResult(res.data.data);
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not calculate fertilizer requirements.'
      );
    } finally {
      setCalculating(false);
    }
  }

  async function handleSaveHistory() {
    if (!result) return;
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const res = await api.post('/fertilizer/history', {
        farmId: result.farmId || null,
        reportId: result.reportId || null,
        laboratoryMeasurements: result.laboratoryMeasurements,
        calculatedGuidance: result.calculatedGuidance,
        verificationDisclaimer: result.verificationDisclaimer,
      });
      setFeedback(res.data.message || 'Calculation saved to history.');
      await loadGuidelinesAndHistory();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save calculation.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteHistory(id) {
    try {
      await api.delete(`/fertilizer/history/${id}`);
      await loadGuidelinesAndHistory();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete calculation.');
    }
  }

  const activeReport = reports.find((r) => String(r.id) === String(selectedReportId)) || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="fd-panel">
        <div className="fd-panel-header">
          <h2>
            <Calculator size={18} />
            {t('fertilizer.title')}
          </h2>

          {/* Mode Toggle: Auto-Fetch vs Manual Entry */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`fd-tab ${inputMode === 'auto' ? 'fd-tab-active' : ''}`}
              style={{ border: '1px solid var(--border)', minHeight: '36px', padding: '6px 12px' }}
              onClick={() => setInputMode('auto')}
            >
              <Database size={15} />
              <span>Auto-Fetch from Soil Test</span>
            </button>
            <button
              type="button"
              className={`fd-tab ${inputMode === 'manual' ? 'fd-tab-active' : ''}`}
              style={{ border: '1px solid var(--border)', minHeight: '36px', padding: '6px 12px' }}
              onClick={() => setInputMode('manual')}
            >
              <Edit3 size={15} />
              <span>Manual Entry</span>
            </button>
          </div>
        </div>

        <div
          className="alert-warning"
          style={{ marginBottom: '16px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}
        >
          <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            Uses documented ICAR/SAU crop NPK baselines and soil-test adjustment factors. Always
            verify calculated dosages with your local agricultural extension officer before field
            application.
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

        <form className="auth-form" onSubmit={handleCalculate}>
          {inputMode === 'auto' ? (
            <>
              {reports.length === 0 ? (
                <div className="fd-empty">
                  No verified soil test reports found yet. Switch to{' '}
                  <button
                    type="button"
                    className="fd-link-btn"
                    onClick={() => setInputMode('manual')}
                  >
                    Manual Entry
                  </button>{' '}
                  to enter NPK and area details manually.
                </div>
              ) : (
                <>
                  <div className="fd-form-group">
                    <label htmlFor="autoCalcReport">
                      Choose Soil Test to Auto-Fetch Farm Area &amp; NPK Results *
                    </label>
                    <select
                      id="autoCalcReport"
                      value={selectedReportId}
                      onChange={(e) => applyReportToForm(e.target.value)}
                      required
                    >
                      {reports.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.report_code} · {r.farm_name} ({r.area_acres || '?'} acres) · Tested{' '}
                          {formatDate(r.tested_at || r.published_at)} · N:{r.nitrogen}, P:
                          {r.phosphorus}, K:{r.potassium}
                        </option>
                      ))}
                    </select>
                  </div>

                  {activeReport && (
                    <div className="fd-list-item" style={{ backgroundColor: 'var(--green-50)' }}>
                      <div>
                        <div className="fd-list-title">
                          Auto-Fetched: {activeReport.report_code} ({activeReport.sample_code || 'Sample'})
                        </div>
                        <div className="fd-list-sub">
                          Farm: <strong>{activeReport.farm_name}</strong> · Area:{' '}
                          <strong>
                            {form.areaValue} {form.areaUnit}
                          </strong>
                        </div>
                        <div className="fd-list-sub">
                          N: <strong>{form.nitrogen} kg/ha</strong> · P:{' '}
                          <strong>{form.phosphorus} kg/ha</strong> · K:{' '}
                          <strong>{form.potassium} kg/ha</strong>
                        </div>
                      </div>
                      <span className="fd-pill fd-pill-green">Verified Lab Data</span>
                    </div>
                  )}

                  <div className="fd-form-group">
                    <label htmlFor="autoCalcCrop">Select Target Crop *</label>
                    <select
                      id="autoCalcCrop"
                      value={form.cropName}
                      onChange={(e) => setForm((p) => ({ ...p, cropName: e.target.value }))}
                    >
                      {(guidelines.crops.length > 0
                        ? guidelines.crops
                        : [{ cropName: 'Wheat' }, { cropName: 'Rice (Paddy)' }, { cropName: 'Maize' }]
                      ).map((c) => (
                        <option key={c.cropName} value={c.cropName}>
                          {c.cropName}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div className="auth-grid-2">
                <div className="fd-form-group">
                  <label htmlFor="calcFarm">Select Farm (Optional)</label>
                  <select
                    id="calcFarm"
                    value={selectedFarmId}
                    onChange={(e) => handleSelectFarm(e.target.value)}
                  >
                    <option value="">-- Enter area manually --</option>
                    {farms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.farm_name} ({f.area_acres} acres · {f.soil_type})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fd-form-group">
                  <label htmlFor="calcReport">Retrieve Verified Soil Test Results (Optional)</label>
                  <select
                    id="calcReport"
                    value={selectedReportId}
                    onChange={(e) => applyReportToForm(e.target.value)}
                  >
                    <option value="">-- Enter NPK values manually --</option>
                    {reports.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.report_code} — {r.farm_name} (N:{r.nitrogen}, P:{r.phosphorus}, K:
                        {r.potassium})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="auth-grid-2">
                <div className="fd-form-group">
                  <label htmlFor="calcCrop">Select Crop *</label>
                  <select
                    id="calcCrop"
                    value={form.cropName}
                    onChange={(e) => setForm((p) => ({ ...p, cropName: e.target.value }))}
                  >
                    {(guidelines.crops.length > 0
                      ? guidelines.crops
                      : [{ cropName: 'Wheat' }, { cropName: 'Rice (Paddy)' }, { cropName: 'Maize' }]
                    ).map((c) => (
                      <option key={c.cropName} value={c.cropName}>
                        {c.cropName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="auth-grid-2">
                  <div className="fd-form-group">
                    <label htmlFor="calcArea">Farm Area *</label>
                    <input
                      id="calcArea"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={form.areaValue}
                      onChange={(e) => setForm((p) => ({ ...p, areaValue: e.target.value }))}
                      placeholder="e.g., 4.5"
                      required
                    />
                  </div>
                  <div className="fd-form-group">
                    <label htmlFor="calcUnit">Area Unit *</label>
                    <select
                      id="calcUnit"
                      value={form.areaUnit}
                      onChange={(e) => setForm((p) => ({ ...p, areaUnit: e.target.value }))}
                    >
                      {(guidelines.units.length > 0
                        ? guidelines.units
                        : [
                            { unit: 'acres', label: 'Acres' },
                            { unit: 'hectares', label: 'Hectares (ha)' },
                            { unit: 'bigha', label: 'Bigha (standard 0.2509 ha)' },
                          ]
                      ).map((u) => (
                        <option key={u.unit} value={u.unit}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div
                className="fd-stats-grid"
                style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 0 }}
              >
                <div className="fd-form-group">
                  <label htmlFor="calcN">Available Nitrogen (kg/ha) *</label>
                  <input
                    id="calcN"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.nitrogen}
                    onChange={(e) => setForm((p) => ({ ...p, nitrogen: e.target.value }))}
                    required
                  />
                </div>
                <div className="fd-form-group">
                  <label htmlFor="calcP">Available Phosphorus (kg/ha) *</label>
                  <input
                    id="calcP"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.phosphorus}
                    onChange={(e) => setForm((p) => ({ ...p, phosphorus: e.target.value }))}
                    required
                  />
                </div>
                <div className="fd-form-group">
                  <label htmlFor="calcK">Available Potassium (kg/ha) *</label>
                  <input
                    id="calcK"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.potassium}
                    onChange={(e) => setForm((p) => ({ ...p, potassium: e.target.value }))}
                    required
                  />
                </div>
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={calculating || (inputMode === 'auto' && reports.length === 0)}
            >
              <Calculator size={16} />
              {calculating ? 'Calculating...' : t('fertilizer.calculateBtn')}
            </button>
          </div>
        </form>
      </div>

      {/* Calculation Result */}
      {result && (
        <div className="fd-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="fd-panel-header" style={{ marginBottom: 0 }}>
            <h2>
              Fertilizer Plan · {result.calculatedGuidance.cropName} (
              {result.calculatedGuidance.areaValue} {result.calculatedGuidance.areaUnit} ={' '}
              {result.calculatedGuidance.areaHectares} ha)
            </h2>
            <button
              type="button"
              className="btn btn-primary fd-btn-sm"
              onClick={handleSaveHistory}
              disabled={saving}
            >
              <BookmarkCheck size={15} />
              {saving ? 'Saving...' : t('fertilizer.saveBtn')}
            </button>
          </div>

          <div className="alert-warning">{result.verificationDisclaimer}</div>

          {/* Distinct Lab Measurements vs Calculated Guidance */}
          <div className="fd-list-item" style={{ backgroundColor: '#eef2ef' }}>
            <div>
              <div className="fd-list-title">Laboratory Soil Measurements (Input Data)</div>
              <div className="fd-list-sub">
                Nitrogen: <strong>{result.laboratoryMeasurements.nitrogenKgHa} kg/ha</strong> (
                {result.laboratoryMeasurements.ratings.nitrogen}) · Phosphorus:{' '}
                <strong>{result.laboratoryMeasurements.phosphorusKgHa} kg/ha</strong> (
                {result.laboratoryMeasurements.ratings.phosphorus}) · Potassium:{' '}
                <strong>{result.laboratoryMeasurements.potassiumKgHa} kg/ha</strong> (
                {result.laboratoryMeasurements.ratings.potassium})
              </div>
            </div>
            <span className="fd-pill fd-pill-neutral">Verified / Entered Lab Data</span>
          </div>

          <div
            className="fd-stats-grid"
            style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 0 }}
          >
            <div className="fd-stat-card" style={{ flexDirection: 'column', gap: '6px' }}>
              <span className="fd-stat-label">Calculated Nitrogen (N)</span>
              <strong className="fd-stat-value" style={{ fontSize: '1.45rem' }}>
                {result.calculatedGuidance.nutrientRequirements.nitrogen.totalKg} kg
              </strong>
              <span className="fd-stat-meta">
                ({result.calculatedGuidance.nutrientRequirements.nitrogen.perHectareKg} kg/ha)
              </span>
            </div>
            <div className="fd-stat-card" style={{ flexDirection: 'column', gap: '6px' }}>
              <span className="fd-stat-label">Calculated Phosphorus (P2O5)</span>
              <strong className="fd-stat-value" style={{ fontSize: '1.45rem' }}>
                {result.calculatedGuidance.nutrientRequirements.phosphorusP2O5.totalKg} kg
              </strong>
              <span className="fd-stat-meta">
                ({result.calculatedGuidance.nutrientRequirements.phosphorusP2O5.perHectareKg}{' '}
                kg/ha)
              </span>
            </div>
            <div className="fd-stat-card" style={{ flexDirection: 'column', gap: '6px' }}>
              <span className="fd-stat-label">Calculated Potassium (K2O)</span>
              <strong className="fd-stat-value" style={{ fontSize: '1.45rem' }}>
                {result.calculatedGuidance.nutrientRequirements.potassiumK2O.totalKg} kg
              </strong>
              <span className="fd-stat-meta">
                ({result.calculatedGuidance.nutrientRequirements.potassiumK2O.perHectareKg} kg/ha)
              </span>
            </div>
          </div>

          <div>
            <h3 style={{ margin: '4px 0 8px', color: 'var(--green-900)' }}>
              Calculated Fertilizer Product Options
            </h3>
            <div className="fd-list">
              {['nitrogen', 'phosphorus', 'potassium'].map((nutrient) => (
                <div key={nutrient} className="fd-list-item">
                  <div>
                    <div className="fd-list-title" style={{ textTransform: 'capitalize' }}>
                      {nutrient} Sources
                    </div>
                    {result.calculatedGuidance.fertilizerOptions[nutrient].map((opt) => (
                      <div key={opt.productName} className="fd-list-sub">
                        <strong>{opt.productName}:</strong> {opt.requiredProductKg} kg (~
                        {opt.estimatedBags} bags of {opt.bagSizeKg} kg)
                      </div>
                    ))}
                  </div>
                  <span className="fd-pill fd-pill-green">Calculated Guidance</span>
                </div>
              ))}
            </div>
          </div>

          <div className="fd-list-item" style={{ backgroundColor: 'var(--green-50)' }}>
            <div>
              <div className="fd-list-title">How This Was Calculated</div>
              <div className="fd-list-sub" style={{ marginBottom: '6px' }}>
                <strong>Source Guideline:</strong> {result.calculatedGuidance.sourceReference}
              </div>
              <div className="fd-list-sub" style={{ marginBottom: '6px' }}>
                <strong>Application Timing:</strong> {result.calculatedGuidance.timingNote}
              </div>
              <ul
                style={{
                  margin: '6px 0 0 18px',
                  padding: 0,
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                }}
              >
                {result.calculatedGuidance.calculationSteps.map((step, i) => (
                  <li key={i} style={{ marginBottom: '4px' }}>
                    {step}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Saved Calculation History */}
      <div className="fd-panel">
        <div className="fd-panel-header">
          <h2>Saved Fertilizer Calculation History ({history.length})</h2>
        </div>
        {history.length === 0 ? (
          <div className="fd-empty">No saved fertilizer calculations yet.</div>
        ) : (
          <div className="fd-list">
            {history.map((item) => (
              <div key={item.id} className="fd-list-item">
                <div>
                  <div className="fd-list-title">
                    {item.crop_name} — {item.area_value} {item.area_unit} ({item.area_hectares} ha)
                  </div>
                  <div className="fd-list-sub">
                    {item.farm_name ? `Farm: ${item.farm_name} · ` : ''}
                    {item.report_code ? `Report: ${item.report_code} · ` : ''}
                    Total N: {item.calculated_guidance?.nutrientRequirements?.nitrogen?.totalKg} kg,
                    P2O5: {item.calculated_guidance?.nutrientRequirements?.phosphorusP2O5?.totalKg}{' '}
                    kg, K2O:{' '}
                    {item.calculated_guidance?.nutrientRequirements?.potassiumK2O?.totalKg} kg
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary fd-btn-sm"
                    onClick={() =>
                      setResult({
                        farmId: item.farm_id,
                        reportId: item.report_id,
                        laboratoryMeasurements: item.laboratory_measurements,
                        calculatedGuidance: item.calculated_guidance,
                        verificationDisclaimer: item.verification_disclaimer,
                      })
                    }
                  >
                    View
                  </button>
                  <button
                    type="button"
                    className="btn fd-btn-sm fd-btn-danger"
                    onClick={() => handleDeleteHistory(item.id)}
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

export default FertilizerCalculatorTab;
