/**
 * Agricultural Assistance Chatbot Service (English & Kannada)
 *
 * Provides farmer-friendly general guidance based on ICAR/SAU agricultural
 * references and Smart Soil portal workflows. Strictly avoids unsupported
 * pesticide/chemical prescriptions and distinguishes general guidance from
 * site-specific professional recommendations.
 */

const DISCLAIMERS = {
  en: 'General Guidance Only: This information is educational and based on standard agricultural references. For site-specific crop, fertilizer, or pest decisions, consult your verified Soil Health Report or a local agricultural officer (KVK).',
  kn: 'ಸಾಮಾನ್ಯ ಮಾರ್ಗದರ್ಶನ ಮಾತ್ರ: ಈ ಮಾಹಿತಿಯು ಶೈಕ್ಷಣಿಕವಾಗಿದೆ ಮತ್ತು ಪ್ರಮಾಣಿತ ಕೃಷಿ ಮಾರ್ಗಸೂಚಿಗಳನ್ನು ಆಧರಿಸಿದೆ. ನಿರ್ದಿಷ್ಟ ಬೆಳೆ, ರಸಗೊಬ್ಬರ ಅಥವಾ ಕೀಟ ನಿರ್ವಹಣೆಗಾಗಿ ನಿಮ್ಮ ಪರಿಶೀಲಿತ ಮಣ್ಣಿನ ವರದಿ ಅಥವಾ ಸ್ಥಳೀಯ ಕೃಷಿ ಅಧಿಕಾರಿಯನ್ನು (KVK) ಸಂಪರ್ಕಿಸಿ.',
};

