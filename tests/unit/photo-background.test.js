import test from 'node:test';
import assert from 'node:assert/strict';
import { removeEdgeBackground } from '../../src/photo/processing/background.js';

function image(width, height, color) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let p = 0; p < width * height; p++) {
    data.set([...color, 255], p * 4);
  }
  return { width, height, data };
}

test('transparent PNG: removes white background connected to the image edge but preserves dark ink', () => {
  const source = image(7, 7, [255, 255, 255]);
  for (let y = 2; y <= 4; y++) for (let x = 1; x <= 5; x++) source.data.set([22, 28, 36, 255], (y * 7 + x) * 4);
  const output = removeEdgeBackground(source, { tolerance: 36, feather: 12 });
  assert.equal(output.data[3], 0, 'corner paper pixel is transparent');
  assert.equal(output.data[(3 * 7 + 3) * 4 + 3], 255, 'ink is opaque');
  assert.equal(output.width, source.width);
  assert.equal(output.height, source.height);
});

test('transparent PNG: removes a dark edge background and preserves a bright object', () => {
  const source = image(5, 5, [8, 9, 12]);
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) source.data.set([245, 238, 220, 255], (y * 5 + x) * 4);
  const output = removeEdgeBackground(source, { tolerance: 38, feather: 10 });
  assert.equal(output.data[3], 0);
  assert.equal(output.data[(2 * 5 + 2) * 4 + 3], 255);
});

test('transparent PNG: keeps an enclosed background-coloured hole inside the foreground', () => {
  const source = image(7, 7, [255, 255, 255]);
  for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) source.data.set([30, 80, 140, 255], (y * 7 + x) * 4);
  source.data.set([255, 255, 255, 255], (3 * 7 + 3) * 4);
  const output = removeEdgeBackground(source, { tolerance: 30, feather: 10 });
  assert.equal(output.data[3], 0, 'outside background is removed');
  assert.equal(output.data[(3 * 7 + 3) * 4 + 3], 255, 'enclosed hole is not connected to the edge');
});

test('transparent PNG: rejects inconsistent dimensions and invalid options', () => {
  assert.throws(() => removeEdgeBackground({ width: 2, height: 2, data: new Uint8ClampedArray(4) }), /pixel buffer/i);
  const source = image(2, 2, [255, 255, 255]);
  assert.throws(() => removeEdgeBackground(source, { tolerance: -1 }), /tolerance/i);
});
