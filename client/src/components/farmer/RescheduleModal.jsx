import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import api from '../../services/api';

function RescheduleModal({ appointment, onClose, onRescheduled }) {
  const [days, setDays] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!appointment) return;
    setError('');
    setLoading(true);
    api
      .get(`/appointments/labs/${appointment.lab_id}/availability`)
      .then((res) => {
        const availableDays = (res.data.data.days || []).filter((d) => d.isAvailable);
        setDays(availableDays);
        if (availableDays.length > 0) {
          setSelectedDate(availableDays[0].date);
        }
      })
      .catch(() => setDays([]))
      .finally(() => setLoading(false));
  }, [appointment]);

  useEffect(() => {
    if (!appointment || !selectedDate) return;
    api
      .get(`/appointments/labs/${appointment.lab_id}/availability`, {
        params: { date: selectedDate },
      })
      .then((res) => {
        const daySlots = res.data.data.slots || [];
        setSlots(daySlots);
        if (daySlots.length > 0) {
          setSelectedSlot(daySlots[0].timeSlot);
        }
      })
      .catch(() => setSlots([]));
  }, [appointment, selectedDate]);

  if (!appointment) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.patch(`/appointments/${appointment.id}/reschedule`, {
        appointmentDate: selectedDate,
        timeSlot: selectedSlot,
      });
      await onRescheduled(res.data.message);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not reschedule appointment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fd-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Reschedule Appointment"
    >
      <div className="fd-modal">
        <div className="fd-modal-header">
          <h2>Reschedule · {appointment.booking_code}</h2>
          <button type="button" className="fd-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <p className="fd-list-sub" style={{ marginTop: 0, marginBottom: '14px' }}>
          Lab: <strong>{appointment.lab_name}</strong> · Farm:{' '}
          <strong>{appointment.farm_name}</strong>
        </p>

        {error && (
          <div className="alert-error" style={{ marginBottom: '14px' }}>
            {error}
          </div>
        )}

        {loading ? (
          <p className="fd-empty">Loading available dates...</p>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="fd-form-group">
              <label htmlFor="rescheduleDate">New Date *</label>
              <select
                id="rescheduleDate"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                required
              >
                {days.map((d) => (
                  <option key={d.date} value={d.date}>
                    {d.date} ({d.remainingCapacity} slots left)
                  </option>
                ))}
              </select>
            </div>

            <div className="fd-form-group">
              <label htmlFor="rescheduleSlot">New Time Slot *</label>
              <select
                id="rescheduleSlot"
                value={selectedSlot}
                onChange={(e) => setSelectedSlot(e.target.value)}
                required
              >
                {slots.map((s) => (
                  <option key={s.timeSlot} value={s.timeSlot}>
                    {s.timeSlot} ({s.bookedCount} booked)
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn btn-secondary fd-btn-sm" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary fd-btn-sm"
                disabled={submitting || !selectedDate || !selectedSlot}
              >
                {submitting ? 'Rescheduling...' : 'Confirm Reschedule'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default RescheduleModal;
