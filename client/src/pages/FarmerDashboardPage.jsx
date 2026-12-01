import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Calendar,
  CheckCheck,
  Droplets,
  Edit3,
  FileText,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  MapPin,
  Plus,
  Search,
  Sprout,
  Trash2,
  User,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import FarmModal from '../components/farmer/FarmModal';
import ReportDetailModal from '../components/farmer/ReportDetailModal';
import './AuthPages.css';
import './FarmerDashboard.css';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'farms', label: 'My Farms', icon: Sprout },
  { id: 'appointments', label: 'Appointments & Samples', icon: Calendar },
  { id: 'reports', label: 'Soil Reports', icon: FileText },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
];

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'mr', label: 'Marathi' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'kn', label: 'Kannada' },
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
  if (['completed', 'report_ready', 'acceptable', 'good', 'optimal'].includes(status)) {
    return 'fd-pill fd-pill-green';
  }
  if (['pending', 'confirmed', 'sample_collected', 'testing', 'moderate'].includes(status)) {
    return 'fd-pill fd-pill-amber';
  }
  if (['cancelled', 'rejected', 'contaminated', 'insufficient', 'poor'].includes(status)) {
    return 'fd-pill fd-pill-red';
  }
  return 'fd-pill fd-pill-neutral';
}

function formatStatusLabel(status) {
  return String(status || 'pending').replace(/_/g, ' ');
}

