import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  FlaskConical,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Printer,
  QrCode,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import SampleModal from '../components/lab/SampleModal';
import ResultsReportModal from '../components/lab/ResultsReportModal';
import SampleLabelModal from '../components/lab/SampleLabelModal';
import QrScannerModal from '../components/lab/QrScannerModal';
import ReportDetailModal from '../components/farmer/ReportDetailModal';
import './AuthPages.css';
import './FarmerDashboard.css';

const TABS = [
  { id: 'overview', key: 'lab.tabOverview', icon: LayoutDashboard },
  { id: 'requests', key: 'lab.tabRequests', icon: ClipboardList },
  { id: 'schedule', key: 'lab.tabSchedule', icon: Calendar },
  { id: 'history', key: 'lab.tabHistory', icon: History },
  { id: 'profile', key: 'lab.tabProfile', icon: Building2 },
];

const DEFAULT_SERVICES = [
  'Basic NPK + pH',
  'Complete Soil Health',
  'Micronutrient Panel',
  'Organic Carbon & EC',
  'Heavy Metal Screening',
];

const WEEKDAYS = [
  { id: 0, label: 'Sun' },
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
];

const DEFAULT_TIME_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:00 AM - 01:00 PM',
  '02:00 PM - 04:00 PM',
  '04:00 PM - 06:00 PM',
];

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getStatusPillClass(status) {
  if (['approved', 'completed', 'report_ready', 'acceptable', 'good', 'optimal'].includes(status)) {
    return 'fd-pill fd-pill-green';
  }
  if (['pending', 'confirmed', 'sample_collected', 'testing', 'moderate'].includes(status)) {
    return 'fd-pill fd-pill-amber';
  }
  if (['rejected', 'suspended', 'cancelled', 'contaminated', 'insufficient', 'poor'].includes(status)) {
    return 'fd-pill fd-pill-red';
  }
  return 'fd-pill fd-pill-neutral';
}

function formatLabel(value) {
  return String(value || 'pending').replace(/_/g, ' ');
}

