const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

const REFERENCE_RANGES = [
  {
    key: 'ph',
    parameter: 'Soil pH',
    unit: 'pH',
    referenceRange: '6.5 - 7.5',
    interpret: (v) => {
      if (v < 5.5) return { status: 'Strongly Acidic', interpretation: 'Needs agricultural lime application.' };
      if (v < 6.5) return { status: 'Slightly Acidic', interpretation: 'Monitor pH; mild liming may help.' };
      if (v <= 7.5) return { status: 'Neutral (Optimal)', interpretation: 'Ideal pH range for nutrient availability.' };
      if (v <= 8.5) return { status: 'Slightly Alkaline', interpretation: 'Consider gypsum or organic matter.' };
      return { status: 'Strongly Alkaline', interpretation: 'High alkalinity; soil reclamation advised.' };
    },
  },
  {
    key: 'ec',
    parameter: 'Electrical Conductivity (EC)',
    unit: 'dS/m',
    referenceRange: '< 1.0 dS/m',
    interpret: (v) => {
      if (v < 1.0) return { status: 'Normal', interpretation: 'Safe salinity level for all crops.' };
      if (v <= 2.0) return { status: 'Moderate', interpretation: 'Suitable for salt-tolerant crops.' };
      return { status: 'High Salinity', interpretation: 'Excess soluble salts; leaching recommended.' };
    },
  },
  {
    key: 'organic_carbon',
    parameter: 'Organic Carbon (OC)',
    unit: '%',
    referenceRange: '0.50 - 0.75 %',
    interpret: (v) => {
      if (v < 0.5) return { status: 'Low', interpretation: 'Add FYM, compost, or green manure.' };
      if (v <= 0.75) return { status: 'Medium (Optimal)', interpretation: 'Adequate soil organic matter.' };
      return { status: 'High', interpretation: 'Rich organic matter supporting soil microbes.' };
    },
  },
  {
    key: 'nitrogen',
    parameter: 'Available Nitrogen (N)',
    unit: 'kg/ha',
    referenceRange: '280 - 560 kg/ha',
    interpret: (v) => {
      if (v < 280) return { status: 'Low', interpretation: 'Supplement with nitrogenous fertilizer or biofertilizer.' };
      if (v <= 560) return { status: 'Medium (Optimal)', interpretation: 'Sufficient nitrogen for standard crop growth.' };
      return { status: 'High', interpretation: 'Reduce basal nitrogen dose to prevent lodging.' };
    },
  },
  {
    key: 'phosphorus',
    parameter: 'Available Phosphorus (P)',
    unit: 'kg/ha',
    referenceRange: '10 - 25 kg/ha',
    interpret: (v) => {
      if (v < 10) return { status: 'Low', interpretation: 'Apply basal phosphorus (DAP/SSP) + PSB.' };
      if (v <= 25) return { status: 'Medium (Optimal)', interpretation: 'Adequate phosphorus for root development.' };
      return { status: 'High', interpretation: 'Maintenance dose only.' };
    },
  },
  {
    key: 'potassium',
    parameter: 'Available Potassium (K)',
    unit: 'kg/ha',
    referenceRange: '110 - 280 kg/ha',
    interpret: (v) => {
      if (v < 110) return { status: 'Low', interpretation: 'Supplement with MOP or potash-rich organic inputs.' };
      if (v <= 280) return { status: 'Medium (Optimal)', interpretation: 'Balanced potassium supporting disease resistance.' };
      return { status: 'High', interpretation: 'High potassium reserve; skip extra potash.' };
    },
  },
  {
    key: 'sulphur',
    parameter: 'Available Sulphur (S)',
    unit: 'mg/kg',
    referenceRange: '10 - 20 mg/kg',
    interpret: (v) =>
      v < 10
        ? { status: 'Deficient', interpretation: 'Supplement with elemental sulphur or gypsum.' }
        : { status: 'Sufficient', interpretation: 'Adequate sulphur level.' },
  },
  {
    key: 'zinc',
    parameter: 'Available Zinc (Zn)',
    unit: 'mg/kg',
    referenceRange: '0.6 - 1.2 mg/kg',
    interpret: (v) =>
      v < 0.6
        ? { status: 'Deficient', interpretation: 'Apply zinc sulphate as basal or foliar spray.' }
        : { status: 'Sufficient', interpretation: 'Adequate zinc micronutrient level.' },
  },
  {
    key: 'iron',
    parameter: 'Available Iron (Fe)',
    unit: 'mg/kg',
    referenceRange: '4.5 - 9.0 mg/kg',
    interpret: (v) =>
      v < 4.5
        ? { status: 'Deficient', interpretation: 'Apply ferrous sulphate or chelated iron.' }
        : { status: 'Sufficient', interpretation: 'Adequate iron availability.' },
  },
  {
    key: 'boron',
    parameter: 'Available Boron (B)',
    unit: 'mg/kg',
    referenceRange: '0.5 - 1.0 mg/kg',
    interpret: (v) =>
      v < 0.5
        ? { status: 'Deficient', interpretation: 'Apply borax / solubor in recommended micro-dose.' }
        : { status: 'Sufficient', interpretation: 'Adequate boron for flowering and fruit set.' },
  },
];

