/**
 * Smart Fertilizer Calculator Service
 *
 * Configurable, source-documented agronomic calculation engine based on
 * ICAR (Indian Council of Agricultural Research) / State Agricultural University (SAU)
 * general NPK crop baselines and soil-test-based adjustment factors.
 *
 * Distinctly separates verified laboratory measurements from calculated fertilizer
 * guidance and recommends local agricultural expert verification.
 */

const AREA_CONVERSION_TO_HECTARES = {
  hectares: { factor: 1.0, label: 'Hectares (ha)' },
  acres: { factor: 0.404686, label: 'Acres' },
  bigha: { factor: 0.2509, label: 'Bigha (standard 0.2509 ha)' },
};

const SOIL_TEST_THRESHOLDS = {
  nitrogen: { lowMax: 280, highMin: 560, unit: 'kg/ha' },
  phosphorus: { lowMax: 10, highMin: 25, unit: 'kg/ha' },
  potassium: { lowMax: 110, highMin: 280, unit: 'kg/ha' },
};

const ADJUSTMENT_FACTORS = {
  low: { multiplier: 1.25, label: 'Low (+25% over standard baseline)' },
  optimal: { multiplier: 1.0, label: 'Medium/Optimal (100% standard baseline)' },
  high: { multiplier: 0.75, label: 'High (-25% maintenance dose)' },
};

const CROP_FERTILIZER_GUIDELINES = {
  Wheat: {
    baseN_kgHa: 120,
    baseP2O5_kgHa: 60,
    baseK2O_kgHa: 40,
    source: 'ICAR-IIWBR General Irrigated Wheat NPK Guideline (120:60:40 kg/ha)',
    timingNote: 'Apply full P & K and 50% N as basal dose; remaining 50% N in 2 splits at CRI and tillering.',
  },
  'Rice (Paddy)': {
    baseN_kgHa: 120,
    baseP2O5_kgHa: 60,
    baseK2O_kgHa: 40,
    source: 'ICAR-NRRI Standard Irrigated Rice NPK Guideline (120:60:40 kg/ha)',
    timingNote: 'Apply full P and 50% K as basal; apply N in 3 splits (basal, active tillering, panicle initiation).',
  },
  Maize: {
    baseN_kgHa: 120,
    baseP2O5_kgHa: 60,
    baseK2O_kgHa: 40,
    source: 'ICAR-IIMR Standard Maize NPK Guideline (120:60:40 kg/ha)',
    timingNote: 'Apply full P & K and 25% N at sowing; top-dress remaining N at knee-high and tasseling stages.',
  },
  Cotton: {
    baseN_kgHa: 100,
    baseP2O5_kgHa: 50,
    baseK2O_kgHa: 50,
    source: 'ICAR-CICR Irrigated Cotton NPK Guideline (100:50:50 kg/ha)',
    timingNote: 'Apply P & K as basal; split N at squaring and flowering stages.',
  },
  Groundnut: {
    baseN_kgHa: 25,
    baseP2O5_kgHa: 50,
    baseK2O_kgHa: 45,
    source: 'ICAR-DGR Groundnut NPK Guideline (25:50:45 kg/ha)',
    timingNote: 'Apply entire NPK dose as basal at sowing; supplement gypsum at flowering if needed.',
  },
  Soybean: {
    baseN_kgHa: 30,
    baseP2O5_kgHa: 60,
    baseK2O_kgHa: 40,
    source: 'ICAR-IISR Soybean NPK Guideline (30:60:40 kg/ha)',
    timingNote: 'Apply full NPK as basal dose with Rhizobium seed inoculation.',
  },
  'Chickpea (Gram)': {
    baseN_kgHa: 20,
    baseP2O5_kgHa: 40,
    baseK2O_kgHa: 20,
    source: 'ICAR-IIPR Chickpea NPK Guideline (20:40:20 kg/ha)',
    timingNote: 'Apply full dose as basal placement below seed at sowing.',
  },
  Mustard: {
    baseN_kgHa: 80,
    baseP2O5_kgHa: 40,
    baseK2O_kgHa: 30,
    source: 'ICAR-DRMR Irrigated Mustard NPK Guideline (80:40:30 kg/ha)',
    timingNote: 'Apply 50% N + full P & K at sowing; 50% N after first irrigation.',
  },
  Sugarcane: {
    baseN_kgHa: 250,
    baseP2O5_kgHa: 100,
    baseK2O_kgHa: 120,
    source: 'ICAR-IISR Sugarcane NPK Guideline (250:100:120 kg/ha)',
    timingNote: 'Apply P & K at planting; split N across 3-4 applications up to 120 days.',
  },
  Potato: {
    baseN_kgHa: 150,
    baseP2O5_kgHa: 80,
    baseK2O_kgHa: 100,
    source: 'ICAR-CPRI Potato NPK Guideline (150:80:100 kg/ha)',
    timingNote: 'Apply 50% N + full P & K at planting; remaining 50% N at earthing up (25-30 days).',
  },
  Tomato: {
    baseN_kgHa: 120,
    baseP2O5_kgHa: 80,
    baseK2O_kgHa: 80,
    source: 'ICAR-IIHR Open-Pollinated Tomato NPK Guideline (120:80:80 kg/ha)',
    timingNote: 'Apply P & K as basal; split N across transplanting, flowering, and fruiting.',
  },
  Onion: {
    baseN_kgHa: 100,
    baseP2O5_kgHa: 50,
    baseK2O_kgHa: 50,
    source: 'ICAR-DOGR Onion NPK Guideline (100:50:50 kg/ha)',
    timingNote: 'Apply full P & K and 50% N before transplanting; top-dress 50% N at 30-45 days.',
  },
};

