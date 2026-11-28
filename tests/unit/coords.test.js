// Screen-to-PDF mapping for the PDF editor overlay (src/pdf/coords.js).
// Expected values were cross-checked against pdf.js page.getViewport().convertToPdfPoint()
// for real PDFs with /Rotate 0, 90, 180 and 270 and an offset MediaBox.
import test from 'node:test';
import assert from 'node:assert/strict';

const loadCoords = () => import('../../src/pdf/coords.js');
const SCALE = 1.5;
const page = { pageWidth: 600, pageHeight: 800 };
const geom = rotation => ({
  ...page,
  rotation,
  viewWidth: (rotation % 180 ? page.pageHeight : page.pageWidth) * SCALE,
  viewHeight: (rotation % 180 ? page.pageWidth : page.pageHeight) * SCALE
});
const close = (actual, expected, label) => {
  for (const key of Object.keys(expected)) {
    assert.ok(Math.abs(actual[key] - expected[key]) < 1e-6, `${label}: ${key} expected ${expected[key]}, got ${actual[key]}`);
  }
};

// The rectangle (x 150, y 300, 90 x 60 screen px) has its visual bottom-left corner at (150, 360).
const rect = { x: 150, y: 300, width: 90, height: 60 };
const cases = [
  { rotation: 0, point: { x: 100, y: 600 }, anchor: { x: 100, y: 560 } },
  { rotation: 90, point: { x: 200, y: 100 }, anchor: { x: 240, y: 100 } },
  { rotation: 180, point: { x: 500, y: 200 }, anchor: { x: 500, y: 240 } },
  { rotation: 270, point: { x: 400, y: 700 }, anchor: { x: 360, y: 700 } }
];

for (const { rotation, point, anchor } of cases) {
  test(`coords: rotation ${rotation} maps screen points and rectangles to PDF space`, async () => {
    const { mapScreenPoint, screenRectToPdf } = await loadCoords();
    close(mapScreenPoint(150, 300, geom(rotation)), point, 'point');
    const placed = screenRectToPdf(rect, geom(rotation));
    close(placed, { ...anchor, width: 60, height: 40, rotate: rotation }, 'rect');
  });
}

test('coords: an offset MediaBox origin is added to the mapped point', async () => {
  const { mapScreenPoint } = await loadCoords();
  close(mapScreenPoint(150, 300, { ...geom(0), originX: 20, originY: 40 }), { x: 120, y: 640 }, 'rotation 0');
  close(mapScreenPoint(150, 300, { ...geom(90), originX: 20, originY: 40 }), { x: 220, y: 140 }, 'rotation 90');
});

test('coords: exported text baseline and size match the preview', async () => {
  const { screenTextToPdf, TEXT_FONT_PX } = await loadCoords();
  assert.equal(TEXT_FONT_PX, 16, 'preview text size is 16 CSS px');
  // The preview draws text with textBaseline "alphabetic" at y + font size, so the baseline
  // sits at screen y 316 for an item whose top is at y 300.
  close(screenTextToPdf({ x: 150, y: 300, fontSizePx: 16 }, geom(0)), { x: 100, y: 800 - 316 / SCALE, size: 16 / SCALE, rotate: 0 }, 'rotation 0');
  close(screenTextToPdf({ x: 150, y: 300, fontSizePx: 16 }, geom(90)), { x: 316 / SCALE, y: 100, size: 16 / SCALE, rotate: 90 }, 'rotation 90');
});