function LabDashboardPage() {
  const { user, logout, refreshUser } = useAuth();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [dashboard, setDashboard] = useState({
    verificationStatus: user?.verificationStatus || 'pending',
    profile: null,
    stats: {
      appointments: 0,
      pendingRequests: 0,
      activeSchedule: 0,
      completedTests: 0,
      publishedReports: 0,
      todayScheduled: 0,
      dailyCapacity: 0,
    },
    appointments: [],
    reports: [],
  });

  const [sampleModalAppt, setSampleModalAppt] = useState(null);
  const [resultsModalAppt, setResultsModalAppt] = useState(null);
  const [labelSample, setLabelSample] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [previewReport, setPreviewReport] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [profileForm, setProfileForm] = useState({
    labName: '',
    contactPhone: '',
    address: '',
    district: '',
    state: '',
    latitude: '',
    longitude: '',
    dailyCapacity: 15,
    baseFee: 250,
    servicesOffered: [],
  });
  const [customService, setCustomService] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [availabilityForm, setAvailabilityForm] = useState({
    dailyCapacity: 15,
    availableWeekdays: [1, 2, 3, 4, 5, 6],
    availableTimeSlots: DEFAULT_TIME_SLOTS,
    unavailableDatesText: '',
  });
  const [savingAvailability, setSavingAvailability] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/lab/dashboard');
      const data = res.data.data;
      setDashboard(data);
      if (data.profile) {
        setProfileForm({
          labName: data.profile.lab_name || '',
          contactPhone: data.profile.contact_phone || '',
          address: data.profile.address || '',
          district: data.profile.district || '',
          state: data.profile.state || '',
          latitude: data.profile.latitude ?? '',
          longitude: data.profile.longitude ?? '',
          dailyCapacity: data.profile.daily_capacity ?? 15,
          baseFee: data.profile.base_fee ?? 250,
          servicesOffered: Array.isArray(data.profile.services_offered)
            ? data.profile.services_offered
            : [],
        });
        setAvailabilityForm({
          dailyCapacity: data.profile.daily_capacity ?? 15,
          availableWeekdays: Array.isArray(data.profile.available_weekdays)
            ? data.profile.available_weekdays.map(Number)
            : [1, 2, 3, 4, 5, 6],
          availableTimeSlots: Array.isArray(data.profile.available_time_slots)
            ? data.profile.available_time_slots
            : DEFAULT_TIME_SLOTS,
          unavailableDatesText: Array.isArray(data.profile.unavailable_dates)
            ? data.profile.unavailable_dates.join(', ')
            : '',
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load laboratory dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const status = dashboard.verificationStatus || user?.verificationStatus || 'pending';
  const isApproved = status === 'approved';
  const { profile, stats, appointments, reports } = dashboard;

  const pendingAppointments = appointments.filter((a) => a.status === 'pending');
  const scheduledAppointments = appointments.filter((a) =>
    ['confirmed', 'sample_collected', 'testing', 'report_ready'].includes(a.status)
  );
  const completedAppointments = appointments.filter((a) => a.status === 'completed');

  async function handleDecision(appointmentId, decision) {
    let reason = null;
    if (decision === 'reject') {
      const input = window.prompt('Reason for rejecting this appointment (optional):');
      if (input === null) return;
      reason = input.trim() || null;
    }
    setError('');
    setFeedback('');
    try {
      const res = await api.patch(`/lab/appointments/${appointmentId}/decision`, {
        decision,
        reason,
      });
      setFeedback(res.data.message || `Appointment ${decision}ed.`);
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update appointment.');
    }
  }

  async function handleRegisterSampleQr(appointmentId) {
    setError('');
    setFeedback('');
    try {
      const res = await api.post('/samples/register', { appointmentId });
      setFeedback(res.data.message || 'Sample ID and QR label generated.');
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not register sample.');
    }
  }

  async function handleSaveSample(appointmentId, samplePayload) {
    setFeedback('');
    const res = await api.put(`/lab/appointments/${appointmentId}/sample`, samplePayload);
    setFeedback(res.data.message || 'Sample record saved.');
    await loadDashboard();
  }

  async function handleSaveResults(appointmentId, resultsPayload) {
    const res = await api.post(`/lab/appointments/${appointmentId}/results`, resultsPayload);
    setFeedback(res.data.message || 'Test results saved.');
    await loadDashboard();
  }

  async function handlePreviewReport(reportId) {
    setPreviewLoading(true);
    setPreviewReport(null);
    try {
      const res = await api.get(`/reports/${reportId}`);
      setPreviewReport(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load report preview.');
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handlePublishReport(appointmentId, reportPayload) {
    const res = await api.post(`/lab/appointments/${appointmentId}/publish-report`, reportPayload);
    setFeedback(res.data.message || 'Soil report published.');
    await loadDashboard();
  }

  function toggleService(serviceName) {
    setProfileForm((prev) => {
      const exists = prev.servicesOffered.includes(serviceName);
      return {
        ...prev,
        servicesOffered: exists
          ? prev.servicesOffered.filter((s) => s !== serviceName)
          : [...prev.servicesOffered, serviceName],
      };
    });
  }

  function addCustomService() {
    const trimmed = customService.trim();
    if (!trimmed) return;
    if (!profileForm.servicesOffered.includes(trimmed)) {
      setProfileForm((prev) => ({
        ...prev,
        servicesOffered: [...prev.servicesOffered, trimmed],
      }));
    }
    setCustomService('');
  }

  async function handleProfileSubmit(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSavingProfile(true);
    try {
      const res = await api.put('/lab/profile', profileForm);
      setFeedback(res.data.message || 'Laboratory profile updated.');
      await Promise.all([loadDashboard(), refreshUser()]);
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not update laboratory profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  }

  function toggleWeekday(dayId) {
    setAvailabilityForm((prev) => {
      const exists = prev.availableWeekdays.includes(dayId);
      return {
        ...prev,
        availableWeekdays: exists
          ? prev.availableWeekdays.filter((d) => d !== dayId)
          : [...prev.availableWeekdays, dayId],
      };
    });
  }

  function toggleTimeSlot(slot) {
    setAvailabilityForm((prev) => {
      const exists = prev.availableTimeSlots.includes(slot);
      return {
        ...prev,
        availableTimeSlots: exists
          ? prev.availableTimeSlots.filter((s) => s !== slot)
          : [...prev.availableTimeSlots, slot],
      };
    });
  }

  async function handleAvailabilitySubmit(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSavingAvailability(true);
    try {
      const unavailableDates = availabilityForm.unavailableDatesText
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);
      const res = await api.put('/lab/availability', {
        dailyCapacity: Number(availabilityForm.dailyCapacity),
        availableWeekdays: availabilityForm.availableWeekdays,
        availableTimeSlots: availabilityForm.availableTimeSlots,
        unavailableDates,
      });
      setFeedback(res.data.message || 'Availability & capacity updated.');
      await loadDashboard();
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not update availability.'
      );
    } finally {
      setSavingAvailability(false);
    }
  }

  const mapQuery =
    profile?.latitude && profile?.longitude
      ? `${profile.latitude},${profile.longitude}`
      : encodeURIComponent(
          `${profile?.address || ''}, ${profile?.district || ''}, ${profile?.state || ''}`
        );
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;

  return (
    <section className="fd-page">
      <div className="container">
        {/* Header */}
        <div className="fd-header">
          <div className="fd-header-info">
            <span className="section-eyebrow">{t('lab.eyebrow')}</span>
            <h1>{profile?.lab_name || user?.labName || user?.fullName}</h1>
            <p className="fd-subtitle">
              <MapPin size={16} />
              <span>
                {profile?.district || '—'}, {profile?.state || '—'}
              </span>
              {profile?.license_number && <span>· License: {profile.license_number}</span>}
              <span className={getStatusPillClass(status)}>{formatLabel(status)}</span>
            </p>
          </div>

          <div className="fd-quick-actions">
            {isApproved && (
              <button
                type="button"
                className="btn btn-primary fd-btn-sm"
                onClick={() => setScannerOpen(true)}
              >
                <QrCode size={16} />
                {t('lab.scanQr')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary fd-btn-sm"
              onClick={() => setActiveTab('profile')}
            >
              <Building2 size={16} />
              {t('lab.editProfile')}
            </button>
            <button type="button" className="btn btn-secondary fd-btn-sm" onClick={logout}>
              <LogOut size={16} />
              {t('nav.logout')}
            </button>
          </div>
        </div>

        {/* Verification Banners */}
        {status === 'pending' && (
          <div className="alert-warning" style={{ marginBottom: '18px' }}>
            <strong>Application Status: PENDING</strong> — Your laboratory registration is awaiting
            administrator approval. Accepting appointments, managing samples, entering test results,
            and publishing reports are locked until approved.
          </div>
        )}

        {status === 'rejected' && (
          <div className="alert-error" style={{ marginBottom: '18px' }}>
            <strong>Application Rejected:</strong>{' '}
            {profile?.rejection_reason || user?.rejectionReason || 'Contact administrator.'}
          </div>
        )}

        {status === 'suspended' && (
          <div className="alert-error" style={{ marginBottom: '18px' }}>
            <strong>Account Suspended:</strong> Report publication and appointment operations are
            currently disabled. Contact administrator.
          </div>
        )}

        {error && (
          <div className="alert-error" style={{ marginBottom: '16px' }}>
            {error}
          </div>
        )}
        {feedback && (
          <div className="alert-success" style={{ marginBottom: '16px' }}>
            {feedback}
          </div>
        )}

        {/* Summary Cards */}
        <div className="fd-stats-grid">
          <div className="fd-stat-card">
            <div>
              <div className="fd-stat-label">Appointment Requests</div>
              <div className="fd-stat-value">{stats.pendingRequests}</div>
              <div className="fd-stat-meta">{stats.appointments} total assigned</div>
            </div>
            <div className="fd-stat-icon">
              <ClipboardList size={22} />
            </div>
          </div>

          <div className="fd-stat-card">
            <div>
              <div className="fd-stat-label">Testing Schedule</div>
              <div className="fd-stat-value">{stats.activeSchedule}</div>
              <div className="fd-stat-meta">Active bookings in pipeline</div>
            </div>
            <div className="fd-stat-icon">
              <FlaskConical size={22} />
            </div>
          </div>

          <div className="fd-stat-card">
            <div>
              <div className="fd-stat-label">Daily Sample Capacity</div>
              <div className="fd-stat-value">
                {stats.todayScheduled}/{stats.dailyCapacity}
              </div>
              <div className="fd-stat-meta">Scheduled today vs daily limit</div>
            </div>
            <div className="fd-stat-icon">
              <Calendar size={22} />
            </div>
          </div>

          <div className="fd-stat-card">
            <div>
              <div className="fd-stat-label">Published Reports</div>
              <div className="fd-stat-value">{stats.publishedReports}</div>
              <div className="fd-stat-meta">{stats.completedTests} completed tests</div>
            </div>
            <div className="fd-stat-icon">
              <FileCheck2 size={22} />
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="fd-tabs" role="tablist" aria-label="Laboratory dashboard sections">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`fd-tab ${activeTab === tab.id ? 'fd-tab-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={16} />
                <span>{t(tab.key)}</span>
                {tab.id === 'requests' && stats.pendingRequests > 0 && (
                  <span className="fd-badge-count">{stats.pendingRequests}</span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="fd-panel">
            <p className="fd-empty">Loading laboratory dashboard...</p>
          </div>
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="fd-grid-2">
                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <ShieldCheck size={18} />
                      Registration &amp; Location Details
                    </h2>
                    <button
                      type="button"
                      className="fd-link-btn"
                      onClick={() => setActiveTab('profile')}
                    >
                      Edit details
                    </button>
                  </div>
                  <div className="fd-farm-meta">
                    <div className="fd-farm-meta-row">
                      <strong>License Number:</strong> {profile?.license_number}
                    </div>
                    <div className="fd-farm-meta-row">
                      <strong>Owner / Contact:</strong> {profile?.owner_name} ({profile?.email})
                    </div>
                    <div className="fd-farm-meta-row">
                      <strong>Address:</strong> {profile?.address}, {profile?.district},{' '}
                      {profile?.state}
                    </div>
                    <div className="fd-farm-meta-row">
                      <strong>Base Fee:</strong> ₹{profile?.base_fee} ·{' '}
                      <strong>Daily Capacity:</strong> {profile?.daily_capacity} samples/day
                    </div>
                    <div className="fd-farm-meta-row">
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="fd-link-btn"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: 0 }}
                      >
                        <MapPin size={14} /> View Location on Map <ExternalLink size={13} />
                      </a>
                    </div>
                  </div>
                </div>

                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <FlaskConical size={18} />
                      Available Testing Services
                    </h2>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {(profile?.services_offered || []).length === 0 ? (
                      <span className="fd-list-sub">No testing services listed yet.</span>
                    ) : (
                      profile.services_offered.map((svc) => (
                        <span key={svc} className="fd-pill fd-pill-green">
                          {svc}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <ClipboardList size={18} />
                      Pending Appointment Requests ({pendingAppointments.length})
                    </h2>
                    <button
                      type="button"
                      className="fd-link-btn"
                      onClick={() => setActiveTab('requests')}
                    >
                      Manage requests
                    </button>
                  </div>
                  {!isApproved ? (
                    <div className="fd-empty">
                      <Lock size={18} style={{ margin: '0 auto 6px' }} />
                      Locked until administrator approves your laboratory.
                    </div>
                  ) : pendingAppointments.length === 0 ? (
                    <div className="fd-empty">No pending appointment requests.</div>
                  ) : (
                    <div className="fd-list">
                      {pendingAppointments.slice(0, 3).map((appt) => (
                        <div key={appt.id} className="fd-list-item">
                          <div>
                            <div className="fd-list-title">
                              {appt.booking_code} · {appt.farmer_name}
                            </div>
                            <div className="fd-list-sub">
                              {appt.farm_name} · {formatDate(appt.appointment_date)} ({appt.time_slot})
                            </div>
                          </div>
                          <span className="fd-pill fd-pill-amber">Pending</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <FileCheck2 size={18} />
                      Report Publication Status ({reports.length})
                    </h2>
                    <button
                      type="button"
                      className="fd-link-btn"
                      onClick={() => setActiveTab('history')}
                    >
                      View all
                    </button>
                  </div>
                  {!isApproved ? (
                    <div className="fd-empty">
                      <Lock size={18} style={{ margin: '0 auto 6px' }} />
                      Unapproved laboratories cannot publish reports.
                    </div>
                  ) : reports.length === 0 ? (
                    <div className="fd-empty">No soil reports published yet.</div>
                  ) : (
                    <div className="fd-list">
                      {reports.slice(0, 3).map((r) => (
                        <div key={r.id} className="fd-list-item">
                          <div>
                            <div className="fd-list-title">
                              {r.report_code} · {r.farm_name}
                            </div>
                            <div className="fd-list-sub">
                              Farmer: {r.farmer_name} · Score: {r.health_score}/100 ·{' '}
                              {formatDate(r.published_at)}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className={getStatusPillClass(r.overall_status)}>
                              {r.overall_status}
                            </span>
                            <button
                              type="button"
                              className="btn btn-secondary fd-btn-sm"
                              onClick={() => handlePreviewReport(r.id)}
                            >
                              Preview / PDF
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* APPOINTMENT REQUESTS TAB */}
            {activeTab === 'requests' && (
              <div className="fd-panel">
                <div className="fd-panel-header">
                  <h2>
                    <ClipboardList size={18} />
                    Incoming Appointment Requests ({pendingAppointments.length})
                  </h2>
                </div>
                {!isApproved ? (
                  <div className="fd-empty">
                    Administrator approval is required before accepting or rejecting appointments.
                  </div>
                ) : pendingAppointments.length === 0 ? (
                  <div className="fd-empty">No pending appointment requests right now.</div>
                ) : (
                  <div className="fd-list">
                    {pendingAppointments.map((appt) => (
                      <div key={appt.id} className="fd-list-item">
                        <div>
                          <div className="fd-list-title">
                            {appt.booking_code} — {appt.test_package}
                          </div>
                          <div className="fd-list-sub">
                            Farmer: {appt.farmer_name} ({appt.farmer_phone}) · Farm: {appt.farm_name}{' '}
                            ({appt.area_acres} acres, {appt.soil_type})
                          </div>
                          <div className="fd-list-sub">
                            Date: {formatDate(appt.appointment_date)} ({appt.time_slot}) ·{' '}
                            {formatLabel(appt.collection_type)}
                            {appt.pickup_address ? ` · Pickup: ${appt.pickup_address}` : ''}
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-primary fd-btn-sm"
                            onClick={() => handleDecision(appt.id, 'accept')}
                          >
                            <CheckCircle2 size={15} />
                            Accept
                          </button>
                          <button
                            type="button"
                            className="btn fd-btn-sm fd-btn-danger"
                            onClick={() => handleDecision(appt.id, 'reject')}
                          >
                            <XCircle size={15} />
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TESTING SCHEDULE & SAMPLES TAB */}
            {activeTab === 'schedule' && (
              <div className="fd-panel">
                <div className="fd-panel-header">
                  <h2>
                    <Calendar size={18} />
                    Testing Schedule &amp; Sample Management ({scheduledAppointments.length})
                  </h2>
                </div>
                {!isApproved ? (
                  <div className="fd-empty">
                    Administrator approval is required to manage testing schedules and samples.
                  </div>
                ) : scheduledAppointments.length === 0 ? (
                  <div className="fd-empty">No active appointments in your testing schedule.</div>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Booking / Date</th>
                          <th>Farmer &amp; Farm</th>
                          <th>Package</th>
                          <th>Sample</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scheduledAppointments.map((appt) => (
                          <tr key={appt.id}>
                            <td>
                              <strong>{appt.booking_code}</strong>
                              <div className="fd-list-sub">
                                {formatDate(appt.appointment_date)} · {appt.time_slot}
                              </div>
                            </td>
                            <td>
                              {appt.farmer_name}
                              <div className="fd-list-sub">
                                {appt.farm_name} ({appt.soil_type})
                              </div>
                            </td>
                            <td>{appt.test_package}</td>
                            <td>
                              {appt.sample_code ? (
                                <>
                                  <strong>{appt.sample_code}</strong>
                                  <div className="fd-list-sub">{appt.sample_condition}</div>
                                </>
                              ) : (
                                <span className="fd-list-sub">Not logged</span>
                              )}
                            </td>
                            <td>
                              <span className={getStatusPillClass(appt.status)}>
                                {formatLabel(appt.status)}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                {!appt.sample_code ? (
                                  <button
                                    type="button"
                                    className="btn btn-secondary fd-btn-sm"
                                    onClick={() => handleRegisterSampleQr(appt.id)}
                                  >
                                    <QrCode size={14} />
                                    Generate QR
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn btn-secondary fd-btn-sm"
                                    onClick={() => setLabelSample(appt)}
                                  >
                                    <Printer size={14} />
                                    Print Label
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-secondary fd-btn-sm"
                                  onClick={() => setSampleModalAppt(appt)}
                                >
                                  Manage Sample
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-primary fd-btn-sm"
                                  onClick={() => setResultsModalAppt(appt)}
                                >
                                  Results &amp; Report
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TESTING HISTORY & REPORTS TAB */}
            {activeTab === 'history' && (
              <div className="fd-grid-2">
                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <History size={18} />
                      Testing History ({completedAppointments.length})
                    </h2>
                  </div>
                  {!isApproved ? (
                    <div className="fd-empty">Locked until laboratory approval.</div>
                  ) : completedAppointments.length === 0 ? (
                    <div className="fd-empty">No completed soil tests yet.</div>
                  ) : (
                    <div className="fd-list">
                      {completedAppointments.map((appt) => (
                        <div key={appt.id} className="fd-list-item">
                          <div>
                            <div className="fd-list-title">
                              {appt.booking_code} · {appt.farm_name}
                            </div>
                            <div className="fd-list-sub">
                              Farmer: {appt.farmer_name} · Sample: {appt.sample_code || '—'}
                            </div>
                            {appt.ph !== null && (
                              <div className="fd-list-sub">
                                pH {appt.ph} · N:{appt.nitrogen} P:{appt.phosphorus} K:{appt.potassium}
                              </div>
                            )}
                          </div>
                          <span className="fd-pill fd-pill-green">Completed</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <FileCheck2 size={18} />
                      Published Soil Reports ({reports.length})
                    </h2>
                  </div>
                  {!isApproved ? (
                    <div className="fd-empty">Unapproved laboratories cannot publish reports.</div>
                  ) : reports.length === 0 ? (
                    <div className="fd-empty">No reports published yet.</div>
                  ) : (
                    <div className="fd-list">
                      {reports.map((r) => (
                        <div key={r.id} className="fd-list-item">
                          <div>
                            <div className="fd-list-title">
                              {r.report_code} · {r.farm_name}
                            </div>
                            <div className="fd-list-sub">
                              Booking: {r.booking_code} · Farmer: {r.farmer_name}
                            </div>
                            <div className="fd-list-sub">
                              Score: {r.health_score}/100 · Published {formatDate(r.published_at)}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className={getStatusPillClass(r.overall_status)}>
                              {r.overall_status}
                            </span>
                            <button
                              type="button"
                              className="btn btn-secondary fd-btn-sm"
                              onClick={() => handlePreviewReport(r.id)}
                            >
                              Preview / PDF
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* LAB PROFILE & SERVICES TAB */}
            {activeTab === 'profile' && (
              <div className="fd-panel" style={{ maxWidth: '780px' }}>
                <div className="fd-panel-header">
                  <h2>
                    <Building2 size={18} />
                    Laboratory Profile, Location &amp; Services
                  </h2>
                </div>

                <div className="fd-list-item" style={{ marginBottom: '18px', backgroundColor: 'var(--green-50)' }}>
                  <div>
                    <div className="fd-list-title">Registration &amp; Accreditation</div>
                    <div className="fd-list-sub">
                      License: <strong>{profile?.license_number}</strong> · Registered:{' '}
                      {formatDate(profile?.created_at)}
                      {profile?.verified_at ? ` · Verified: ${formatDate(profile.verified_at)}` : ''}
                    </div>
                  </div>
                  <span className={getStatusPillClass(status)}>{formatLabel(status)}</span>
                </div>

                <form className="auth-form" onSubmit={handleProfileSubmit}>
                  <div className="auth-grid-2">
                    <div className="fd-form-group">
                      <label htmlFor="labName">Laboratory Name *</label>
                      <input
                        id="labName"
                        value={profileForm.labName}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, labName: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="fd-form-group">
                      <label htmlFor="contactPhone">Contact Phone *</label>
                      <input
                        id="contactPhone"
                        value={profileForm.contactPhone}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, contactPhone: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="fd-form-group">
                    <label htmlFor="labAddress">Full Address *</label>
                    <input
                      id="labAddress"
                      value={profileForm.address}
                      onChange={(e) => setProfileForm((p) => ({ ...p, address: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="auth-grid-2">
                    <div className="fd-form-group">
                      <label htmlFor="labDistrict">District *</label>
                      <input
                        id="labDistrict"
                        value={profileForm.district}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, district: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="fd-form-group">
                      <label htmlFor="labState">State *</label>
                      <input
                        id="labState"
                        value={profileForm.state}
                        onChange={(e) => setProfileForm((p) => ({ ...p, state: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-grid-2">
                    <div className="fd-form-group">
                      <label htmlFor="labLat">Map Latitude (optional)</label>
                      <input
                        id="labLat"
                        type="number"
                        step="0.000001"
                        value={profileForm.latitude}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, latitude: e.target.value }))
                        }
                        placeholder="e.g., 22.564518"
                      />
                    </div>
                    <div className="fd-form-group">
                      <label htmlFor="labLng">Map Longitude (optional)</label>
                      <input
                        id="labLng"
                        type="number"
                        step="0.000001"
                        value={profileForm.longitude}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, longitude: e.target.value }))
                        }
                        placeholder="e.g., 72.928871"
                      />
                    </div>
                  </div>

                  <div className="auth-grid-2">
                    <div className="fd-form-group">
                      <label htmlFor="dailyCapacity">Daily Sample Capacity *</label>
                      <input
                        id="dailyCapacity"
                        type="number"
                        min="1"
                        max="1000"
                        value={profileForm.dailyCapacity}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, dailyCapacity: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="fd-form-group">
                      <label htmlFor="baseFee">Base Testing Fee (₹) *</label>
                      <input
                        id="baseFee"
                        type="number"
                        min="0"
                        step="0.01"
                        value={profileForm.baseFee}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, baseFee: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="fd-form-group">
                    <label>Available Testing Services</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                      {Array.from(new Set([...DEFAULT_SERVICES, ...profileForm.servicesOffered])).map(
                        (svc) => {
                          const selected = profileForm.servicesOffered.includes(svc);
                          return (
                            <button
                              key={svc}
                              type="button"
                              className={`fd-tab ${selected ? 'fd-tab-active' : ''}`}
                              style={{ border: '1px solid var(--border)', padding: '6px 12px', minHeight: '34px' }}
                              onClick={() => toggleService(svc)}
                            >
                              {svc}
                            </button>
                          );
                        }
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        value={customService}
                        onChange={(e) => setCustomService(e.target.value)}
                        placeholder="Add custom testing service..."
                      />
                      <button
                        type="button"
                        className="btn btn-secondary fd-btn-sm"
                        onClick={addCustomService}
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                    <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                      {savingProfile ? 'Saving...' : 'Save Laboratory Profile'}
                    </button>
                  </div>
                </form>

                <hr style={{ margin: '28px 0', border: 'none', borderTop: '1px solid var(--border)' }} />

                <h3 style={{ margin: '0 0 12px', color: 'var(--green-900)' }}>
                  Available Dates, Time Slots &amp; Daily Capacity
                </h3>
                <form className="auth-form" onSubmit={handleAvailabilitySubmit}>
                  <div className="fd-form-group">
                    <label>Operating Days of Week *</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {WEEKDAYS.map((day) => {
                        const selected = availabilityForm.availableWeekdays.includes(day.id);
                        return (
                          <button
                            key={day.id}
                            type="button"
                            className={`fd-tab ${selected ? 'fd-tab-active' : ''}`}
                            style={{ border: '1px solid var(--border)', padding: '6px 12px', minHeight: '34px' }}
                            onClick={() => toggleWeekday(day.id)}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="fd-form-group">
                    <label>Available Time Slots *</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {DEFAULT_TIME_SLOTS.map((slot) => {
                        const selected = availabilityForm.availableTimeSlots.includes(slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            className={`fd-tab ${selected ? 'fd-tab-active' : ''}`}
                            style={{ border: '1px solid var(--border)', padding: '6px 12px', minHeight: '34px' }}
                            onClick={() => toggleTimeSlot(slot)}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="auth-grid-2">
                    <div className="fd-form-group">
                      <label htmlFor="availCapacity">Daily Testing Capacity *</label>
                      <input
                        id="availCapacity"
                        type="number"
                        min="1"
                        max="1000"
                        value={availabilityForm.dailyCapacity}
                        onChange={(e) =>
                          setAvailabilityForm((p) => ({ ...p, dailyCapacity: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="fd-form-group">
                      <label htmlFor="unavailableDates">Blocked Dates (comma-separated YYYY-MM-DD)</label>
                      <input
                        id="unavailableDates"
                        value={availabilityForm.unavailableDatesText}
                        onChange={(e) =>
                          setAvailabilityForm((p) => ({ ...p, unavailableDatesText: e.target.value }))
                        }
                        placeholder="e.g., 2026-12-25, 2027-01-01"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                    <button type="submit" className="btn btn-primary" disabled={savingAvailability}>
                      {savingAvailability ? 'Saving...' : 'Save Availability & Capacity'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </>
        )}
      </div>

      <SampleModal
        appointment={sampleModalAppt}
        onClose={() => setSampleModalAppt(null)}
        onSave={handleSaveSample}
      />

      <ResultsReportModal
        appointment={resultsModalAppt}
        isApproved={isApproved}
        onClose={() => setResultsModalAppt(null)}
        onSaveResults={handleSaveResults}
        onPublishReport={handlePublishReport}
      />

      <SampleLabelModal sample={labelSample} onClose={() => setLabelSample(null)} />

      <QrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onStatusUpdated={loadDashboard}
      />

      {(previewLoading || previewReport) && (
        <ReportDetailModal
          reportData={previewReport}
          loading={previewLoading}
          onClose={() => {
            setPreviewReport(null);
            setPreviewLoading(false);
          }}
        />
      )}
    </section>
  );
}

export default LabDashboardPage;
