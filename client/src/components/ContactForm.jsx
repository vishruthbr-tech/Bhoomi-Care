import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import './ContactForm.css';

function ContactForm() {
  const [formData, setFormData] = useState({
    name: '',
    phoneOrEmail: '',
    district: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    setFormData({ name: '', phoneOrEmail: '', district: '', message: '' });
  }

  return (
    <form className="contact-form" onSubmit={handleSubmit}>
      {submitted && (
        <div className="contact-success" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <span>Thank you! Our farmer support desk has received your inquiry.</span>
        </div>
      )}

      <div className="form-row">
        <div className="form-field">
          <label htmlFor="contact-name">Full Name</label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            placeholder="e.g., Ramesh Patel"
            value={formData.name}
            onChange={handleChange}
          />
        </div>

        <div className="form-field">
          <label htmlFor="contact-info">Phone Number or Email</label>
          <input
            id="contact-info"
            name="phoneOrEmail"
            type="text"
            required
            placeholder="e.g., 9876543210"
            value={formData.phoneOrEmail}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="contact-district">Village / District</label>
        <input
          id="contact-district"
          name="district"
          type="text"
          required
          placeholder="e.g., Anand, Gujarat"
          value={formData.district}
          onChange={handleChange}
        />
      </div>

      <div className="form-field">
        <label htmlFor="contact-message">How can we help?</label>
        <textarea
          id="contact-message"
          name="message"
          rows="4"
          required
          placeholder="Ask about soil sample collection, nearby labs, or crop advice..."
          value={formData.message}
          onChange={handleChange}
        />
      </div>

      <button type="submit" className="btn btn-primary">
        <Send size={18} aria-hidden="true" />
        Send Inquiry
      </button>
    </form>
  );
}

export default ContactForm;

