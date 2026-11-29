import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { validateImageFile } from '../../src/signature/validate.js';

describe('image validation', () => {
  test('accepts supported image MIME types within size limits', () => {
    assert.deepEqual(validateImageFile({ type: 'image/png', size: 100 }), { valid: true });
  });
  test('rejects unsupported formats and oversized images', () => {
    assert.equal(validateImageFile({ type: 'application/pdf', size: 100 }).valid, false);
    assert.equal(validateImageFile({ type: 'image/jpeg', size: 30 * 1024 * 1024 }).valid, false);
  });
  test('accepts only JPG, PNG and WEBP, which every supported browser can decode', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) assert.equal(validateImageFile({ type, size: 100 }).valid, true, type);
    for (const type of ['image/heic', 'image/heif', 'image/avif']) {
      const result = validateImageFile({ type, size: 100 });
      assert.equal(result.valid, false, type);
      assert.match(result.message, /JPG, PNG or WEBP/);
    }
  });
});
