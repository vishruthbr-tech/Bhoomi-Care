/**
 * Smart Crop Recommendation Service
 *
 * Modular, rule-based agronomic advisory engine using standard soil pH,
 * NPK availability, soil texture, irrigation, and seasonal suitability ranges.
 * Designed as an isolated service so datasets and rules can be expanded or
 * replaced independently of HTTP controllers.
 */

const SEASON_LABELS = {
  Kharif: 'Kharif (Rainy / Monsoon)',
  Rabi: 'Rabi (Winter)',
  Zaid: 'Zaid (Summer)',
  Perennial: 'Perennial (Year-round)',
  All: 'All Seasons',
};

function formatSeasons(seasons) {
  return seasons.map((s) => SEASON_LABELS[s] || s).join(' / ');
}

const CROP_KNOWLEDGE_BASE = [
  {
    cropName: 'Wheat',
    seasons: ['Rabi'],
    idealPh: [6.0, 7.5],
    tolerablePh: [5.5, 8.2],
    preferredSoils: ['Alluvial', 'Loamy', 'Clay', 'Black'],
    minN: 240,
    minP: 18,
    minK: 140,
    preferredIrrigation: ['Canal', 'Borewell', 'Sprinkler', 'Drip'],
    guidance:
      'Sow at optimal soil moisture; split nitrogen application (50% basal, 50% at crown root initiation ~21 days).',
  },
  {
    cropName: 'Rice (Paddy)',
    seasons: ['Kharif', 'Rabi'],
    idealPh: [5.5, 7.0],
    tolerablePh: [5.0, 8.0],
    preferredSoils: ['Alluvial', 'Clay', 'Loamy'],
    minN: 250,
    minP: 18,
    minK: 150,
    preferredIrrigation: ['Canal', 'Borewell', 'Rainfed'],
    guidance:
      'Requires assured water availability or high rainfall; incorporate green manure or FYM before puddling.',
  },
  {
    cropName: 'Maize',
    seasons: ['Kharif', 'Rabi', 'Zaid'],
    idealPh: [5.8, 7.2],
    tolerablePh: [5.2, 8.0],
    preferredSoils: ['Loamy', 'Alluvial', 'Red', 'Black'],
    minN: 220,
    minP: 20,
    minK: 140,
    preferredIrrigation: ['Rainfed', 'Canal', 'Borewell', 'Drip', 'Sprinkler'],
    guidance:
      'Ensure good drainage to avoid waterlogging; apply zinc sulphate if soil zinc is below 0.6 mg/kg.',
  },
  {
    cropName: 'Cotton',
    seasons: ['Kharif'],
    idealPh: [6.5, 8.2],
    tolerablePh: [5.8, 8.5],
    preferredSoils: ['Black', 'Alluvial', 'Loamy'],
    minN: 200,
    minP: 18,
    minK: 160,
    preferredIrrigation: ['Rainfed', 'Drip', 'Canal', 'Borewell'],
    guidance:
      'Deep black soils retain moisture well; drip irrigation and potassium support boll development.',
  },
  {
    cropName: 'Groundnut',
    seasons: ['Kharif', 'Zaid'],
    idealPh: [6.0, 7.2],
    tolerablePh: [5.5, 7.8],
    preferredSoils: ['Sandy', 'Loamy', 'Red'],
    minN: 150,
    minP: 20,
    minK: 130,
    preferredIrrigation: ['Rainfed', 'Sprinkler', 'Drip'],
    guidance:
      'Light, well-drained soils favor pod development; apply gypsum (200 kg/acre) at flowering for pod filling.',
  },
  {
    cropName: 'Soybean',
    seasons: ['Kharif'],
    idealPh: [6.0, 7.5],
    tolerablePh: [5.5, 8.0],
    preferredSoils: ['Black', 'Loamy', 'Alluvial'],
    minN: 160,
    minP: 22,
    minK: 140,
    preferredIrrigation: ['Rainfed', 'Sprinkler', 'Canal'],
    guidance:
      'Treat seeds with Rhizobium culture to boost biological nitrogen fixation; avoid waterlogged fields.',
  },
  {
    cropName: 'Chickpea (Gram)',
    seasons: ['Rabi'],
    idealPh: [6.0, 7.8],
    tolerablePh: [5.5, 8.3],
    preferredSoils: ['Loamy', 'Black', 'Alluvial', 'Clay'],
    minN: 140,
    minP: 18,
    minK: 120,
    preferredIrrigation: ['Rainfed', 'Sprinkler', 'Canal'],
    guidance:
      'Thrives on residual soil moisture in Rabi; avoid excessive irrigation during vegetative growth.',
  },
  {
    cropName: 'Mustard',
    seasons: ['Rabi'],
    idealPh: [6.0, 7.8],
    tolerablePh: [5.5, 8.4],
    preferredSoils: ['Loamy', 'Alluvial', 'Sandy'],
    minN: 180,
    minP: 18,
    minK: 120,
    preferredIrrigation: ['Rainfed', 'Sprinkler', 'Borewell', 'Canal'],
    guidance:
      'Sulphur nutrition is critical for oil content; consider 15-20 kg/acre sulphur or gypsum.',
  },
  {
    cropName: 'Moong (Green Gram)',
    seasons: ['Kharif', 'Zaid'],
    idealPh: [6.2, 7.5],
    tolerablePh: [5.5, 8.2],
    preferredSoils: ['Loamy', 'Sandy', 'Alluvial', 'Red'],
    minN: 130,
    minP: 16,
    minK: 110,
    preferredIrrigation: ['Rainfed', 'Sprinkler', 'Drip'],
    guidance:
      'Short-duration legume (60-70 days) ideal for Zaid summer gap; enriches soil nitrogen for the next crop.',
  },
  {
    cropName: 'Pearl Millet (Bajra)',
    seasons: ['Kharif', 'Zaid'],
    idealPh: [6.0, 8.0],
    tolerablePh: [5.5, 8.5],
    preferredSoils: ['Sandy', 'Loamy', 'Red', 'Black'],
    minN: 150,
    minP: 14,
    minK: 110,
    preferredIrrigation: ['Rainfed', 'Sprinkler'],
    guidance:
      'Drought-tolerant cereal suited to low-rainfall and light-textured soils.',
  },
  {
    cropName: 'Sugarcane',
    seasons: ['Perennial', 'All'],
    idealPh: [6.2, 7.8],
    tolerablePh: [5.5, 8.5],
    preferredSoils: ['Alluvial', 'Black', 'Loamy'],
    minN: 280,
    minP: 24,
    minK: 190,
    preferredIrrigation: ['Canal', 'Borewell', 'Drip'],
    guidance:
      'Heavy nutrient and water feeder; drip fertigation and trash mulching improve water and nutrient efficiency.',
  },
  {
    cropName: 'Tomato',
    seasons: ['Kharif', 'Rabi', 'Zaid'],
    idealPh: [6.0, 7.0],
    tolerablePh: [5.5, 7.6],
    preferredSoils: ['Loamy', 'Red', 'Alluvial', 'Sandy'],
    minN: 220,
    minP: 22,
    minK: 180,
    preferredIrrigation: ['Drip', 'Borewell', 'Sprinkler'],
    guidance:
      'Requires well-drained soil, balanced potassium for fruit quality, and regular drip irrigation.',
  },
  {
    cropName: 'Potato',
    seasons: ['Rabi'],
    idealPh: [5.2, 6.6],
    tolerablePh: [4.8, 7.5],
    preferredSoils: ['Loamy', 'Sandy', 'Alluvial'],
    minN: 240,
    minP: 24,
    minK: 200,
    preferredIrrigation: ['Drip', 'Sprinkler', 'Borewell'],
    guidance:
      'Prefers friable, slightly acidic loamy/sandy soil and high potassium for tuber bulking.',
  },
  {
    cropName: 'Onion',
    seasons: ['Kharif', 'Rabi'],
    idealPh: [6.0, 7.5],
    tolerablePh: [5.5, 8.0],
    preferredSoils: ['Loamy', 'Alluvial', 'Black', 'Red'],
    minN: 200,
    minP: 20,
    minK: 160,
    preferredIrrigation: ['Drip', 'Sprinkler', 'Borewell'],
    guidance:
      'Avoid heavy clay soils that restrict bulb expansion; sulphur improves pungency and storage life.',
  },
];