const KNOWLEDGE_TOPICS = [
  {
    id: 'soil_ph',
    keywords: ['ph', 'acid', 'acidic', 'alkaline', 'neutral', 'lime', 'gypsum', 'ಪಿಎಚ್', 'ಆಮ್ಲ', 'ಕ್ಷಾರ'],
    en: {
      title: 'Understanding Soil pH',
      answer:
        'Soil pH measures how acidic or alkaline your soil is on a 0–14 scale. Most crops grow best in neutral soil (pH 6.5 to 7.5). Below 6.5 is acidic (nutrients like phosphorus become less available; agricultural lime is often used after a soil test), and above 7.5 is alkaline (gypsum and organic matter help improve balance).',
      source: 'ICAR Soil Health Card Reference Standard',
    },
    kn: {
      title: 'ಮಣ್ಣಿನ pH ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವುದು',
      answer:
        'ಮಣ್ಣಿನ pH ನಿಮ್ಮ ಮಣ್ಣು ಎಷ್ಟು ಆಮ್ಲೀಯ ಅಥವಾ ಕ್ಷಾರೀಯವಾಗಿದೆ ಎಂಬುದನ್ನು 0–14 ಪ್ರಮಾಣದಲ್ಲಿ ಅಳೆಯುತ್ತದೆ. ಹೆಚ್ಚಿನ ಬೆಳೆಗಳು ತಟಸ್ಥ ಮಣ್ಣಿನಲ್ಲಿ (pH 6.5 ರಿಂದ 7.5) ಉತ್ತಮವಾಗಿ ಬೆಳೆಯುತ್ತವೆ. 6.5 ಕ್ಕಿಂತ ಕಡಿಮೆ ಇದ್ದರೆ ಆಮ್ಲೀಯ ಮತ್ತು 7.5 ಕ್ಕಿಂತ ಹೆಚ್ಚು ಇದ್ದರೆ ಕ್ಷಾರೀಯ ಮಣ್ಣಾಗಿರುತ್ತದೆ.',
      source: 'ICAR ಮಣ್ಣಿನ ಆರೋಗ್ಯ ಕಾರ್ಡ್ ಮಾರ್ಗದರ್ಶಿ',
    },
  },
  {
    id: 'npk_values',
    keywords: ['npk', 'nitrogen', 'phosphorus', 'potassium', 'nutrient', 'urea', 'dap', 'mop', 'ಸಾರಜನಕ', 'ರಂಜಕ', 'ಪೊಟ್ಯಾಶ್'],
    en: {
      title: 'Understanding NPK Values',
      answer:
        'N (Nitrogen) supports leafy growth (optimal: 280–560 kg/ha), P (Phosphorus) supports strong roots and flowering (optimal: 10–25 kg/ha), and K (Potassium) improves disease resistance and grain quality (optimal: 110–280 kg/ha). You can use the Smart Fertilizer Calculator with your verified lab report to estimate nutrient needs.',
      source: 'ICAR Nutrient Classification Guidelines',
      navigateTo: '/farmer/dashboard',
    },
    kn: {
      title: 'NPK ಮೌಲ್ಯಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವುದು',
      answer:
        'N (ಸಾರಜನಕ) ಎಲೆಗಳ ಬೆಳವಣಿಗೆಗೆ (ಉತ್ತಮ: 280–560 kg/ha), P (ರಂಜಕ) ಬೇರುಗಳ ಬಲಕ್ಕೆ (ಉತ್ತಮ: 10–25 kg/ha), ಮತ್ತು K (ಪೊಟ್ಯಾಶ್) ರೋಗ ನಿರೋಧಕ ಶಕ್ತಿಗೆ (ಉತ್ತಮ: 110–280 kg/ha) ಸಹಾಯ ಮಾಡುತ್ತದೆ. ನಿಖರ ಲೆಕ್ಕಾಚಾರಕ್ಕಾಗಿ ನಿಮ್ಮ ಪರಿಶೀಲಿತ ವರದಿಯೊಂದಿಗೆ ರಸಗೊಬ್ಬರ ಕ್ಯಾಲ್ಕುಲೇಟರ್ ಬಳಸಿ.',
      source: 'ICAR ಪೋಷಕಾಂಶ ಮಾರ್ಗದರ್ಶಿ',
      navigateTo: '/farmer/dashboard',
    },
  },
  {
    id: 'soil_report',
    keywords: ['report', 'health card', 'score', 'pdf', 'interpretation', 'ec', 'organic carbon', 'ವರದಿ', 'ಮಣ್ಣಿನ ವರದಿ'],
    en: {
      title: 'Understanding Your Digital Soil Report',
      answer:
        'Your Digital Soil Report shows verified laboratory measurements (pH, EC, Organic Carbon, N, P, K, and micronutrients), validated reference ranges, parameter interpretations, and crop/fertilizer guidance. You can preview it online or download the official PDF from the "Soil Reports" tab in your Farmer Dashboard.',
      source: 'Smart Soil Portal Documentation',
      navigateTo: '/farmer/dashboard',
    },
    kn: {
      title: 'ನಿಮ್ಮ ಡಿಜಿಟಲ್ ಮಣ್ಣಿನ ವರದಿಯನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವುದು',
      answer:
        'ನಿಮ್ಮ ಡಿಜಿಟಲ್ ಮಣ್ಣಿನ ವರದಿಯು ಪರಿಶೀಲಿತ ಪ್ರಯೋಗಾಲಯದ ಅಳತೆಗಳು (pH, EC, ಸಾವಯವ ಇಂಗಾಲ, N, P, K), ಪ್ರಮಾಣಿತ ಮಿತಿಗಳು ಮತ್ತು ವ್ಯಾಖ್ಯಾನಗಳನ್ನು ತೋರಿಸುತ್ತದೆ. ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನ "ಮಣ್ಣಿನ ವರದಿಗಳು" ವಿಭಾಗದಿಂದ ನೀವು PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು.',
      source: 'ಸ್ಮಾರ್ಟ್ ಸಾಯಿಲ್ ಪೋರ್ಟಲ್ ಮಾರ್ಗದರ್ಶಿ',
      navigateTo: '/farmer/dashboard',
    },
  },
  {
    id: 'testing_process',
    keywords: ['process', 'how to test', 'collect', 'sampling', 'soil test', 'ಮಣ್ಣು ಪರೀಕ್ಷೆ', 'ಮಾದರಿ ಸಂಗ್ರಹ'],
    en: {
      title: 'Soil Testing Process',
      answer:
        '1) Collect 8–10 topsoil cores (15 cm deep) in a zig-zag pattern across your plot, mix cleanly in a bucket, and take ~500g composite sample. 2) Book an appointment with an approved laboratory (drop-off or field pickup). 3) The lab logs your sample with a QR code, tests it, and publishes your verified Soil Health Report.',
      source: 'ICAR Standard Soil Sampling Protocol',
      navigateTo: '/book-test',
    },
    kn: {
      title: 'ಮಣ್ಣು ಪರೀಕ್ಷಾ ಪ್ರಕ್ರಿಯೆ',
      answer:
        '1) ನಿಮ್ಮ ಹೊಲದ ವಿವಿಧ ಭಾಗಗಳಿಂದ 15 ಸೆಂ.ಮೀ ಆಳದ ಮಣ್ಣನ್ನು ಸಂಗ್ರಹಿಸಿ ಚೆನ್ನಾಗಿ ಮಿಶ್ರಣ ಮಾಡಿ ಸುಮಾರು 500 ಗ್ರಾಂ ಮಾದರಿ ತೆಗೆದುಕೊಳ್ಳಿ. 2) ಮಾನ್ಯತೆ ಪಡೆದ ಪ್ರಯೋಗಾಲಯದಲ್ಲಿ ನೇಮಕಾತಿ ಬುಕ್ ಮಾಡಿ. 3) ಪ್ರಯೋಗಾಲಯವು QR ಕೋಡ್‌ನೊಂದಿಗೆ ಮಾದರಿಯನ್ನು ಪರೀಕ್ಷಿಸಿ ವರದಿಯನ್ನು ಪ್ರಕಟಿಸುತ್ತದೆ.',
      source: 'ICAR ಪ್ರಮಾಣಿತ ಮಣ್ಣು ಮಾದರಿ ವಿಧಾನ',
      navigateTo: '/book-test',
    },
  },
  {
    id: 'appointment_booking',
    keywords: ['book', 'appointment', 'schedule', 'reschedule', 'cancel', 'slot', 'lab', 'ಬುಕ್', 'ನೇಮಕಾತಿ', 'ಪ್ರಯೋಗಾಲಯ'],
    en: {
      title: 'Booking & Managing Appointments',
      answer:
        'Go to "Book Soil Test" or "Verified Laboratories", select your farm, choose an approved lab by location, pick an available date and time slot, and confirm to get a unique Booking ID. You can reschedule or cancel pending/confirmed bookings anytime from your Farmer Dashboard.',
      source: 'Smart Soil Portal Documentation',
      navigateTo: '/book-test',
    },
    kn: {
      title: 'ನೇಮಕಾತಿ ಬುಕಿಂಗ್ ಮತ್ತು ನಿರ್ವಹಣೆ',
      answer:
        '"ಮಣ್ಣು ಪರೀಕ್ಷೆ ಬುಕ್ ಮಾಡಿ" ಅಥವಾ "ಪ್ರಯೋಗಾಲಯಗಳು" ಪುಟಕ್ಕೆ ಹೋಗಿ, ನಿಮ್ಮ ಹೊಲ ಮತ್ತು ಹತ್ತಿರದ ಪ್ರಯೋಗಾಲಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ, ಲಭ್ಯವಿರುವ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ಆರಿಸಿ ಬುಕಿಂಗ್ ದೃಢೀಕರಿಸಿ.',
      source: 'ಸ್ಮಾರ್ಟ್ ಸಾಯಿಲ್ ಪೋರ್ಟಲ್ ಮಾರ್ಗದರ್ಶಿ',
      navigateTo: '/book-test',
    },
  },
  {
    id: 'sample_tracking',
    keywords: ['track', 'sample', 'qr', 'status', 'ಟ್ರ್ಯಾಕ್', 'ಮಾದರಿ', 'ಸ್ಥಿತಿ'],
    en: {
      title: 'Tracking Your Soil Sample',
      answer:
        'Every accepted sample receives a unique Sample ID and QR code. In your Farmer Dashboard under "Appointments & Samples", click "Track Sample" to see all 6 stages: 1) Appointment confirmed, 2) Sample collected, 3) Sample received by lab, 4) Testing in progress, 5) Testing completed, and 6) Report published.',
      source: 'Smart Soil Portal Documentation',
      navigateTo: '/farmer/dashboard',
    },
    kn: {
      title: 'ನಿಮ್ಮ ಮಣ್ಣಿನ ಮಾದರಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡುವುದು',
      answer:
        'ಪ್ರತಿ ಮಾದರಿಗೆ ವಿಶಿಷ್ಟ ಮಾದರಿ ID ಮತ್ತು QR ಕೋಡ್ ನೀಡಲಾಗುತ್ತದೆ. ನಿಮ್ಮ ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ "ಮಾದರಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ" ಕ್ಲಿಕ್ ಮಾಡುವ ಮೂಲಕ 6 ಹಂತಗಳ ಪ್ರಗತಿಯನ್ನು ಸಮಯದೊಂದಿಗೆ ನೋಡಬಹುದು.',
      source: 'ಸ್ಮಾರ್ಟ್ ಸಾಯಿಲ್ ಪೋರ್ಟಲ್ ಮಾರ್ಗದರ್ಶಿ',
      navigateTo: '/farmer/dashboard',
    },
  },
  {
    id: 'soil_management',
    keywords: ['manage', 'organic', 'compost', 'fym', 'fertility', 'rotation', 'salinity', 'ಸಾವಯವ', 'ಗೊಬ್ಬರ', 'ಫಲವತ್ತತೆ'],
    en: {
      title: 'General Soil Management Practices',
      answer:
        'Healthy soils benefit from adding well-decomposed Farmyard Manure (FYM) or vermicompost to build Organic Carbon, practicing crop rotation with legumes (like Moong or Chickpea) to fix nitrogen naturally, ensuring good field drainage, and testing soil every 1–2 years before applying fertilizers.',
      source: 'ICAR Sustainable Soil Management Guidelines',
    },
    kn: {
      title: 'ಸಾಮಾನ್ಯ ಮಣ್ಣು ನಿರ್ವಹಣೆ ಕ್ರಮಗಳು',
      answer:
        'ಉತ್ತಮ ಮಣ್ಣಿನ ಫಲವತ್ತತೆಗಾಗಿ ಚೆನ್ನಾಗಿ ಕೊಳೆತ ಕೊಟ್ಟಿಗೆ ಗೊಬ್ಬರ (FYM) ಅಥವಾ ಎರೆಹುಳು ಗೊಬ್ಬರವನ್ನು ಬಳಸಿ, ದ್ವಿದಳ ಧಾನ್ಯಗಳೊಂದಿಗೆ ಬೆಳೆ ಆವರ್ತನ ಮಾಡಿ, ಸರಿಯಾದ ನೀರು ಬಸಿದುಹೋಗುವ ವ್ಯವಸ್ಥೆ ಇರಲಿ ಮತ್ತು ಪ್ರತಿ 1–2 ವರ್ಷಕ್ಕೊಮ್ಮೆ ಮಣ್ಣು ಪರೀಕ್ಷೆ ಮಾಡಿಸಿ.',
      source: 'ICAR ಸುಸ್ಥಿರ ಮಣ್ಣು ನಿರ್ವಹಣೆ ಮಾರ್ಗದರ್ಶಿ',
    },
  },
];

