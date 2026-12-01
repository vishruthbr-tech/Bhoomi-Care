import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileUp, FlaskConical } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './AuthPages.css';

function LabApplicationPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    labName: '',
    licenseNumber: '',
    dailyCapacity: '15',
    baseFee: '250',
    address: '',
    district: '',
    state: '',
  });
  const [supportingDocument, setSupportingDocument] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { submitLabApplication } = useAuth();
  const navigate = useNavigate();

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!/^[0-9]{10,15}$/.test(form.phone.trim())) {
      setError('Contact phone number must be 10 to 15 digits.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!supportingDocument) {
      setError('Please upload a supporting accreditation or license document (PDF, JPG, or PNG).');
      return;
    }

    const payload = new FormData();
    Object.entries(form).forEach(([key, val]) => {
      if (key !== 'confirmPassword') {
        payload.append(key, String(val).trim());
      }
    });
    payload.append('supportingDocument', supportingDocument);

    setSubmitting(true);
    try {
      await submitLabApplication(payload);
      navigate('/lab/dashboard', { replace: true });
    } catch (err) {
      const firstFieldError = err.response?.data?.errors?.[0]?.message;
      setError(
        firstFieldError ||
          err.response?.data?.message ||
          'Failed to submit laboratory application.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-section">
      <div className="container">
        <div className="auth-card" style={{ maxWidth: '660px' }}>
          <div className="auth-header">
            <div className="feature-icon-box" style={{ margin: '0 auto' }} aria-hidden="true">
              <FlaskConical size={24} />
            </div>
            <h1>Laboratory Onboarding Application</h1>
            <p>
              Submit your laboratory details and supporting accreditation document. Applications are
              stored with a <strong>PENDING</strong> status until reviewed by an administrator.
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {error && (
              <div className="alert-error" role="alert">
                {error}
              </div>
            )}

            <h3 style={{ margin: '4px 0 0', fontSize: '1rem', color: 'var(--green-900)' }}>
              1. Laboratory &amp; Registration Information
            </h3>
            <div className="auth-grid-2">
              <div className="form-field">
                <label htmlFor="lab-name">Laboratory Name</label>
                <input
                  id="lab-name"
                  name="labName"
                  type="text"
                  required
                  placeholder="e.g., GreenLeaf Soil Lab"
                  value={form.labName}
                  onChange={handleChange}
                />
              </div>
              <div className="form-field">
                <label htmlFor="lab-license">License / Registration Number</label>
                <input
                  id="lab-license"
                  name="licenseNumber"
                  type="text"
                  required
                  placeholder="e.g., LIC-GJ-2026-301"
                  value={form.licenseNumber}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="auth-grid-2">
              <div className="form-field">
                <label htmlFor="lab-capacity">Daily Sample Capacity</label>
                <input
                  id="lab-capacity"
                  name="dailyCapacity"
                  type="number"
                  min="1"
                  required
                  value={form.dailyCapacity}
                  onChange={handleChange}
                />
              </div>
              <div className="form-field">
                <label htmlFor="lab-fee">Standard Test Fee (INR)</label>
                <input
                  id="lab-fee"
                  name="baseFee"
                  type="number"
                  min="0"
                  required
                  value={form.baseFee}
                  onChange={handleChange}
                />
              </div>
            </div>

            <h3 style={{ margin: '8px 0 0', fontSize: '1rem', color: 'var(--green-900)' }}>
              2. Location Details
            </h3>
            <div className="form-field">
              <label htmlFor="lab-address">Full Street Address</label>
              <input
                id="lab-address"
                name="address"
                type="text"
                required
                placeholder="Plot / Building, Road, Landmark"
                value={form.address}
                onChange={handleChange}
              />
            </div>

            <div className="auth-grid-2">
              <div className="form-field">
                <label htmlFor="lab-district">District</label>
                <input
                  id="lab-district"
                  name="district"
                  type="text"
                  required
                  placeholder="e.g., Anand"
                  value={form.district}
                  onChange={handleChange}
                />
              </div>
              <div className="form-field">
                <label htmlFor="lab-state">State</label>
                <input
                  id="lab-state"
                  name="state"
                  type="text"
                  required
                  placeholder="e.g., Gujarat"
                  value={form.state}
                  onChange={handleChange}
                />
              </div>
            </div>

            <h3 style={{ margin: '8px 0 0', fontSize: '1rem', color: 'var(--green-900)' }}>
              3. Contact Person &amp; Account Credentials
            </h3>
            <div className="form-field">
              <label htmlFor="lab-fullname">Authorized Contact Person</label>
              <input
                id="lab-fullname"
                name="fullName"
                type="text"
                required
                placeholder="e.g., Dr. Meera Nair"
                value={form.fullName}
                onChange={handleChange}
              />
            </div>

            <div className="auth-grid-2">
              <div className="form-field">
                <label htmlFor="lab-email">Official Email</label>
                <input
                  id="lab-email"
                  name="email"
                  type="email"
                  required
                  placeholder="lab@example.com"
                  value={form.email}
                  onChange={handleChange}
                />
              </div>
              <div className="form-field">
                <label htmlFor="lab-phone">Contact Phone</label>
                <input
                  id="lab-phone"
                  name="phone"
                  type="tel"
                  required
                  placeholder="10-digit phone"
                  value={form.phone}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="auth-grid-2">
              <div className="form-field">
                <label htmlFor="lab-password">Password (min 8 chars)</label>
                <input
                  id="lab-password"
                  name="password"
                  type="password"
                  required
                  value={form.password}
                  onChange={handleChange}
                />
              </div>
              <div className="form-field">
                <label htmlFor="lab-confirm">Confirm Password</label>
                <input
                  id="lab-confirm"
                  name="confirmPassword"
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={handleChange}
                />
              </div>
            </div>

            <h3 style={{ margin: '8px 0 0', fontSize: '1rem', color: 'var(--green-900)' }}>
              4. Supporting Document
            </h3>
            <div className="form-field">
              <label htmlFor="lab-doc">
                Upload Accreditation Certificate / Lab License (PDF, JPG, PNG · Max 5 MB)
              </label>
              <input
                id="lab-doc"
                name="supportingDocument"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                required
                onChange={(e) => setSupportingDocument(e.target.files?.[0] || null)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <FileUp size={18} aria-hidden="true" />
              {submitting ? 'Submitting Application...' : 'Submit Laboratory Application'}
            </button>
          </form>

          <div className="auth-links">
            <Link to="/register">Registering as a Farmer instead?</Link>
            <Link to="/login">Already applied? Sign In</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default LabApplicationPage;