const ADVISORY_DISCLAIMER =
  'Advisory Notice: These crop suggestions are generated using standard agronomic rules for soil pH, NPK levels, soil texture, irrigation, and season. They do not replace site-specific advice—please consider local rainfall forecasts, seed availability, market conditions, and guidance from your local agricultural extension officer before sowing.';

/**
 * Generates rule-based soil-management suggestions from measured soil properties.
 */
function buildSoilManagementSuggestions({ ph, nitrogen, phosphorus, potassium, organicCarbon, ec }) {
  const suggestions = [];

  if (ph < 5.5) {
    suggestions.push({
      area: 'Soil Acidity (pH)',
      severity: 'action_required',
      recommendation: `Soil pH (${ph}) is strongly acidic. Apply agricultural lime as per soil buffer recommendation and incorporate organic compost.`,
    });
  } else if (ph < 6.2) {
    suggestions.push({
      area: 'Soil Acidity (pH)',
      severity: 'monitor',
      recommendation: `Soil pH (${ph}) is slightly acidic. Suitable for acid-tolerant crops; monitor pH before next season.`,
    });
  } else if (ph > 8.2) {
    suggestions.push({
      area: 'Soil Alkalinity (pH)',
      severity: 'action_required',
      recommendation: `Soil pH (${ph}) is strongly alkaline. Apply gypsum based on soil test requirement, improve drainage, and add FYM/green manure.`,
    });
  } else if (ph > 7.6) {
    suggestions.push({
      area: 'Soil Alkalinity (pH)',
      severity: 'monitor',
      recommendation: `Soil pH (${ph}) is mildly alkaline. Incorporate well-decomposed organic matter to improve micronutrient availability.`,
    });
  }

  if (nitrogen < 280) {
    suggestions.push({
      area: 'Nitrogen (N)',
      severity: 'action_required',
      recommendation: `Available Nitrogen (${nitrogen} kg/ha) is below optimal (280-560 kg/ha). Split nitrogen doses and consider legume rotation or Rhizobium/Azotobacter biofertilizers.`,
    });
  }
  if (phosphorus < 15) {
    suggestions.push({
      area: 'Phosphorus (P)',
      severity: 'action_required',
      recommendation: `Available Phosphorus (${phosphorus} kg/ha) is low. Apply basal phosphorus (DAP/SSP) along with Phosphate Solubilizing Bacteria (PSB).`,
    });
  }
  if (potassium < 130) {
    suggestions.push({
      area: 'Potassium (K)',
      severity: 'action_required',
      recommendation: `Available Potassium (${potassium} kg/ha) is low. Supplement with Muriate of Potash (MOP) or potash-rich organic compost.`,
    });
  }

  if (organicCarbon !== null && organicCarbon !== undefined && organicCarbon !== '' && Number(organicCarbon) < 0.5) {
    suggestions.push({
      area: 'Organic Carbon',
      severity: 'monitor',
      recommendation: `Organic Carbon (${organicCarbon}%) is low. Add 2-3 tonnes/acre of FYM or vermicompost to improve soil structure and water retention.`,
    });
  }

  if (ec !== null && ec !== undefined && ec !== '' && Number(ec) >= 1.5) {
    suggestions.push({
      area: 'Salinity (EC)',
      severity: 'action_required',
      recommendation: `Electrical Conductivity (${ec} dS/m) indicates elevated salinity. Prefer salt-tolerant crops and ensure proper field drainage/leaching.`,
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      area: 'General Soil Health',
      severity: 'optimal',
      recommendation:
        'Core soil pH and NPK levels are within healthy ranges. Maintain soil fertility with balanced crop rotation and periodic organic matter additions.',
    });
  }

  return suggestions;
}

