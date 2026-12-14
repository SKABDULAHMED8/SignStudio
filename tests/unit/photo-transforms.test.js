import test from 'node:test';
import assert from 'node:assert/strict';
import { transformImageData, applyTransformPipeline } from '../../src/photo/processing/transforms.js';

function image(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel++) {
    data.set([pixel + 1, 0, 0, 255], pixel * 4);
  }
  return { width, height, data };
}
function redValues(result) {
  return Array.from({ length: result.width * result.height }, (_, pixel) => result.data[pixel * 4]);
}

test('rotate clockwise swaps dimensions and maps every pixel once', () => {
  const result = transformImageData(image(2, 3), { type: 'rotate', degrees: 90 });
  assert.deepEqual([result.width, result.height], [3, 2]);
  assert.deepEqual(redValues(result), [5, 3, 1, 6, 4, 2]);
});

test('horizontal and vertical flips preserve dimensions and reverse the requested axis', () => {
  const source = image(2, 3);
  assert.deepEqual(redValues(transformImageData(source, { type: 'flip', axis: 'horizontal' })), [2, 1, 4, 3, 6, 5]);
  assert.deepEqual(redValues(transformImageData(source, { type: 'flip', axis: 'vertical' })), [5, 6, 3, 4, 1, 2]);
});

test('crop uses current image pixel coordinates and retains RGBA data', () => {
  const result = transformImageData(image(3, 2), { type: 'crop', x: 1, y: 0, width: 2, height: 2 });
  assert.deepEqual([result.width, result.height], [2, 2]);
  assert.deepEqual(redValues(result), [2, 3, 5, 6]);
  assert.deepEqual(Array.from(result.data.slice(0, 4)), [2, 0, 0, 255]);
});

test('transform pipeline applies crop and rotation in sequence', () => {
  const result = applyTransformPipeline(image(3, 2), [
    { type: 'crop', x: 1, y: 0, width: 2, height: 2 },
    { type: 'rotate', degrees: 90 }
  ]);
  assert.deepEqual([result.width, result.height], [2, 2]);
  assert.deepEqual(redValues(result), [5, 2, 6, 3]);
});

test('invalid transform instructions are rejected', () => {
  assert.throws(() => transformImageData(image(2, 2), { type: 'rotate', degrees: 45 }), /90|180|270/);
  assert.throws(() => transformImageData(image(2, 2), { type: 'crop', x: 1, y: 1, width: 2, height: 2 }), /crop/i);
});
