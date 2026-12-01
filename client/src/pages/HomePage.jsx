import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Droplets,
  FileCheck2,
  FlaskConical,
  Leaf,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sprout,
  Tractor,
  TrendingUp,
  Wheat,
} from 'lucide-react';
import SectionHeader from '../components/SectionHeader';
import FeatureCard from '../components/FeatureCard';
import FaqAccordion from '../components/FaqAccordion';
import ContactForm from '../components/ContactForm';
import './HomePage.css';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Add Your Farm Plot',
    description:
      'Enter your farm location, plot size, soil type, and previous crop in under two minutes.',
  },
  {
    step: '02',
    title: 'Book Lab & Sample Slot',
    description:
      'Choose a verified laboratory near you and select self drop-off or field sample pickup.',
  },
  {
    step: '03',
    title: 'Laboratory Soil Testing',
    description:
      'Certified analysts test pH, organic carbon, NPK, and key micronutrients with quality checks.',
  },
  {
    step: '04',
    title: 'Get Report & Crop Plan',
    description:
      'View an easy-to-read Soil Health Card, download PDF, and follow tailored crop & fertilizer advice.',
  },
];

const MAIN_SERVICES = [
  {
    icon: FlaskConical,
    title: 'Complete Soil Nutrient Testing',
    description:
      'Measure soil pH, electrical conductivity, organic carbon, nitrogen, phosphorus, potassium, and micronutrients.',
  },
  {
    icon: Tractor,
    title: 'Doorstep Sample Pickup',
    description:
      'Schedule a trained field collector to pick up soil samples directly from your farm or drop them at the lab.',
  },
  {
    icon: FileCheck2,
    title: 'Digital Soil Health Card',
    description:
      'Receive color-coded Low, Optimal, and High ratings with downloadable PDF reports you can save or print.',
  },
  {
    icon: MapPin,
    title: 'Verified Lab Directory',
    description:
      'Compare accredited soil-testing laboratories by district, test fees, and turnaround time.',
  },
  {
    icon: Wheat,
    title: 'Crop & Fertilizer Guidance',
    description:
      'Get season-specific crop recommendations and exact per-acre chemical or organic fertilizer dosages.',
  },
  {
    icon: TrendingUp,
    title: 'Seasonal Soil History',
    description:
      'Track how your soil health improves across Rabi and Kharif seasons for each individual farm plot.',
  },
];

const SOIL_METRICS = [
  { name: 'Soil pH', value: '6.8', status: 'Optimal', tone: 'optimal', note: 'Balanced acidity' },
  { name: 'Organic Carbon', value: '0.68%', status: 'Optimal', tone: 'optimal', note: 'Good humus' },
  { name: 'Nitrogen (N)', value: '210 kg/ha', status: 'Low', tone: 'warning', note: 'Needs Urea / FYM' },
  { name: 'Phosphorus (P)', value: '22.5 kg/ha', status: 'Optimal', tone: 'optimal', note: 'Maintain dose' },
  { name: 'Potassium (K)', value: '185 kg/ha', status: 'Optimal', tone: 'optimal', note: 'Healthy root support' },
  { name: 'Zinc (Zn)', value: '0.45 ppm', status: 'Deficient', tone: 'danger', note: 'Add Zinc Sulphate' },
];

const FARMER_BENEFITS = [
  {
    icon: TrendingUp,
    title: 'Higher Crop Yields',
    description:
      'Plant crops suited to your exact soil condition and avoid nutrient deficiencies before sowing.',
  },
  {
    icon: ShieldCheck,
    title: 'Save Fertilizer Costs',
    description:
      'Stop guessing fertilizer amounts—apply only the nutrients your soil actually lacks.',
  },
  {
    icon: Leaf,
    title: 'Protect Long-Term Soil Health',
    description:
      'Prevent soil salinity and over-fertilization with organic compost and amendment advice.',
  },
  {
    icon: Clock,
    title: 'Fast & Transparent Tracking',
    description:
      'Follow your sample from booking to lab testing and report publication in one place.',
  },
];