const FERTILIZER_PRODUCTS = {
  nitrogen: [
    { productName: 'Urea (46% N)', nutrientPercent: 46, bagSizeKg: 45 },
    { productName: 'Ammonium Sulphate (20.6% N)', nutrientPercent: 20.6, bagSizeKg: 50 },
  ],
  phosphorus: [
    { productName: 'DAP (18-46-0, 46% P2O5)', nutrientPercent: 46, bagSizeKg: 50 },
    { productName: 'Single Super Phosphate SSP (16% P2O5)', nutrientPercent: 16, bagSizeKg: 50 },
  ],
  potassium: [
    { productName: 'Muriate of Potash MOP (60% K2O)', nutrientPercent: 60, bagSizeKg: 50 },
  ],
};

const VERIFICATION_DISCLAIMER =
  'Calculated Guidance Notice: Laboratory soil values (N, P, K in kg/ha) are verified test measurements, whereas recommended fertilizer quantities are calculated estimates derived from general ICAR/SAU crop baselines. Please verify final dosages with your local agricultural extension officer or Krishi Vigyan Kendra (KVK) before field application.';

function classifySoilNutrient(nutrientKey, value) {
  const threshold = SOIL_TEST_THRESHOLDS[nutrientKey];
  if (value < threshold.lowMax) return 'low';
  if (value > threshold.highMin) return 'high';
  return 'optimal';
}

function round2(val) {
  return Number(Number(val).toFixed(2));
}