/**
 * Computes validated reference ranges and agronomic interpretations
 * strictly from verified laboratory measurements.
 */
function interpretSoilParameters(report) {
  const rows = [];

  for (const spec of REFERENCE_RANGES) {
    const raw = report[spec.key];
    if (raw === null || raw === undefined || raw === '') continue;
    const num = Number(raw);
    if (!Number.isFinite(num)) continue;
    const { status, interpretation } = spec.interpret(num);
    rows.push({
      key: spec.key,
      parameter: spec.parameter,
      value: num,
      unit: spec.unit,
      referenceRange: spec.referenceRange,
      status,
      interpretation,
    });
  }

  const extras = Array.isArray(report.additional_parameters) ? report.additional_parameters : [];
  for (const item of extras) {
    if (!item || !item.name) continue;
    rows.push({
      key: `extra_${item.name}`,
      parameter: item.name,
      value: Number(item.value),
      unit: item.unit || '—',
      referenceRange: 'Lab-specific',
      status: 'Recorded',
      interpretation: 'Measured additional laboratory parameter.',
    });
  }

  return rows;
}

async function generateReportQr(report) {
  const payload = JSON.stringify({
    type: 'SMART_SOIL_REPORT',
    reportCode: report.report_code,
    sampleCode: report.sample_code,
    bookingCode: report.booking_code,
  });
  const qrDataUrl = await QRCode.toDataURL(payload, { width: 220, margin: 1 });
  const qrBuffer = await QRCode.toBuffer(payload, { width: 220, margin: 1 });
  return { payload, qrDataUrl, qrBuffer };
}

