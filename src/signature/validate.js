import { MAX_INPUT_BYTES } from './processing/constants.js';
// Only formats every supported browser can decode; HEIC/HEIF and AVIF decoding is not reliable.
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export function validateImageFile(file) {
  if (!file || typeof file.size !== 'number') return { valid: false, code: 'SS-IMG-202', message: 'Choose an image file to continue.' };
  if (!ACCEPTED_TYPES.has(file.type)) return { valid: false, code: 'SS-IMG-202', message: 'Choose a JPG, PNG or WEBP image.' };
  if (file.size <= 0 || file.size > MAX_INPUT_BYTES) return { valid: false, code: 'SS-IMG-203', message: 'This image is too large. Choose an image smaller than 24 MB.' };
  return { valid: true };
}
