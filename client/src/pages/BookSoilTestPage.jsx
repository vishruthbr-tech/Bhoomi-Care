import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Calendar, CheckCircle2, FlaskConical, MapPin, Search, Sprout } from 'lucide-react';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import './AuthPages.css';
import './FarmerDashboard.css';

function BookSoilTestPage() {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialLabId = searchParams.get('labId') || '';

  const [farms, setFarms] = useState([]);
  const [labs, setLabs] = useState([]);
  const [locationFilter, setLocationFilter] = useState('');

  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [selectedLabId, setSelectedLabId] = useState(initialLabId);
  const [testPackage, setTestPackage] = useState('');
  const [collectionType, setCollectionType] = useState('drop_off');
  const [pickupAddress, setPickupAddress] = useState('');

  const [daysOverview, setDaysOverview] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [dayAvailability, setDayAvailability] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState('');

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingDays, setLoadingDays] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const selectedLab = labs.find((l) => String(l.id) === String(selectedLabId)) || null;

  const loadInitialData = useCallback(async () => {
    setLoadingInit(true);
    setError('');
    try {
      const [farmsRes, labsRes] = await Promise.all([
        api.get('/farmer/farms'),
        api.get('/appointments/labs'),
      ]);
      const farmRows = farmsRes.data.data.farms || [];
      const labRows = labsRes.data.data.laboratories || [];
      setFarms(farmRows);
      setLabs(labRows);
      if (farmRows.length > 0) setSelectedFarmId(String(farmRows[0].id));
      if (!initialLabId && labRows.length > 0) {
        setSelectedLabId(String(labRows[0].id));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load booking form data.');
    } finally {
      setLoadingInit(false);
    }
  }, [initialLabId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Set default test package when lab changes & load 14-day availability
  useEffect(() => {
    if (!selectedLabId) return;
    const lab = labs.find((l) => String(l.id) === String(selectedLabId));
    if (lab && Array.isArray(lab.services_offered) && lab.services_offered.length > 0) {
      setTestPackage(lab.services_offered[0]);
    } else {
      setTestPackage('Complete Soil Health');
    }

    setSelectedDate('');
    setDayAvailability(null);
    setSelectedSlot('');
    setLoadingDays(true);
    api
      .get(`/appointments/labs/${selectedLabId}/availability`)
      .then((res) => {
        const days = res.data.data.days || [];
        setDaysOverview(days);
        const firstAvailable = days.find((d) => d.isAvailable);
        if (firstAvailable) {
          setSelectedDate(firstAvailable.date);
        }
      })
      .catch(() => setDaysOverview([]))
      .finally(() => setLoadingDays(false));
  }, [selectedLabId, labs]);

  // Load slot breakdown when selectedDate changes
  useEffect(() => {
    if (!selectedLabId || !selectedDate) return;
    setSelectedSlot('');
    api
      .get(`/appointments/labs/${selectedLabId}/availability`, {
        params: { date: selectedDate },
      })
      .then((res) => {
        const avail = res.data.data;
        setDayAvailability(avail);
        if (avail.slots && avail.slots.length > 0) {
          setSelectedSlot(avail.slots[0].timeSlot);
        }
      })
      .catch(() => setDayAvailability(null));
  }, [selectedLabId, selectedDate]);

  async function handleSearchLabs(e) {
    e.preventDefault();
    try {
      const res = await api.get('/appointments/labs', {
        params: { search: locationFilter },
      });
      setLabs(res.data.data.laboratories || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not search laboratories.');
    }
  }

  async function handleSubmitBooking(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/appointments', {
        farmId: Number(selectedFarmId),
        labId: Number(selectedLabId),
        testPackage,
        appointmentDate: selectedDate,
        timeSlot: selectedSlot,
        collectionType,
        pickupAddress: collectionType === 'field_pickup' ? pickupAddress : null,
      });
      setConfirmedBooking(res.data.data.appointment);
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Could not complete booking.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="fd-page">
      <div className="container">
        <div className="fd-header">
          <div className="fd-header-info">
            <span className="section-eyebrow">{t('booking.eyebrow')}</span>
            <h1>{t('booking.title')}</h1>
            <p className="fd-subtitle">
              Choose your farm, select an approved laboratory, pick an available date and time
              slot, and receive an instant Booking ID.
            </p>
          </div>
          <Link to="/farmer/dashboard" className="btn btn-secondary fd-btn-sm">
            Back to Dashboard
          </Link>
        </div>

        {error && (
          <div className="alert-error" style={{ marginBottom: '16px' }}>
            {error}
          </div>
        )}

        {confirmedBooking ? (
          <div className="fd-panel" style={{ maxWidth: '680px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <CheckCircle2 size={28} color="var(--green-700)" />
              <h2 style={{ margin: 0, color: 'var(--green-900)' }}>
                Appointment Request Submitted!
              </h2>
            </div>
            <p className="fd-list-sub" style={{ fontSize: '1rem', marginBottom: '16px' }}>
              Your unique Booking ID is <strong>{confirmedBooking.booking_code}</strong>. A
              confirmation notification has been sent to you and the laboratory.
            </p>
            <div className="fd-metrics-grid">
              <div className="fd-metric-box">
                <span>Date</span>
                <strong>{String(confirmedBooking.appointment_date).slice(0, 10)}</strong>
              </div>
              <div className="fd-metric-box">
                <span>Time Slot</span>
                <strong>{confirmedBooking.time_slot}</strong>
              </div>
              <div className="fd-metric-box">
                <span>Estimated Fee</span>
                <strong>₹{confirmedBooking.total_fee}</strong>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '18px' }}>
              <Link to="/farmer/dashboard" className="btn btn-primary fd-btn-sm">
                View in Farmer Dashboard
              </Link>
              <button
                type="button"
                className="btn btn-secondary fd-btn-sm"
                onClick={() => setConfirmedBooking(null)}
              >
                Book Another Test
              </button>
            </div>
          </div>
        ) : loadingInit ? (
          <div className="fd-panel fd-empty">Loading farms and approved laboratories...</div>
        ) : farms.length === 0 ? (
          <div className="fd-panel fd-empty">
            You need at least one registered farm before booking a soil test.{' '}
            <Link to="/farmer/dashboard" className="fd-link-btn">
              Add a farm in your Dashboard
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmitBooking} className="fd-grid-2">
            {/* Left Column: Farm & Lab Selection */}
            <div className="fd-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--green-900)' }}>
                1. Farm &amp; Laboratory Selection
              </h2>

              <div className="fd-form-group">
                <label htmlFor="farmSelect">
                  <Sprout size={14} style={{ display: 'inline', marginRight: '6px' }} />
                  Select Farm *
                </label>
                <select
                  id="farmSelect"
                  value={selectedFarmId}
                  onChange={(e) => setSelectedFarmId(e.target.value)}
                  required
                >
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.farm_name} ({f.area_acres} acres · {f.soil_type} · {f.district})
                    </option>
                  ))}
                </select>
              </div>

              <div className="fd-form-group">
                <label htmlFor="labLocationSearch">Filter Laboratories by Location or Name</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    id="labLocationSearch"
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                    placeholder="District, state, or lab name..."
                  />
                  <button
                    type="button"
                    className="btn btn-secondary fd-btn-sm"
                    onClick={handleSearchLabs}
                  >
                    <Search size={15} />
                    Filter
                  </button>
                </div>
              </div>

              <div className="fd-form-group">
                <label htmlFor="labSelect">
                  <FlaskConical size={14} style={{ display: 'inline', marginRight: '6px' }} />
                  Select Approved Laboratory *
                </label>
                <select
                  id="labSelect"
                  value={selectedLabId}
                  onChange={(e) => setSelectedLabId(e.target.value)}
                  required
                >
                  <option value="">-- Choose a laboratory --</option>
                  {labs.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.lab_name} — {l.district}, {l.state} (₹{l.base_fee})
                    </option>
                  ))}
                </select>
              </div>

              {selectedLab && (
                <div className="fd-list-item" style={{ backgroundColor: 'var(--green-50)' }}>
                  <div>
                    <div className="fd-list-title">{selectedLab.lab_name}</div>
                    <div className="fd-list-sub">
                      <MapPin size={13} style={{ display: 'inline', marginRight: '4px' }} />
                      {selectedLab.address}, {selectedLab.district}, {selectedLab.state}
                    </div>
                    <div className="fd-list-sub">
                      Daily Capacity: {selectedLab.daily_capacity} samples · Base Fee: ₹
                      {selectedLab.base_fee}
                    </div>
                  </div>
                </div>
              )}

              <div className="fd-form-group">
                <label htmlFor="testPackageSelect">Testing Service / Package *</label>
                <select
                  id="testPackageSelect"
                  value={testPackage}
                  onChange={(e) => setTestPackage(e.target.value)}
                  required
                >
                  {(selectedLab?.services_offered || ['Complete Soil Health', 'Basic NPK + pH']).map(
                    (svc) => (
                      <option key={svc} value={svc}>
                        {svc}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="fd-form-group">
                <label htmlFor="collectionType">Sample Collection Type *</label>
                <select
                  id="collectionType"
                  value={collectionType}
                  onChange={(e) => setCollectionType(e.target.value)}
                >
                  <option value="drop_off">Self Drop-off at Laboratory</option>
                  <option value="field_pickup">Field Sample Pickup</option>
                </select>
              </div>

              {collectionType === 'field_pickup' && (
                <div className="fd-form-group">
                  <label htmlFor="pickupAddress">Field Pickup Address *</label>
                  <textarea
                    id="pickupAddress"
                    rows={2}
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    placeholder="Village landmark, road, and directions..."
                    required
                  />
                </div>
              )}
            </div>

            {/* Right Column: Date & Time Slot Availability */}
            <div className="fd-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--green-900)' }}>
                <Calendar size={18} style={{ display: 'inline', marginRight: '6px' }} />
                2. Available Dates &amp; Time Slots
              </h2>

              {loadingDays ? (
                <p className="fd-empty">Checking laboratory availability...</p>
              ) : (
                <>
                  <div className="fd-form-group">
                    <label>Select Available Date (Next 14 Days) *</label>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(125px, 1fr))',
                        gap: '8px',
                      }}
                    >
                      {daysOverview.map((day) => {
                        const isSelected = selectedDate === day.date;
                        return (
                          <button
                            key={day.date}
                            type="button"
                            disabled={!day.isAvailable}
                            onClick={() => setSelectedDate(day.date)}
                            className={`fd-tab ${isSelected ? 'fd-tab-active' : ''}`}
                            style={{
                              flexDirection: 'column',
                              alignItems: 'flex-start',
                              gap: '2px',
                              padding: '8px 10px',
                              border: '1px solid var(--border)',
                              opacity: day.isAvailable ? 1 : 0.45,
                              cursor: day.isAvailable ? 'pointer' : 'not-allowed',
                            }}
                          >
                            <span style={{ fontSize: '0.84rem' }}>{day.date}</span>
                            <span style={{ fontSize: '0.72rem', fontWeight: 500 }}>
                              {day.isAvailable
                                ? `${day.remainingCapacity} slots left`
                                : 'Unavailable'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {dayAvailability && (
                    <div className="fd-form-group">
                      <label>
                        Select Time Slot ({dayAvailability.remainingCapacity} of{' '}
                        {dayAvailability.dailyCapacity} daily capacity remaining) *
                      </label>
                      {!dayAvailability.isAvailable ? (
                        <div className="alert-warning">
                          {dayAvailability.reason || 'Selected date is unavailable.'}
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {dayAvailability.slots.map((slot) => {
                            const isSelected = selectedSlot === slot.timeSlot;
                            return (
                              <button
                                key={slot.timeSlot}
                                type="button"
                                onClick={() => setSelectedSlot(slot.timeSlot)}
                                className={`fd-list-item ${isSelected ? 'fd-list-item-unread' : ''}`}
                                style={{
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  borderColor: isSelected ? 'var(--green-700)' : 'var(--border)',
                                }}
                              >
                                <span style={{ fontWeight: 600 }}>{slot.timeSlot}</span>
                                <span className="fd-pill fd-pill-neutral">
                                  {slot.bookedCount} booked
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              <div style={{ marginTop: 'auto', paddingTop: '12px' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={
                    submitting ||
                    !selectedFarmId ||
                    !selectedLabId ||
                    !selectedDate ||
                    !selectedSlot ||
                    !dayAvailability?.isAvailable
                  }
                >
                  {submitting ? t('common.loading') : t('booking.confirmBtn')}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

export default BookSoilTestPage;