/**
 * Evaluates a single crop against the farmer's soil & farm conditions.
 */
function scoreCrop(crop, input) {
  let score = 0;
  const reasons = [];
  const gaps = [];

  // 1. Season compatibility (30 points)
  if (input.season === 'All' || crop.seasons.includes(input.season) || crop.seasons.includes('All')) {
    score += 30;
    const seasonDisplay =
      input.season === 'All' ? formatSeasons(crop.seasons) : SEASON_LABELS[input.season] || input.season;
    reasons.push(`Well-suited for the ${seasonDisplay} season`);
  } else {
    gaps.push(`Typically grown in ${formatSeasons(crop.seasons)} rather than ${SEASON_LABELS[input.season] || input.season}`);
  }

  // 2. Soil pH suitability (25 points)
  const [idealMin, idealMax] = crop.idealPh;
  const [tolMin, tolMax] = crop.tolerablePh;
  if (input.ph >= idealMin && input.ph <= idealMax) {
    score += 25;
    reasons.push(`Soil pH (${input.ph}) is in the ideal range (${idealMin}-${idealMax})`);
  } else if (input.ph >= tolMin && input.ph <= tolMax) {
    score += 14;
    reasons.push(`Soil pH (${input.ph}) is within tolerable limits (${tolMin}-${tolMax})`);
  } else {
    gaps.push(`Soil pH (${input.ph}) is outside preferred range (${idealMin}-${idealMax})`);
  }

  // 3. Soil type compatibility (20 points)
  if (crop.preferredSoils.includes(input.soilType)) {
    score += 20;
    reasons.push(`${input.soilType} soil texture supports root and nutrient uptake`);
  } else if (input.soilType === 'Other') {
    score += 10;
  } else {
    score += 5;
    gaps.push(`Prefers ${crop.preferredSoils.join('/')} soils over ${input.soilType}`);
  }

  // 4. NPK readiness (15 points)
  let npkHits = 0;
  const missingNutrients = [];
  if (input.nitrogen >= crop.minN) npkHits += 1;
  else missingNutrients.push(`N (${input.nitrogen} < ${crop.minN} kg/ha)`);

  if (input.phosphorus >= crop.minP) npkHits += 1;
  else missingNutrients.push(`P (${input.phosphorus} < ${crop.minP} kg/ha)`);

  if (input.potassium >= crop.minK) npkHits += 1;
  else missingNutrients.push(`K (${input.potassium} < ${crop.minK} kg/ha)`);

  score += npkHits * 5;
  if (npkHits === 3) {
    reasons.push('Measured N, P, and K meet baseline crop nutrient thresholds');
  } else {
    gaps.push(`Requires supplementation for ${missingNutrients.join(', ')}`);
  }

  // 5. Irrigation compatibility (10 points)
  if (crop.preferredIrrigation.includes(input.irrigationType)) {
    score += 10;
    reasons.push(`Compatible with ${input.irrigationType} irrigation`);
  } else {
    score += 3;
    gaps.push(`Typically requires ${crop.preferredIrrigation.join('/')} irrigation`);
  }

  const normalizedScore = Math.min(100, Math.max(0, Math.round(score)));
  const suitabilityLevel =
    normalizedScore >= 75 ? 'high' : normalizedScore >= 50 ? 'moderate' : 'low';

  const isPreferredMatch = (input.cropPreferences || []).some(
    (pref) => pref.toLowerCase() === crop.cropName.toLowerCase() || crop.cropName.toLowerCase().includes(pref.toLowerCase())
  );

  return {
    cropName: crop.cropName,
    season: formatSeasons(crop.seasons),
    suitabilityScore: normalizedScore,
    suitabilityLevel,
    isPreferredMatch,
    suitabilityConditions: {
      idealPh: `${idealMin} - ${idealMax}`,
      preferredSoils: crop.preferredSoils,
      minNpkKgHa: { N: crop.minN, P: crop.minP, K: crop.minK },
      irrigation: crop.preferredIrrigation,
    },
    rationale: [...reasons, ...gaps].join('. ') + '.',
    agriculturalGuidance: crop.guidance,
  };
}

