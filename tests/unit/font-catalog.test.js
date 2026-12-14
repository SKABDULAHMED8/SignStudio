import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FONT_CATALOG, FONT_CATEGORIES, STANDARD_FONTS, isCustomFont, fontsByCategory } from '../../src/pdf/fonts.js';
import { PDF_EDITOR_FONTS } from '../../src/pdf/editor-model.js';

test('catalog groups fonts into the categories the editor shows', () => {
  assert.deepEqual(FONT_CATEGORIES.map(c => c.id), ['standard', 'handwritten', 'display', 'serif', 'sans', 'mono']);
  assert.ok(fontsByCategory('handwritten').length >= 5);
});

test('every bundled font ships its WOFF2 file and a licence file', () => {
  for (const font of FONT_CATALOG) {
    assert.ok(existsSync(new URL(`../../public/fonts/${font.file}`, import.meta.url)), `${font.family} file`);
    assert.ok(existsSync(new URL(`../../public/fonts/licenses/${font.licenseFile}`, import.meta.url)), `${font.family} licence`);
    assert.match(font.license, /^(OFL-1\.1|Apache-2\.0)$/, `${font.family} must be redistributable`);
  }
});

test('fonts without redistribution rights are not bundled', () => {
  const families = FONT_CATALOG.map(f => f.family);
  for (const banned of ['Agamtoh', 'Notes Sans', 'Painting With Chocolate', 'School Teacher']) {
    assert.ok(!families.includes(banned), banned);
  }
});

test('the editor accepts every catalog family and still rejects unknown ones', () => {
  for (const font of FONT_CATALOG) assert.ok(PDF_EDITOR_FONTS.includes(font.family), font.family);
  for (const name of STANDARD_FONTS) assert.equal(isCustomFont(name), false);
  assert.equal(isCustomFont('Patrick Hand'), true);
  assert.equal(PDF_EDITOR_FONTS.includes('Comic Sans'), false);
});

test('third-party font notice lists every bundled family', () => {
  const notice = readFileSync(new URL('../../THIRD-PARTY-FONTS.md', import.meta.url), 'utf8');
  for (const font of FONT_CATALOG) assert.ok(notice.includes(font.family), font.family);
});
