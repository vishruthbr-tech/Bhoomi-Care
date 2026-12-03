import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES, translations } from '../src/i18n/translations.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('1. Verifying supported languages (English, Kannada, Hindi)...');
assert.deepStrictEqual(
  SUPPORTED_LANGUAGES.map((l) => l.code),
  ['en', 'kn', 'hi']
);

const enKeys = Object.keys(translations.en);
assert(enKeys.length >= 90, `Expected >= 90 translation keys, found ${enKeys.length}`);

for (const lang of ['en', 'kn', 'hi']) {
  const dict = translations[lang];
  assert(dict, `Missing dictionary for ${lang}`);
  for (const key of enKeys) {
    assert(
      typeof dict[key] === 'string' && dict[key].trim().length > 0,
      `Missing or empty key "${key}" in language "${lang}"`
    );
  }
}
console.log(`   PASS: All ${enKeys.length} translation keys present and non-empty in EN, KN, HI.`);

console.log('2. Verifying Kannada & Hindi Unicode script presence...');
assert(/[\u0C80-\u0CFF]/.test(translations.kn['brand.name']), 'Kannada script expected in kn');
assert(/[\u0900-\u097F]/.test(translations.hi['brand.name']), 'Devanagari script expected in hi');
console.log('   PASS: Kannada and Devanagari Unicode scripts verified.');

console.log('3. Verifying Unicode font links in client/index.html...');
const indexHtml = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
assert(indexHtml.includes('Noto+Sans+Kannada'), 'Noto Sans Kannada font missing in index.html');
assert(indexHtml.includes('Noto+Sans+Devanagari'), 'Noto Sans Devanagari font missing in index.html');
console.log('   PASS: Unicode Google Fonts configured in index.html.');

console.log('4. Verifying scientific units & lab name preservation...');
assert(translations.kn['analytics.npkTitle'].includes('(kg/ha)'));
assert(translations.hi['analytics.npkTitle'].includes('(kg/ha)'));
assert(translations.kn['report.downloadPdf'].includes('PDF'));
assert(translations.hi['report.downloadPdf'].includes('PDF'));
console.log('   PASS: Scientific units and standard abbreviations preserved.');

console.log('\nAll Multilingual (EN, KN, HI) verification checks passed!');