function calculateFertilizerPlan({
  cropName,
  areaValue,
  areaUnit = 'acres',
  nitrogen,
  phosphorus,
  potassium,
  ph = null,
}) {
  const guideline = CROP_FERTILIZER_GUIDELINES[cropName];
  if (!guideline) {
    throw new Error(`Unsupported crop guideline: ${cropName}`);
  }

  const unitConfig = AREA_CONVERSION_TO_HECTARES[areaUnit];
  if (!unitConfig) {
    throw new Error(`Unsupported area unit: ${areaUnit}`);
  }

  const areaNum = Number(areaValue);
  const areaHectares = round2(areaNum * unitConfig.factor);

  const nVal = Number(nitrogen);
  const pVal = Number(phosphorus);
  const kVal = Number(potassium);

  const nRating = classifySoilNutrient('nitrogen', nVal);
  const pRating = classifySoilNutrient('phosphorus', pVal);
  const kRating = classifySoilNutrient('potassium', kVal);

  const nFactor = ADJUSTMENT_FACTORS[nRating];
  const pFactor = ADJUSTMENT_FACTORS[pRating];
  const kFactor = ADJUSTMENT_FACTORS[kRating];

  const nPerHa = round2(guideline.baseN_kgHa * nFactor.multiplier);
  const pPerHa = round2(guideline.baseP2O5_kgHa * pFactor.multiplier);
  const kPerHa = round2(guideline.baseK2O_kgHa * kFactor.multiplier);

  const totalN = round2(nPerHa * areaHectares);
  const totalP2O5 = round2(pPerHa * areaHectares);
  const totalK2O = round2(kPerHa * areaHectares);

  function computeProductOptions(nutrientTotalKg, products) {
    return products.map((prod) => {
      const productKg = round2(nutrientTotalKg / (prod.nutrientPercent / 100));
      const estimatedBags = round2(productKg / prod.bagSizeKg);
      return {
        productName: prod.productName,
        nutrientPercent: prod.nutrientPercent,
        requiredProductKg: productKg,
        bagSizeKg: prod.bagSizeKg,
        estimatedBags,
      };
    });
  }

  const fertilizerOptions = {
    nitrogen: computeProductOptions(totalN, FERTILIZER_PRODUCTS.nitrogen),
    phosphorus: computeProductOptions(totalP2O5, FERTILIZER_PRODUCTS.phosphorus),
    potassium: computeProductOptions(totalK2O, FERTILIZER_PRODUCTS.potassium),
  };

  const calculationSteps = [
    `Area Conversion: ${areaNum} ${areaUnit} × ${unitConfig.factor} = ${areaHectares} hectares.`,
    `Crop Baseline (${cropName}): ${guideline.baseN_kgHa} kg/ha N, ${guideline.baseP2O5_kgHa} kg/ha P2O5, ${guideline.baseK2O_kgHa} kg/ha K2O (${guideline.source}).`,
    `Nitrogen Adjustment: Lab N = ${nVal} kg/ha (${nRating}) → ${nFactor.label} → ${nPerHa} kg/ha × ${areaHectares} ha = ${totalN} kg N total.`,
    `Phosphorus Adjustment: Lab P = ${pVal} kg/ha (${pRating}) → ${pFactor.label} → ${pPerHa} kg/ha × ${areaHectares} ha = ${totalP2O5} kg P2O5 total.`,
    `Potassium Adjustment: Lab K = ${kVal} kg/ha (${kRating}) → ${kFactor.label} → ${kPerHa} kg/ha × ${areaHectares} ha = ${totalK2O} kg K2O total.`,
    `Product Conversion: Product kg = Required Nutrient kg ÷ (Product Nutrient % ÷ 100). Note: If using DAP (18-46-0), deduct its 18% N contribution from the Urea requirement.`,
  ];

  return {
    laboratoryMeasurements: {
      nitrogenKgHa: nVal,
      phosphorusKgHa: pVal,
      potassiumKgHa: kVal,
      ph: ph !== null && ph !== '' ? Number(ph) : null,
      ratings: { nitrogen: nRating, phosphorus: pRating, potassium: kRating },
    },
    calculatedGuidance: {
      cropName,
      areaValue: areaNum,
      areaUnit,
      areaHectares,
      sourceReference: guideline.source,
      timingNote: guideline.timingNote,
      nutrientRequirements: {
        nitrogen: { perHectareKg: nPerHa, totalKg: totalN, rating: nRating, factor: nFactor.multiplier },
        phosphorusP2O5: { perHectareKg: pPerHa, totalKg: totalP2O5, rating: pRating, factor: pFactor.multiplier },
        potassiumK2O: { perHectareKg: kPerHa, totalKg: totalK2O, rating: kRating, factor: kFactor.multiplier },
      },
      fertilizerOptions,
      calculationSteps,
    },
    verificationDisclaimer: VERIFICATION_DISCLAIMER,
  };
}

module.exports = {
  AREA_CONVERSION_TO_HECTARES,
  CROP_FERTILIZER_GUIDELINES,
  VERIFICATION_DISCLAIMER,
  calculateFertilizerPlan,
};