/**
 * Generates expert-rule-based crop recommendations and soil-management advice.
 */
function generateCropRecommendations(rawInput) {
  const input = {
    ph: Number(rawInput.ph),
    nitrogen: Number(rawInput.nitrogen),
    phosphorus: Number(rawInput.phosphorus),
    potassium: Number(rawInput.potassium),
    organicCarbon: rawInput.organicCarbon ?? null,
    ec: rawInput.ec ?? null,
    soilType: rawInput.soilType || 'Loamy',
    irrigationType: rawInput.irrigationType || 'Rainfed',
    season: rawInput.season || 'Kharif',
    district: rawInput.district || '',
    state: rawInput.state || '',
    cropPreferences: Array.isArray(rawInput.cropPreferences) ? rawInput.cropPreferences : [],
  };

  const evaluated = CROP_KNOWLEDGE_BASE.map((crop) => scoreCrop(crop, input))
    .filter((item) => item.suitabilityScore >= 45 || item.isPreferredMatch)
    .sort((a, b) => {
      if (a.isPreferredMatch !== b.isPreferredMatch) {
        return a.isPreferredMatch ? -1 : 1;
      }
      return b.suitabilityScore - a.suitabilityScore;
    })
    .slice(0, 8);

  const soilManagementSuggestions = buildSoilManagementSuggestions(input);

  return {
    inputs: input,
    recommendedCrops: evaluated,
    soilManagementSuggestions,
    advisoryDisclaimer: ADVISORY_DISCLAIMER,
    generatedAt: new Date().toISOString(),
  };
}

module.exports = {
  CROP_KNOWLEDGE_BASE,
  ADVISORY_DISCLAIMER,
  generateCropRecommendations,
};