const UNSUPPORTED_PESTICIDE_KEYWORDS = [
  'pesticide',
  'insecticide',
  'fungicide',
  'herbicide',
  'weedicide',
  'spray',
  'chemical dose',
  'roundup',
  'chlorpyrifos',
  'imidacloprid',
  'ಕೀಟನಾಶಕ',
  'ಕಳೆನಾಶಕ',
];

const NAVIGATION_COMMANDS = [
  { phrases: ['go to dashboard', 'open dashboard', 'my dashboard', 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ'], path: '/farmer/dashboard', labelEn: 'Farmer Dashboard', labelKn: 'ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' },
  { phrases: ['book test', 'book soil test', 'book appointment', 'ಪರೀಕ್ಷೆ ಬುಕ್ ಮಾಡಿ'], path: '/book-test', labelEn: 'Book Soil Test', labelKn: 'ಮಣ್ಣು ಪರೀಕ್ಷೆ ಬುಕ್ ಮಾಡಿ' },
  { phrases: ['find labs', 'open labs', 'laboratories', 'ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ'], path: '/labs', labelEn: 'Verified Laboratories', labelKn: 'ಪ್ರಯೋಗಾಲಯಗಳು' },
  { phrases: ['go home', 'open home', 'homepage', 'ಮುಖಪುಟ'], path: '/', labelEn: 'Homepage', labelKn: 'ಮುಖಪುಟ' },
  { phrases: ['login', 'sign in', 'ಸೈನ್ ಇನ್'], path: '/login', labelEn: 'Sign In', labelKn: 'ಸೈನ್ ಇನ್' },
];

function detectNavigation(text) {
  const lower = text.toLowerCase();
  for (const cmd of NAVIGATION_COMMANDS) {
    if (cmd.phrases.some((p) => lower.includes(p))) {
      return cmd;
    }
  }
  return null;
}

function answerChatbotQuery({ message, language = 'en', farmerContext = null }) {
  const lang = language === 'kn' ? 'kn' : 'en';
  const text = String(message || '').trim();
  const lower = text.toLowerCase();

  // 1. Refuse unsupported pesticide / chemical brand prescriptions
  if (UNSUPPORTED_PESTICIDE_KEYWORDS.some((kw) => lower.includes(kw))) {
    return {
      topic: 'unsupported_pesticide',
      isFallback: true,
      adviceType: 'unsupported_redirect',
      title: lang === 'kn' ? 'ಬೆಂಬಲವಿಲ್ಲದ ರಾಸಾಯನಿಕ ಸಲಹೆ' : 'Unsupported Pesticide / Chemical Advice',
      answer:
        lang === 'kn'
          ? 'ಕ್ಷಮಿಸಿ, ಸ್ಮಾರ್ಟ್ ಸಾಯಿಲ್ ಚಾಟ್‌ಬಾಟ್ ಕೀಟನಾಶಕಗಳು, ಕಳೆನಾಶಕಗಳು ಅಥವಾ ರಾಸಾಯನಿಕ ಸಿಂಪಡಣೆ ಪ್ರಮಾಣಗಳನ್ನು ಶಿಫಾರಸು ಮಾಡುವುದಿಲ್ಲ. ಸುರಕ್ಷಿತ ಮತ್ತು ನಿಖರ ಸಲಹೆಗಾಗಿ ದಯವಿಟ್ಟು ನಿಮ್ಮ ಸ್ಥಳೀಯ ಕೃಷಿ ಅಧಿಕಾರಿ ಅಥವಾ KVK ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ.'
          : 'I cannot recommend pesticides, herbicides, or chemical spray dosages. For safe pest or disease management, please consult a certified local agricultural officer or Krishi Vigyan Kendra (KVK).',
      source: 'Smart Soil Safety Policy',
      disclaimer: DISCLAIMERS[lang],
      navigateTo: null,
    };
  }

  // 2. Check explicit voice/text navigation commands
  const navCmd = detectNavigation(text);
  if (navCmd && (lower.startsWith('go ') || lower.startsWith('open ') || lower.includes('navigate'))) {
    return {
      topic: 'navigation',
      isFallback: false,
      adviceType: 'portal_navigation',
      title: lang === 'kn' ? 'ಪೋರ್ಟಲ್ ನ್ಯಾವಿಗೇಷನ್' : 'Portal Navigation',
      answer:
        lang === 'kn'
          ? `ನಿಮ್ಮನ್ನು ${navCmd.labelKn} ಪುಟಕ್ಕೆ ಕರೆದೊಯ್ಯಲಾಗುತ್ತಿದೆ.`
          : `Navigating you to ${navCmd.labelEn}.`,
      source: 'Smart Soil Voice & Portal Navigation',
      disclaimer: DISCLAIMERS[lang],
      navigateTo: navCmd.path,
    };
  }

  // 3. Match agricultural knowledge base topics
  for (const topic of KNOWLEDGE_TOPICS) {
    if (topic.keywords.some((kw) => lower.includes(kw))) {
      const content = topic[lang];
      let extraPersonalContext = '';
      if (
        farmerContext &&
        (topic.id === 'sample_tracking' || topic.id === 'appointment_booking' || topic.id === 'soil_report')
      ) {
        extraPersonalContext =
          lang === 'kn'
            ? ` (ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ಪ್ರಸ್ತುತ ${farmerContext.farmsCount} ಹೊಲಗಳು ಮತ್ತು ${farmerContext.reportsCount} ವರದಿಗಳಿವೆ.)`
            : ` (Your account currently has ${farmerContext.farmsCount} registered farm(s) and ${farmerContext.reportsCount} published report(s).)`;
      }

      return {
        topic: topic.id,
        isFallback: false,
        adviceType: 'general_guidance',
        title: content.title,
        answer: `${content.answer}${extraPersonalContext}`,
        source: content.source,
        disclaimer: DISCLAIMERS[lang],
        navigateTo: content.navigateTo || (navCmd ? navCmd.path : null),
      };
    }
  }

  // 4. Fallback for unsupported or unrecognized questions
  return {
    topic: 'fallback',
    isFallback: true,
    adviceType: 'general_guidance',
    title: lang === 'kn' ? 'ಸಹಾಯ ವಿಷಯಗಳು' : 'How I Can Help',
    answer:
      lang === 'kn'
        ? 'ಕ್ಷಮಿಸಿ, ಆ ಪ್ರಶ್ನೆಗೆ ನನ್ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿದ ಉತ್ತರವಿಲ್ಲ. ನೀವು ಮಣ್ಣಿನ pH, NPK ಮೌಲ್ಯಗಳು, ಮಣ್ಣು ಪರೀಕ್ಷಾ ಪ್ರಕ್ರಿಯೆ, ನೇಮಕಾತಿ ಬುಕಿಂಗ್, ಮಾದರಿ ಟ್ರ್ಯಾಕಿಂಗ್, ಮಣ್ಣಿನ ವರದಿಗಳು ಅಥವಾ ಸಾಮಾನ್ಯ ಮಣ್ಣು ನಿರ್ವಹಣೆಯ ಬಗ್ಗೆ ಕೇಳಬಹುದು.'
        : 'I do not have a verified answer for that question. I can help you with Soil pH, NPK values, understanding soil reports, the soil testing process, appointment booking, sample tracking, and general soil-management practices.',
    source: 'Smart Soil Knowledge Base',
    disclaimer: DISCLAIMERS[lang],
    navigateTo: navCmd ? navCmd.path : null,
  };
}

module.exports = {
  DISCLAIMERS,
  KNOWLEDGE_TOPICS,
  answerChatbotQuery,
};
