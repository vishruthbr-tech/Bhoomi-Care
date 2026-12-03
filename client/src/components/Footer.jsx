import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, Sprout } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import './Footer.css';

function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <div className="footer-logo">
            <Sprout size={22} aria-hidden="true" />
            <strong>{t('brand.name')}</strong>
          </div>
          <p>{t('footer.tagline')}</p>
        </div>

        <div>
          <h4>{t('nav.services')}</h4>
          <ul className="footer-list">
            <li><Link to="/">{t('brand.name')}</Link></li>
            <li><Link to="/book-test">{t('farmer.bookSoilTest')}</Link></li>
            <li><Link to="/labs">{t('nav.labs')}</Link></li>
            <li><a href="/#how-it-works">{t('nav.howItWorks')}</a></li>
            <li><a href="/#faq">{t('nav.faq')}</a></li>
          </ul>
        </div>

        <div>
          <h4>Core Services</h4>
          <ul className="footer-list">
            <li><a href="/#soil-analysis">Soil Nutrient Analysis</a></li>
            <li><a href="/#crop-recommendation">Crop Recommendations</a></li>
            <li><a href="/#services">Sample Pickup &amp; Drop-off</a></li>
            <li><a href="/#services">Digital Soil Health Card</a></li>
          </ul>
        </div>

        <div>
          <h4>Farmer Helpline</h4>
          <ul className="footer-contact">
            <li><Phone size={16} aria-hidden="true" /> <span>+91 1800-120-4560</span></li>
            <li><Mail size={16} aria-hidden="true" /> <span>support@smartsoil.org</span></li>
            <li><MapPin size={16} aria-hidden="true" /> <span>Krishi Vigyan Kendra Hub, India</span></li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <p>&copy; {new Date().getFullYear()} Smart Soil Portal. All rights reserved.</p>
          <p>Built for farmers, soil laboratories &amp; agricultural advisors.</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;