function formatDateStr(val) {
  if (!val) return '—';
  return new Date(val).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Generates a professional PDF Buffer for a verified Soil Health Report.
 */
async function generateSoilReportPdfBuffer({ report, parameters, cropRecommendations, fertilizerGuidelines }) {
  const { qrBuffer } = await generateReportQr(report);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header Banner
    doc.rect(40, 35, 515, 72).fill('#144519');
    doc.fillColor('#ffffff').fontSize(17).font('Helvetica-Bold').text('SMART SOIL · DIGITAL SOIL HEALTH REPORT', 54, 48);
    doc
      .fontSize(10)
      .font('Helvetica')
      .text(`Report ID: ${report.report_code}   |   Sample ID: ${report.sample_code || '—'}`, 54, 72)
      .text(
        `Health Score: ${report.health_score}/100 (${String(report.overall_status).toUpperCase()})   |   Published: ${formatDateStr(report.published_at)}`,
        54,
        87
      );

    // QR Code in top-right of header area
    doc.image(qrBuffer, 476, 39, { width: 64, height: 64 });

    doc.fillColor('#1a241b');
    let y = 124;

    // Two-column info cards: Farmer Details & Farm Identification
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#144519').text('FARMER DETAILS', 40, y);
    doc.text('FARM IDENTIFICATION', 305, y);
    y += 16;

    doc.fontSize(9.5).font('Helvetica').fillColor('#1a241b');
    doc.text(`Name: ${report.farmer_name}`, 40, y);
    doc.text(`Farm Name: ${report.farm_name}`, 305, y);
    y += 14;
    doc.text(`Phone: ${report.farmer_phone || '—'}`, 40, y);
    doc.text(`Land Area: ${report.area_acres} acres`, 305, y);
    y += 14;
    doc.text(`Email: ${report.farmer_email || '—'}`, 40, y);
    doc.text(`Soil / Irrigation: ${report.soil_type} / ${report.irrigation_type || '—'}`, 305, y);
    y += 14;
    doc.text(
      `Location: ${report.farmer_village ? `${report.farmer_village}, ` : ''}${report.farmer_district || report.district}, ${report.farmer_state || report.state}`,
      40,
      y
    );
    doc.text(`Previous Crop: ${report.previous_crop || '—'}`, 305, y);
    y += 22;

    // Laboratory Details & Testing Metadata
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#144519').text('LABORATORY DETAILS', 40, y);
    doc.text('TESTING & SAMPLE METADATA', 305, y);
    y += 16;

    doc.fontSize(9.5).font('Helvetica').fillColor('#1a241b');
    doc.text(`Laboratory: ${report.lab_name}`, 40, y);
    doc.text(`Booking Code: ${report.booking_code}`, 305, y);
    y += 14;
    doc.text(`License No: ${report.license_number || '—'}`, 40, y);
    doc.text(`Sample ID: ${report.sample_code || '—'}`, 305, y);
    y += 14;
    doc.text(`Phone: ${report.lab_phone || '—'}`, 40, y);
    doc.text(`Testing Date: ${formatDateStr(report.tested_at)}`, 305, y);
    y += 14;
    doc.text(`Address: ${report.lab_address || `${report.lab_district}, ${report.lab_state}`}`, 40, y, {
      width: 245,
    });
    doc.text(`Package: ${report.test_package}`, 305, y);
    y += 28;

    // Soil Parameters Table
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#144519').text('SOIL PARAMETER ANALYSIS', 40, y);
    y += 16;

    // Table Header
    doc.rect(40, y, 515, 20).fill('#e8f5e9');
    doc.fillColor('#144519').fontSize(8.5).font('Helvetica-Bold');
    doc.text('Parameter', 46, y + 6);
    doc.text('Value', 195, y + 6);
    doc.text('Unit', 245, y + 6);
    doc.text('Ref. Range', 295, y + 6);
    doc.text('Interpretation', 385, y + 6);
    y += 22;

    doc.font('Helvetica').fontSize(8.5).fillColor('#1a241b');
    for (const row of parameters) {
      if (y > 720) {
        doc.addPage();
        y = 40;
      }
      doc.text(row.parameter, 46, y, { width: 145 });
      doc.font('Helvetica-Bold').text(String(row.value), 195, y, { width: 45 });
      doc.font('Helvetica').text(row.unit, 245, y, { width: 45 });
      doc.text(row.referenceRange, 295, y, { width: 85 });
      doc.text(`${row.status}: ${row.interpretation}`, 385, y, { width: 165 });
      y += 22;
      doc.moveTo(40, y - 4).lineTo(555, y - 4).strokeColor('#dce6dc').lineWidth(0.5).stroke();
    }

    y += 10;
    if (y > 690) {
      doc.addPage();
      y = 40;
    }

    // Laboratory Verification Details
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#144519').text('LABORATORY VERIFICATION', 40, y);
    y += 15;
    doc.fontSize(9.5).font('Helvetica').fillColor('#1a241b');
    doc.text(`Tested By: ${report.tested_by || '—'}`, 40, y);
    doc.text(
      `Verified By: ${report.verified_by || report.tested_by || '—'} (${formatDateStr(report.verified_at || report.published_at)})`,
      260,
      y
    );
    y += 16;
    if (report.lab_remarks) {
      doc.text(`Lab Remarks: ${report.lab_remarks}`, 40, y, { width: 515 });
      y += 24;
    }

    // Crop Recommendations
    if (cropRecommendations.length > 0) {
      if (y > 680) {
        doc.addPage();
        y = 40;
      }
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#144519').text('CROP RECOMMENDATIONS', 40, y);
      y += 15;
      doc.fontSize(9).font('Helvetica').fillColor('#1a241b');
      for (const c of cropRecommendations) {
        doc.text(`• ${c.crop_name} (${c.season}) — ${c.suitability_score}% (${c.suitability_level}): ${c.rationale}`, 46, y, {
          width: 505,
        });
        y += 16;
      }
      y += 6;
    }

    // Fertilizer Guidelines
    if (fertilizerGuidelines.length > 0) {
      if (y > 680) {
        doc.addPage();
        y = 40;
      }
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#144519').text('FERTILIZER GUIDELINES', 40, y);
      y += 15;
      doc.fontSize(9).font('Helvetica').fillColor('#1a241b');
      for (const f of fertilizerGuidelines) {
        doc.text(
          `• ${f.nutrient_or_amendment} [${f.current_level}]: ${f.recommended_product} (${f.dosage_per_acre}) — ${f.application_timing}`,
          46,
          y,
          { width: 505 }
        );
        y += 16;
      }
    }

    doc.end();
  });
}

module.exports = {
  REFERENCE_RANGES,
  interpretSoilParameters,
  generateReportQr,
  generateSoilReportPdfBuffer,
};
