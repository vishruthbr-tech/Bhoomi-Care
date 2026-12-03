import { useCallback, useEffect, useState } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import { BarChart3, TrendingUp } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

function formatDate(val) {
  if (!val) return '—';
  return new Date(val).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getClassificationPill(status) {
  const s = String(status || '').toLowerCase();
  if (s.includes('optimal') || s.includes('normal') || s.includes('sufficient')) {
    return 'fd-pill fd-pill-green';
  }
  if (s.includes('low') || s.includes('deficient') || s.includes('acidic') || s.includes('alkaline') || s.includes('high salinity')) {
    return 'fd-pill fd-pill-amber';
  }
  return 'fd-pill fd-pill-neutral';
}

function SoilAnalyticsTab({ onOpenReport }) {
  const { t } = useLanguage();
  const [farmId, setFarmId] = useState('');
  const [reportId, setReportId] = useState('');
  const [compareReportId, setCompareReportId] = useState('');

  const [analytics, setAnalytics] = useState({
    farms: [],
    reports: [],
    selectedReport: null,
    previousReport: null,
    comparison: [],
    timeSeries: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (farmId) params.farmId = farmId;
      if (reportId) params.reportId = reportId;
      if (compareReportId) params.compareReportId = compareReportId;

      const res = await api.get('/farmer/analytics', { params });
      setAnalytics(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load soil health analytics.');
    } finally {
      setLoading(false);
    }
  }, [farmId, reportId, compareReportId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const { farms, reports, selectedReport, previousReport, comparison, timeSeries } = analytics;

  const npkLabels = ['Nitrogen (N)', 'Phosphorus (P)', 'Potassium (K)'];
  const npkChartData = selectedReport
    ? {
        labels: npkLabels,
        datasets: [
          {
            label: `Current (${selectedReport.report_code})`,
            data: [
              Number(selectedReport.nitrogen),
              Number(selectedReport.phosphorus),
              Number(selectedReport.potassium),
            ],
            backgroundColor: '#2e7d32',
            borderRadius: 6,
          },
          ...(previousReport
            ? [
                {
                  label: `Previous (${previousReport.report_code})`,
                  data: [
                    Number(previousReport.nitrogen),
                    Number(previousReport.phosphorus),
                    Number(previousReport.potassium),
                  ],
                  backgroundColor: '#9ccc65',
                  borderRadius: 6,
                },
              ]
            : []),
        ],
      }
    : null;

  const chemicalLabels = ['Soil pH', 'Organic Carbon (%)', 'EC (dS/m)'];
  const chemicalChartData = selectedReport
    ? {
        labels: chemicalLabels,
        datasets: [
          {
            label: `Current (${selectedReport.report_code})`,
            data: [
              Number(selectedReport.ph),
              Number(selectedReport.organic_carbon),
              Number(selectedReport.ec),
            ],
            backgroundColor: '#1b5e20',
            borderRadius: 6,
          },
          ...(previousReport
            ? [
                {
                  label: `Previous (${previousReport.report_code})`,
                  data: [
                    Number(previousReport.ph),
                    Number(previousReport.organic_carbon),
                    Number(previousReport.ec),
                  ],
                  backgroundColor: '#a5d6a7',
                  borderRadius: 6,
                },
              ]
            : []),
        ],
      }
    : null;

  const historyChartData =
    timeSeries.length > 0
      ? {
          labels: timeSeries.map(
            (t) => `${formatDate(t.publishedAt)} (${t.reportCode})`
          ),
          datasets: [
            {
              label: 'Soil Health Score (0-100)',
              data: timeSeries.map((t) => t.healthScore),
              borderColor: '#1b5e20',
              backgroundColor: 'rgba(46, 125, 50, 0.15)',
              tension: 0.25,
            },
            {
              label: 'Soil pH (×10 scale)',
              data: timeSeries.map((t) => Number((t.ph * 10).toFixed(1))),
              borderColor: '#d97706',
              backgroundColor: 'rgba(217, 119, 6, 0.15)',
              tension: 0.25,
            },
          ],
        }
      : null;

  const coreKeys = ['ph', 'ec', 'organic_carbon', 'nitrogen', 'phosphorus', 'potassium'];
  const coreCards = (selectedReport?.parameters || []).filter((p) => coreKeys.includes(p.key));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Farm & Testing Date Selectors */}
      <div className="fd-panel">
        <div className="fd-panel-header">
          <h2>
            <BarChart3 size={18} />
            {t('analytics.title')}
          </h2>
        </div>

        <div className="fd-stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 0 }}>
          <div className="fd-form-group">
            <label htmlFor="analyticsFarmSelect">Select Farm</label>
            <select
              id="analyticsFarmSelect"
              value={farmId}
              onChange={(e) => {
                setFarmId(e.target.value);
                setReportId('');
                setCompareReportId('');
              }}
            >
              <option value="">All Registered Farms</option>
              {farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.farm_name} ({f.area_acres} acres · {f.soil_type})
                </option>
              ))}
            </select>
          </div>

          <div className="fd-form-group">
            <label htmlFor="analyticsReportSelect">Current Testing Date / Report</label>
            <select
              id="analyticsReportSelect"
              value={selectedReport?.id || ''}
              onChange={(e) => setReportId(e.target.value)}
              disabled={reports.length === 0}
            >
              {reports.length === 0 ? (
                <option value="">No verified reports available</option>
              ) : (
                reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {formatDate(r.published_at)} — {r.report_code} ({r.farm_name})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="fd-form-group">
            <label htmlFor="analyticsCompareSelect">Compare Against Previous Report</label>
            <select
              id="analyticsCompareSelect"
              value={previousReport?.id || ''}
              onChange={(e) => setCompareReportId(e.target.value)}
              disabled={reports.length < 2}
            >
              {reports.length < 2 ? (
                <option value="">Need 2+ reports to compare</option>
              ) : (
                reports
                  .filter((r) => r.id !== selectedReport?.id)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {formatDate(r.published_at)} — {r.report_code} ({r.farm_name})
                    </option>
                  ))
              )}
            </select>
          </div>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="fd-panel fd-empty">Loading soil analytics from PostgreSQL...</div>
      ) : !selectedReport ? (
        <div className="fd-panel fd-empty">
          No verified soil reports found for this selection. Book a soil test to generate analytics.
        </div>
      ) : (
        <>
          {/* Validated Parameter Classification Cards */}
          <div className="fd-farms-grid">
            {coreCards.map((param) => (
              <div key={param.key} className="fd-stat-card" style={{ flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <span className="fd-stat-label" style={{ marginBottom: 0 }}>
                    {param.parameter}
                  </span>
                  <span className={getClassificationPill(param.status)}>{param.status}</span>
                </div>
                <div className="fd-stat-value" style={{ fontSize: '1.55rem' }}>
                  {param.value} <span style={{ fontSize: '0.95rem', fontWeight: 500 }}>{param.unit}</span>
                </div>
                <div className="fd-stat-meta">
                  Reference: <strong>{param.referenceRange}</strong>
                </div>
                <div className="fd-list-sub">{param.interpretation}</div>
              </div>
            ))}
          </div>

          {/* Visual Charts Grid */}
          <div className="fd-grid-2">
            <div className="fd-panel">
              <div className="fd-panel-header">
                <h2>NPK Analysis (kg/ha)</h2>
              </div>
              {npkChartData && (
                <Bar
                  data={npkChartData}
                  options={{
                    responsive: true,
                    plugins: { legend: { position: 'bottom' } },
                  }}
                />
              )}
            </div>

            <div className="fd-panel">
              <div className="fd-panel-header">
                <h2>Soil pH, Organic Carbon &amp; EC Analysis</h2>
              </div>
              {chemicalChartData && (
                <Bar
                  data={chemicalChartData}
                  options={{
                    responsive: true,
                    plugins: { legend: { position: 'bottom' } },
                  }}
                />
              )}
            </div>
          </div>

          {/* Historical Soil Health Graph */}
          {historyChartData && (
            <div className="fd-panel">
              <div className="fd-panel-header">
                <h2>
                  <TrendingUp size={18} />
                  Historical Soil Health Trends
                </h2>
              </div>
              <Line
                data={historyChartData}
                options={{
                  responsive: true,
                  plugins: { legend: { position: 'bottom' } },
                }}
              />
            </div>
          )}

          {/* Previous vs Current Comparison Table */}
          <div className="fd-panel">
            <div className="fd-panel-header">
              <h2>
                Parameter Comparison ({selectedReport.report_code}
                {previousReport ? ` vs ${previousReport.report_code}` : ''})
              </h2>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Parameter</th>
                    <th>Previous Value</th>
                    <th>Current Value</th>
                    <th>Change</th>
                    <th>Validated Reference</th>
                    <th>Classification</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.map((row) => (
                    <tr key={row.key}>
                      <td>
                        <strong>{row.parameter}</strong>
                      </td>
                      <td>
                        {row.previousValue !== null ? `${row.previousValue} ${row.unit}` : '—'}
                      </td>
                      <td>
                        <strong>
                          {row.currentValue} {row.unit}
                        </strong>
                      </td>
                      <td>
                        {row.delta !== null
                          ? `${row.delta > 0 ? '+' : ''}${row.delta} ${row.unit}`
                          : '—'}
                      </td>
                      <td>{row.referenceRange}</td>
                      <td>
                        <span className={getClassificationPill(row.currentStatus)}>
                          {row.currentStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Farm-wise Report History */}
          <div className="fd-panel">
            <div className="fd-panel-header">
              <h2>Farm-wise Report History ({reports.length})</h2>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Report ID</th>
                    <th>Farm</th>
                    <th>Published Date</th>
                    <th>Health Score</th>
                    <th>pH / OC / EC</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.report_code}</strong>
                      </td>
                      <td>{r.farm_name}</td>
                      <td>{formatDate(r.published_at)}</td>
                      <td>
                        <strong>{r.health_score}/100</strong> ({r.overall_status})
                      </td>
                      <td>
                        pH {r.ph} · OC {r.organic_carbon}% · EC {r.ec} dS/m
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-secondary fd-btn-sm"
                            onClick={() => setReportId(String(r.id))}
                          >
                            Analyze
                          </button>
                          {onOpenReport && (
                            <button
                              type="button"
                              className="btn btn-secondary fd-btn-sm"
                              onClick={() => onOpenReport(r.id)}
                            >
                              Full Report
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default SoilAnalyticsTab;