const FAQ_ITEMS = [
  {
    question: 'How do I collect a soil sample from my farm?',
    answer:
      'Collect small amounts of soil from 6 to 8 spots across your plot at a depth of 15 cm (6 inches), mix them in a clean bucket, remove stones or roots, and pack about 500 grams in a clean bag.',
  },
  {
    question: 'Can a laboratory pick up the soil sample from my farm?',
    answer:
      'Yes. When booking an appointment, you can choose between Self Drop-off at the laboratory or Field Pickup from your farm address.',
  },
  {
    question: 'How long does it take to receive my Soil Health Report?',
    answer:
      'Most verified laboratories publish digital reports within 2 to 4 working days after receiving your soil sample.',
  },
  {
    question: 'Will I understand the report if I am not a soil scientist?',
    answer:
      'Yes. Every parameter is labeled simply as Low, Optimal, or High along with plain-language crop suggestions and exact per-acre fertilizer steps.',
  },
  {
    question: 'How often should I test my farm soil?',
    answer:
      'Agricultural experts recommend testing your soil once every 1 to 2 years, ideally 3 to 4 weeks before sowing a major Kharif or Rabi crop.',
  },
];

function HomePage() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [location]);

  return (
    <div className="home-page">
      {/* 1. Hero Section + 2. Book Soil Test + 3. Find Laboratories */}
      <section className="hero-section">
        <div className="container hero-grid">
          <div className="hero-content">
            <span className="section-eyebrow">Smart Soil Health Portal</span>
            <h1>Understand Your Soil, Grow Smarter</h1>
            <p className="hero-subtitle">
              Book soil testing appointments with verified laboratories, track your sample step by
              step, and receive clear crop and fertilizer recommendations for every farm plot.
            </p>

            <div className="hero-actions">
              <Link to="/book-test" className="btn btn-primary">
                <CalendarCheck size={20} aria-hidden="true" />
                Book Soil Test
              </Link>
              <Link to="/labs" className="btn btn-secondary">
                <MapPin size={20} aria-hidden="true" />
                Find Laboratories
              </Link>
            </div>

            <ul className="hero-highlights">
              <li>
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>Accredited Soil Labs</span>
              </li>
              <li>
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>Easy Farm Pickup</span>
              </li>
              <li>
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>Actionable Crop Advice</span>
              </li>
            </ul>
          </div>

          <div className="hero-visual" aria-label="Illustration of healthy crops and soil health card">
            <div className="hero-illustration-card">
              <svg
                viewBox="0 0 420 260"
                className="hero-svg"
                role="img"
                aria-label="Healthy green crops growing in layered fertile soil"
              >
                <rect width="420" height="260" rx="14" fill="#F4F9F4" />
                {/* Sun */}
                <circle cx="355" cy="52" r="24" fill="#FDE68A" />
                {/* Rolling green hills */}
                <path d="M0 175 Q110 135 220 170 T420 165 L420 205 L0 205 Z" fill="#C8E6C9" />
                {/* Fertile topsoil & subsoil layers */}
                <rect x="0" y="190" width="420" height="32" fill="#5D4037" />
                <rect x="0" y="222" width="420" height="38" rx="0" fill="#4E342E" />
                {/* Crops */}
                <g stroke="#2E7D32" strokeWidth="4" strokeLinecap="round" fill="none">
                  <path d="M85 190 L85 125" />
                  <path d="M85 155 Q65 140 58 125" />
                  <path d="M85 145 Q105 130 112 115" />

                  <path d="M175 190 L175 110" />
                  <path d="M175 148 Q152 132 145 114" />
                  <path d="M175 136 Q198 120 205 104" />

                  <path d="M265 190 L265 122" />
                  <path d="M265 152 Q245 136 238 120" />
                  <path d="M265 142 Q285 126 292 110" />
                </g>
                {/* Floating Soil Health Summary Pill */}
                <rect x="24" y="22" width="215" height="68" rx="10" fill="#FFFFFF" stroke="#DCE6DC" />
                <text x="40" y="48" fontSize="13" fontWeight="700" fill="#144519">
                  Sample Soil Health Score
                </text>
                <text x="40" y="72" fontSize="18" fontWeight="800" fill="#2E7D32">
                  78 / 100 · Good
                </text>
              </svg>

              <div className="hero-card-caption">
                <Sprout size={18} aria-hidden="true" />
                <span>Clear digital reports designed for every farmer</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. About the Platform */}
      <section id="about" className="section section-white">
        <div className="container about-grid">
          <div>
            <span className="section-eyebrow">About Smart Soil</span>
            <h2 className="section-title">Bridging Farmers and Certified Soil Laboratories</h2>
            <p className="about-text">
              Healthy soil is the foundation of a profitable harvest. Yet many farmers struggle to
              locate trusted testing laboratories, schedule sample collection, or interpret complex
              chemical reports.
            </p>
            <p className="about-text">
              <strong>Smart Soil</strong> brings farmers, accredited laboratories, and agricultural
              administrators onto one simple platform—turning lab measurements into practical
              decisions for every acre.
            </p>
          </div>

          <div className="about-stats-grid">
            <div className="stat-box">
              <strong>3 Portals</strong>
              <span>Connected Farmer, Lab &amp; Admin workflow</span>
            </div>
            <div className="stat-box">
              <strong>10+ Metrics</strong>
              <span>pH, Organic Carbon, NPK &amp; Micronutrients</span>
            </div>
            <div className="stat-box">
              <strong>2–4 Days</strong>
              <span>Typical laboratory report turnaround</span>
            </div>
            <div className="stat-box">
              <strong>PDF Card</strong>
              <span>Printable Soil Health Card for offline use</span>
            </div>
          </div>
        </div>
      </section>

      {/* 6. How It Works */}
      <section id="how-it-works" className="section section-mint">
        <div className="container">
          <SectionHeader
            eyebrow="Simple 4-Step Process"
            title="How It Works"
            subtitle="From booking a test to receiving your crop and fertilizer plan in four easy steps."
          />

          <div className="steps-grid">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <article key={item.step} className="step-card">
                <span className="step-number">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Main Services */}
      <section id="services" className="section section-white">
        <div className="container">
          <SectionHeader
            eyebrow="What We Offer"
            title="Main Services"
            subtitle="Everything you need to test your soil, understand results, and plan your next crop."
          />

          <div className="cards-grid-3">
            {MAIN_SERVICES.map((service) => (
              <FeatureCard
                key={service.title}
                icon={service.icon}
                title={service.title}
                description={service.description}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 8. Smart Soil Analysis Introduction */}
      <section id="soil-analysis" className="section section-mint">
        <div className="container split-feature">
          <div>
            <span className="section-eyebrow">Smart Soil Analysis</span>
            <h2 className="section-title">Lab Numbers Translated Into Plain Language</h2>
            <p className="about-text">
              Instead of confusing chemical tables, Smart Soil highlights each nutrient with clear
              <strong> Low</strong>, <strong>Optimal</strong>, or <strong>High</strong> indicators
              and explains what it means for your field.
            </p>
            <ul className="check-list">
              <li>
                <Droplets size={18} aria-hidden="true" />
                <span>Soil pH &amp; Salinity (EC) check for root health</span>
              </li>
              <li>
                <Sprout size={18} aria-hidden="true" />
                <span>Macronutrients (N, P, K) &amp; Organic Carbon balance</span>
              </li>
              <li>
                <FlaskConical size={18} aria-hidden="true" />
                <span>Micronutrients (Zinc, Iron, Boron, Sulphur) screening</span>
              </li>
            </ul>
          </div>

          <div className="metrics-preview-card">
            <h3>Sample Soil Analysis Preview</h3>
            <div className="metrics-list">
              {SOIL_METRICS.map((m) => (
                <div key={m.name} className="metric-row">
                  <div>
                    <strong>{m.name}</strong>
                    <small>{m.note}</small>
                  </div>
                  <div className="metric-right">
                    <span className="metric-value">{m.value}</span>
                    <span className={`status-pill status-${m.tone}`}>{m.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 9. Crop Recommendation Introduction */}
      <section id="crop-recommendation" className="section section-white">
        <div className="container split-feature">
          <div className="crop-preview-card">
            <div className="crop-card-header">
              <Wheat size={22} aria-hidden="true" />
              <h3>Sample Crop &amp; Fertilizer Plan</h3>
            </div>
            <div className="crop-item">
              <div className="crop-badge-row">
                <strong>Wheat (Rabi)</strong>
                <span className="status-pill status-optimal">90% Match</span>
              </div>
              <p>Ideal for neutral pH (6.8) and alluvial loamy soil.</p>
            </div>
            <div className="crop-item">
              <div className="crop-badge-row">
                <strong>Maize (Kharif)</strong>
                <span className="status-pill status-optimal">84% Match</span>
              </div>
              <p>Strong potassium support; add basal nitrogen at sowing.</p>
            </div>
            <div className="amendment-note">
              <strong>Fertilizer Tip:</strong> Apply 45 kg/acre Urea in 2 split doses or 2
              tonnes/acre well-decomposed Farmyard Manure.
            </div>
          </div>

          <div>
            <span className="section-eyebrow">Crop Recommendations</span>
            <h2 className="section-title">Grow the Right Crop With the Right Nutrients</h2>
            <p className="about-text">
              Using your laboratory results, Smart Soil recommends crops best suited to your soil
              chemistry and growing season—along with exact per-acre fertilizer and organic manure
              guidance.
            </p>
            <div className="inline-cta">
              <Link to="/book-test" className="btn btn-primary">
                Book Your Soil Test
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Farmer Benefits */}
      <section className="section section-mint">
        <div className="container">
          <SectionHeader
            eyebrow="Why Farmers Choose Smart Soil"
            title="Farmer Benefits"
            subtitle="Practical advantages that save money, protect soil fertility, and improve harvests."
          />

          <div className="cards-grid-2">
            {FARMER_BENEFITS.map((benefit) => (
              <FeatureCard
                key={benefit.title}
                icon={benefit.icon}
                title={benefit.title}
                description={benefit.description}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 11. Frequently Asked Questions */}
      <section id="faq" className="section section-white">
        <div className="container">
          <SectionHeader
            eyebrow="Common Questions"
            title="Frequently Asked Questions"
            subtitle="Quick answers about soil sample collection, lab testing, and reports."
          />
          <FaqAccordion items={FAQ_ITEMS} />
        </div>
      </section>

      {/* 12. Contact Section */}
      <section id="contact" className="section section-mint">
        <div className="container contact-grid">
          <div>
            <span className="section-eyebrow">Need Assistance?</span>
            <h2 className="section-title">Contact Farmer Support</h2>
            <p className="about-text">
              Have questions about collecting a soil sample, finding a laboratory, or onboarding
              your soil-testing lab? Reach out to our support team.
            </p>

            <div className="contact-info-list">
              <div className="contact-info-item">
                <Phone size={20} aria-hidden="true" />
                <div>
                  <strong>Toll-Free Helpline</strong>
                  <span>+91 1800-120-4560</span>
                </div>
              </div>
              <div className="contact-info-item">
                <Mail size={20} aria-hidden="true" />
                <div>
                  <strong>Email Support</strong>
                  <span>support@smartsoil.org</span>
                </div>
              </div>
              <div className="contact-info-item">
                <Clock size={20} aria-hidden="true" />
                <div>
                  <strong>Support Hours</strong>
                  <span>Monday – Saturday, 8:00 AM – 6:00 PM</span>
                </div>
              </div>
            </div>
          </div>

          <ContactForm />
        </div>
      </section>
    </div>
  );
}

export default HomePage;