function FarmerDashboardPage() {
  const { logout, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [dashboard, setDashboard] = useState({
    profile: null,
    stats: {
      farms: 0,
      totalAreaAcres: 0,
      appointments: 0,
      upcomingAppointments: 0,
      reports: 0,
      activeSamples: 0,
      unreadNotifications: 0,
    },
    farms: [],
    upcomingAppointments: [],
    recentReports: [],
    sampleTracking: [],
    notifications: [],
  });

  const [farmModalOpen, setFarmModalOpen] = useState(false);
  const [editingFarm, setEditingFarm] = useState(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    phone: '',
    village: '',
    district: '',
    state: '',
    pincode: '',
    preferredLanguage: 'en',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/farmer/dashboard');
      const data = res.data.data;
      setDashboard(data);
      if (data.profile) {
        setProfileForm({
          fullName: data.profile.full_name || '',
          phone: data.profile.phone || '',
          village: data.profile.village || '',
          district: data.profile.district || '',
          state: data.profile.state || '',
          pincode: data.profile.pincode || '',
          preferredLanguage: data.profile.preferred_language || 'en',
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load farmer dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function openAddFarm() {
    setEditingFarm(null);
    setFarmModalOpen(true);
  }

  function openEditFarm(farm) {
    setEditingFarm(farm);
    setFarmModalOpen(true);
  }

  async function handleSaveFarm(payload, farmId) {
    setFeedback('');
    if (farmId) {
      const res = await api.put(`/farmer/farms/${farmId}`, payload);
      setFeedback(res.data.message || 'Farm updated.');
    } else {
      const res = await api.post('/farmer/farms', payload);
      setFeedback(res.data.message || 'Farm added.');
    }
    await loadDashboard();
  }

  async function handleDeleteFarm(farm) {
    if (!window.confirm(`Remove "${farm.farm_name}" from your active farms?`)) {
      return;
    }
    setError('');
    setFeedback('');
    try {
      const res = await api.delete(`/farmer/farms/${farm.id}`);
      setFeedback(res.data.message || 'Farm removed.');
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove farm.');
    }
  }

  async function handleOpenReport(reportId) {
    setReportModalOpen(true);
    setReportLoading(true);
    setSelectedReport(null);
    try {
      const res = await api.get(`/farmer/reports/${reportId}`);
      setSelectedReport(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load soil report details.');
      setReportModalOpen(false);
    } finally {
      setReportLoading(false);
    }
  }

  async function handleMarkNotificationRead(notificationId) {
    try {
      await api.patch(`/farmer/notifications/${notificationId}/read`);
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update notification.');
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.patch('/farmer/notifications/read-all');
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not mark notifications as read.');
    }
  }

  async function handleProfileSubmit(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSavingProfile(true);
    try {
      const res = await api.put('/farmer/profile', profileForm);
      setFeedback(res.data.message || 'Profile updated successfully.');
      await Promise.all([loadDashboard(), refreshUser()]);
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not update profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  }

  const { profile, stats, farms, upcomingAppointments, recentReports, sampleTracking, notifications } =
    dashboard;

  return (
    <section className="fd-page">
      <div className="container">
        {/* Header & Quick-Access Buttons */}
        <div className="fd-header">
          <div className="fd-header-info">
            <span className="section-eyebrow">Farmer Portal</span>
            <h1>Welcome, {profile?.full_name || 'Farmer'}</h1>
            <p className="fd-subtitle">
              <MapPin size={16} />
              <span>
                {profile?.village ? `${profile.village}, ` : ''}
                {profile?.district || '—'}, {profile?.state || '—'}
              </span>
              {profile?.phone && <span>· {profile.phone}</span>}
            </p>
          </div>

          <div className="fd-quick-actions">
            <Link to="/book-test" className="btn btn-primary fd-btn-sm">
              <Calendar size={16} />
              Book Soil Test
            </Link>
            <button type="button" className="btn btn-secondary fd-btn-sm" onClick={openAddFarm}>
              <Plus size={16} />
              Add Farm
            </button>
            <Link to="/labs" className="btn btn-secondary fd-btn-sm">
              <Search size={16} />
              Find Labs
            </Link>
            <button
              type="button"
              className="btn btn-secondary fd-btn-sm"
              onClick={() => setActiveTab('profile')}
            >
              <User size={16} />
              Edit Profile
            </button>
            <button type="button" className="btn btn-secondary fd-btn-sm" onClick={logout}>
              <LogOut size={16} />
              Logout
            </button>
          </div>
        </div>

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
              <div className="fd-stat-label">Registered Farms</div>
              <div className="fd-stat-value">{stats.farms}</div>
              <div className="fd-stat-meta">{stats.totalAreaAcres} acres total</div>
            </div>
            <div className="fd-stat-icon">
              <Sprout size={22} />
            </div>
          </div>

          <div className="fd-stat-card">
            <div>
              <div className="fd-stat-label">Upcoming Appointments</div>
              <div className="fd-stat-value">{stats.upcomingAppointments}</div>
              <div className="fd-stat-meta">{stats.appointments} total bookings</div>
            </div>
            <div className="fd-stat-icon">
              <Calendar size={22} />
            </div>
          </div>

          <div className="fd-stat-card">
            <div>
              <div className="fd-stat-label">Sample Tracking</div>
              <div className="fd-stat-value">{stats.activeSamples}</div>
              <div className="fd-stat-meta">Active samples in progress</div>
            </div>
            <div className="fd-stat-icon">
              <FlaskConical size={22} />
            </div>
          </div>

          <div className="fd-stat-card">
            <div>
              <div className="fd-stat-label">Soil Reports</div>
              <div className="fd-stat-value">{stats.reports}</div>
              <div className="fd-stat-meta">{stats.unreadNotifications} unread alerts</div>
            </div>
            <div className="fd-stat-icon">
              <FileText size={22} />
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="fd-tabs" role="tablist" aria-label="Farmer dashboard sections">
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
                <span>{tab.label}</span>
                {tab.id === 'notifications' && stats.unreadNotifications > 0 && (
                  <span className="fd-badge-count">{stats.unreadNotifications}</span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="fd-panel">
            <p className="fd-empty">Loading your farm and soil health data...</p>
          </div>
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="fd-grid-2">
                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <Sprout size={18} />
                      My Farms ({farms.length})
                    </h2>
                    <button
                      type="button"
                      className="fd-link-btn"
                      onClick={() => setActiveTab('farms')}
                    >
                      Manage all
                    </button>
                  </div>
                  {farms.length === 0 ? (
                    <div className="fd-empty">
                      No farms added yet.{' '}
                      <button type="button" className="fd-link-btn" onClick={openAddFarm}>
                        Add your first farm
                      </button>
                    </div>
                  ) : (
                    <div className="fd-list">
                      {farms.slice(0, 3).map((farm) => (
                        <div key={farm.id} className="fd-list-item">
                          <div>
                            <div className="fd-list-title">{farm.farm_name}</div>
                            <div className="fd-list-sub">
                              {farm.area_acres} acres · {farm.soil_type} soil ·{' '}
                              {farm.previous_crop || 'No previous crop listed'}
                            </div>
                          </div>
                          <span className="fd-pill fd-pill-green">{farm.irrigation_type}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <Calendar size={18} />
                      Upcoming Appointments ({upcomingAppointments.length})
                    </h2>
                    <button
                      type="button"
                      className="fd-link-btn"
                      onClick={() => setActiveTab('appointments')}
                    >
                      View tracking
                    </button>
                  </div>
                  {upcomingAppointments.length === 0 ? (
                    <div className="fd-empty">
                      No upcoming appointments.{' '}
                      <Link to="/book-test" className="fd-link-btn">
                        Book a soil test
                      </Link>
                    </div>
                  ) : (
                    <div className="fd-list">
                      {upcomingAppointments.slice(0, 3).map((appt) => (
                        <div key={appt.id} className="fd-list-item">
                          <div>
                            <div className="fd-list-title">
                              {appt.farm_name} · {appt.booking_code}
                            </div>
                            <div className="fd-list-sub">
                              {formatDate(appt.appointment_date)} ({appt.time_slot}) · {appt.lab_name}
                            </div>
                          </div>
                          <span className={getStatusPillClass(appt.status)}>
                            {formatStatusLabel(appt.status)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <FileText size={18} />
                      Previous Soil Reports ({recentReports.length})
                    </h2>
                    <button
                      type="button"
                      className="fd-link-btn"
                      onClick={() => setActiveTab('reports')}
                    >
                      View all
                    </button>
                  </div>
                  {recentReports.length === 0 ? (
                    <div className="fd-empty">No published soil reports yet.</div>
                  ) : (
                    <div className="fd-list">
                      {recentReports.slice(0, 3).map((report) => (
                        <div key={report.id} className="fd-list-item">
                          <div>
                            <div className="fd-list-title">
                              {report.farm_name} · {report.report_code}
                            </div>
                            <div className="fd-list-sub">
                              Score: {report.health_score}/100 · pH {report.ph} · Published{' '}
                              {formatDate(report.published_at)}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-secondary fd-btn-sm"
                            onClick={() => handleOpenReport(report.id)}
                          >
                            View Report
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <Bell size={18} />
                      Recent Notifications
                    </h2>
                    <button
                      type="button"
                      className="fd-link-btn"
                      onClick={() => setActiveTab('notifications')}
                    >
                      See all
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="fd-empty">No notifications yet.</div>
                  ) : (
                    <div className="fd-list">
                      {notifications.slice(0, 3).map((n) => (
                        <div
                          key={n.id}
                          className={`fd-list-item ${!n.is_read ? 'fd-list-item-unread' : ''}`}
                        >
                          <div>
                            <div className="fd-list-title">{n.title}</div>
                            <div className="fd-list-sub">{n.message}</div>
                          </div>
                          {!n.is_read && (
                            <button
                              type="button"
                              className="fd-link-btn"
                              onClick={() => handleMarkNotificationRead(n.id)}
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* MY FARMS TAB */}
            {activeTab === 'farms' && (
              <div>
                <div className="fd-panel-header">
                  <h2>Registered Farm Plots ({farms.length})</h2>
                  <button type="button" className="btn btn-primary fd-btn-sm" onClick={openAddFarm}>
                    <Plus size={16} />
                    Add New Farm
                  </button>
                </div>

                {farms.length === 0 ? (
                  <div className="fd-panel fd-empty">
                    You have not registered any farm plots yet. Click &ldquo;Add New Farm&rdquo; to
                    get started.
                  </div>
                ) : (
                  <div className="fd-farms-grid">
                    {farms.map((farm) => (
                      <div key={farm.id} className="fd-farm-card">
                        <div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'flex-start',
                              gap: '8px',
                              marginBottom: '8px',
                            }}
                          >
                            <h3 className="fd-farm-title">{farm.farm_name}</h3>
                            <span className="fd-pill fd-pill-green">{farm.area_acres} acres</span>
                          </div>
                          <div className="fd-farm-meta">
                            <div className="fd-farm-meta-row">
                              <MapPin size={15} />
                              <span>
                                {farm.village ? `${farm.village}, ` : ''}
                                {farm.district}, {farm.state}
                              </span>
                            </div>
                            <div className="fd-farm-meta-row">
                              <Sprout size={15} />
                              <span>
                                Soil: <strong>{farm.soil_type}</strong> · Previous Crop:{' '}
                                <strong>{farm.previous_crop || 'Not set'}</strong>
                              </span>
                            </div>
                            <div className="fd-farm-meta-row">
                              <Droplets size={15} />
                              <span>
                                Irrigation: <strong>{farm.irrigation_type}</strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="fd-farm-actions">
                          <button
                            type="button"
                            className="btn btn-secondary fd-btn-sm"
                            onClick={() => openEditFarm(farm)}
                          >
                            <Edit3 size={14} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn fd-btn-sm fd-btn-danger"
                            onClick={() => handleDeleteFarm(farm)}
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
            )}

            {/* APPOINTMENTS & SAMPLES TAB */}
            {activeTab === 'appointments' && (
              <div className="fd-grid-2">
                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <Calendar size={18} />
                      Upcoming Appointments
                    </h2>
                    <Link to="/book-test" className="btn btn-primary fd-btn-sm">
                      Book Test
                    </Link>
                  </div>
                  {upcomingAppointments.length === 0 ? (
                    <div className="fd-empty">No upcoming soil test appointments.</div>
                  ) : (
                    <div className="fd-list">
                      {upcomingAppointments.map((appt) => (
                        <div key={appt.id} className="fd-list-item">
                          <div>
                            <div className="fd-list-title">
                              {appt.booking_code} — {appt.farm_name}
                            </div>
                            <div className="fd-list-sub">
                              {appt.test_package} · {formatDate(appt.appointment_date)} (
                              {appt.time_slot})
                            </div>
                            <div className="fd-list-sub">
                              Lab: {appt.lab_name} ({appt.lab_district}) ·{' '}
                              {formatStatusLabel(appt.collection_type)}
                            </div>
                          </div>
                          <span className={getStatusPillClass(appt.status)}>
                            {formatStatusLabel(appt.status)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="fd-panel">
                  <div className="fd-panel-header">
                    <h2>
                      <FlaskConical size={18} />
                      Sample Tracking Summary
                    </h2>
                  </div>
                  {sampleTracking.length === 0 ? (
                    <div className="fd-empty">No soil samples tracked yet.</div>
                  ) : (
                    <div className="fd-list">
                      {sampleTracking.map((s) => (
                        <div key={s.appointment_id} className="fd-list-item">
                          <div>
                            <div className="fd-list-title">
                              {s.sample_code || 'Awaiting Collection'} · {s.farm_name}
                            </div>
                            <div className="fd-list-sub">
                              Booking: {s.booking_code} · Lab: {s.lab_name}
                            </div>
                            <div className="fd-list-sub">
                              {s.collected_at
                                ? `Collected: ${formatDate(s.collected_at)}`
                                : `Scheduled: ${formatDate(s.appointment_date)}`}
                              {s.sample_condition ? ` · Condition: ${s.sample_condition}` : ''}
                            </div>
                          </div>
                          <span className={getStatusPillClass(s.appointment_status)}>
                            {formatStatusLabel(s.appointment_status)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SOIL REPORTS TAB */}
            {activeTab === 'reports' && (
              <div className="fd-panel">
                <div className="fd-panel-header">
                  <h2>
                    <FileText size={18} />
                    Previous Soil Reports ({recentReports.length})
                  </h2>
                </div>
                {recentReports.length === 0 ? (
                  <div className="fd-empty">
                    No soil reports have been published for your farms yet.
                  </div>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Report Code</th>
                          <th>Farm</th>
                          <th>Laboratory</th>
                          <th>Health Score</th>
                          <th>pH / N-P-K</th>
                          <th>Published</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentReports.map((r) => (
                          <tr key={r.id}>
                            <td>
                              <strong>{r.report_code}</strong>
                            </td>
                            <td>{r.farm_name}</td>
                            <td>{r.lab_name}</td>
                            <td>
                              <strong>{r.health_score}/100</strong>{' '}
                              <span className={getStatusPillClass(r.overall_status)}>
                                {r.overall_status}
                              </span>
                            </td>
                            <td>
                              pH {r.ph} · N:{r.nitrogen} P:{r.phosphorus} K:{r.potassium}
                            </td>
                            <td>{formatDate(r.published_at)}</td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-secondary fd-btn-sm"
                                onClick={() => handleOpenReport(r.id)}
                              >
                                View Details
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* NOTIFICATIONS TAB */}
            {activeTab === 'notifications' && (
              <div className="fd-panel">
                <div className="fd-panel-header">
                  <h2>
                    <Bell size={18} />
                    Notifications ({stats.unreadNotifications} unread)
                  </h2>
                  {stats.unreadNotifications > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary fd-btn-sm"
                      onClick={handleMarkAllRead}
                    >
                      <CheckCheck size={16} />
                      Mark all as read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <div className="fd-empty">You have no notifications.</div>
                ) : (
                  <div className="fd-list">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`fd-list-item ${!n.is_read ? 'fd-list-item-unread' : ''}`}
                      >
                        <div>
                          <div className="fd-list-title">{n.title}</div>
                          <div className="fd-list-sub">{n.message}</div>
                          <div className="fd-list-sub" style={{ marginTop: '4px' }}>
                            {formatDate(n.created_at)} · {n.notification_type}
                          </div>
                        </div>
                        {!n.is_read ? (
                          <button
                            type="button"
                            className="btn btn-secondary fd-btn-sm"
                            onClick={() => handleMarkNotificationRead(n.id)}
                          >
                            Mark as read
                          </button>
                        ) : (
                          <span className="fd-pill fd-pill-neutral">Read</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PROFILE TAB */}
            {activeTab === 'profile' && (
              <div className="fd-panel" style={{ maxWidth: '720px' }}>
                <div className="fd-panel-header">
                  <h2>
                    <User size={18} />
                    Personal Information Management
                  </h2>
                </div>
                <form className="auth-form" onSubmit={handleProfileSubmit}>
                  <div className="auth-grid-2">
                    <div className="fd-form-group">
                      <label htmlFor="profileFullName">Full Name *</label>
                      <input
                        id="profileFullName"
                        value={profileForm.fullName}
                        onChange={(e) =>
                          setProfileForm((prev) => ({ ...prev, fullName: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="fd-form-group">
                      <label htmlFor="profilePhone">Phone Number *</label>
                      <input
                        id="profilePhone"
                        value={profileForm.phone}
                        onChange={(e) =>
                          setProfileForm((prev) => ({ ...prev, phone: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-grid-2">
                    <div className="fd-form-group">
                      <label htmlFor="profileEmail">Email Address</label>
                      <input id="profileEmail" value={profile?.email || ''} disabled />
                    </div>
                    <div className="fd-form-group">
                      <label htmlFor="profileLang">Preferred Language</label>
                      <select
                        id="profileLang"
                        value={profileForm.preferredLanguage}
                        onChange={(e) =>
                          setProfileForm((prev) => ({ ...prev, preferredLanguage: e.target.value }))
                        }
                      >
                        {LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="auth-grid-2">
                    <div className="fd-form-group">
                      <label htmlFor="profileVillage">Village / Locality</label>
                      <input
                        id="profileVillage"
                        value={profileForm.village}
                        onChange={(e) =>
                          setProfileForm((prev) => ({ ...prev, village: e.target.value }))
                        }
                      />
                    </div>
                    <div className="fd-form-group">
                      <label htmlFor="profileDistrict">District *</label>
                      <input
                        id="profileDistrict"
                        value={profileForm.district}
                        onChange={(e) =>
                          setProfileForm((prev) => ({ ...prev, district: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-grid-2">
                    <div className="fd-form-group">
                      <label htmlFor="profileState">State *</label>
                      <input
                        id="profileState"
                        value={profileForm.state}
                        onChange={(e) =>
                          setProfileForm((prev) => ({ ...prev, state: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="fd-form-group">
                      <label htmlFor="profilePincode">Pincode</label>
                      <input
                        id="profilePincode"
                        value={profileForm.pincode}
                        onChange={(e) =>
                          setProfileForm((prev) => ({ ...prev, pincode: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                    <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                      {savingProfile ? 'Saving Profile...' : 'Save Personal Information'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </>
        )}
      </div>

      <FarmModal
        isOpen={farmModalOpen}
        initialFarm={editingFarm}
        defaultLocation={profile}
        onClose={() => setFarmModalOpen(false)}
        onSave={handleSaveFarm}
      />

      {reportModalOpen && (
        <ReportDetailModal
          reportData={selectedReport}
          loading={reportLoading}
          onClose={() => {
            setReportModalOpen(false);
            setSelectedReport(null);
          }}
        />
      )}
    </section>
  );
}

export default FarmerDashboardPage;
