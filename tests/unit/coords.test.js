// Visual-page to PDF mapping used by the PDF editor (src/pdf/coords.js).
//
// The editor stores objects in "visual page space": the page as the user sees it, in PDF
// points, origin at the visual bottom-left, y up. On unrotated pages this equals PDF space.
// Expected values were taken from pdf.js page.getViewport({ scale: 1 }).convertToPdfPoint()
// on real PDFs with /Rotate 0, 90, 180, 270 and an offset MediaBox.
import test from 'node:test';
import assert from 'node:assert/strict';

const loadCoords = () => import('../../src/pdf/coords.js');
const page = rotation => ({ width: 600, height: 800, rotation, originX: 0, originY: 0 });
const close = (actual, expected, label) => {
  for (const key of Object.keys(expected)) {
    assert.ok(Math.abs(actual[key] - expected[key]) < 1e-6, `${label}: ${key} expected ${expected[key]}, got ${actual[key]}`);
  }
};

const pointCases = [
  { rotation: 0, expected: { x: 100, y: 200 }, baseline: { x: 100, y: 210 } },
  { rotation: 90, expected: { x: 400, y: 100 }, baseline: { x: 390, y: 100 } },
  { rotation: 180, expected: { x: 500, y: 600 }, baseline: { x: 500, y: 590 } },
  { rotation: 270, expected: { x: 200, y: 700 }, baseline: { x: 210, y: 700 } }
];

for (const { rotation, expected } of pointCases) {
  test(`coords: page rotation ${rotation} maps a visual point to PDF space`, async () => {
    const { visualToPdfPoint } = await loadCoords();
    close(visualToPdfPoint(100, 200, page(rotation)), expected, `rotation ${rotation}`);
  });
}

test('coords: an offset MediaBox origin is added to the mapped point', async () => {
  const { visualToPdfPoint } = await loadCoords();
  close(visualToPdfPoint(100, 200, { ...page(90), originX: 20, originY: 40 }), { x: 420, y: 140 }, 'offset');
});

test('coords: visual page size swaps width and height on 90 and 270 degree pages', async () => {
  const { visualPageSize } = await loadCoords();
  assert.deepEqual(visualPageSize(page(0)), { width: 600, height: 800 });
  assert.deepEqual(visualPageSize(page(90)), { width: 800, height: 600 });
  assert.deepEqual(visualPageSize(page(270)), { width: 800, height: 600 });
});

test('coords: export rotation combines page rotation with the on-screen (clockwise) object rotation', async () => {
  const { exportRotation } = await loadCoords();
  // pdf-lib rotates counter-clockwise; the editor preview rotates clockwise on screen.
  assert.equal(exportRotation(0, 0), 0);
  assert.equal(exportRotation(18, 0), 342);
  assert.equal(exportRotation(0, 90), 90);
  assert.equal(exportRotation(18, 90), 72);
  assert.equal(exportRotation(0, 270), 270);
});

for (const { rotation, baseline } of pointCases) {
  test(`coords: text baseline matches the preview on a ${rotation} degree page`, async () => {
    const { editorObjectToPlacement } = await loadCoords();
    // The preview draws the first line's baseline one font size below the top of the box:
    // top = y + height = 222, baseline = 222 - 12 = 210 (visual space).
    const item = { id: 't', type: 'text', pageIndex: 0, x: 100, y: 200, width: 80, height: 22, fontSize: 12, rotation: 0, text: 'Abc', color: '#172b4d', strokeWidth: 1.8, anchor: null };
    const placement = editorObjectToPlacement(item, page(rotation));
    close(placement.textOrigin, baseline, `rotation ${rotation} baseline`);
    assert.equal(placement.rotation, rotation, 'text stays upright for the viewer');
    assert.equal(placement.fontSize, 12);
  });
}
