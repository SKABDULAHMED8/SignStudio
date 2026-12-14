import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEditorObject, moveEditorObject, resizeEditorObject, setEditorAnchor,
  clearEditorAnchor, setEditorPositionLock, nudgeEditorObject, getAnchorPositions
} from '../../src/pdf/editor-model.js';
import { createEditorHistory } from '../../src/pdf/editor-history.js';
import { convertLength, viewportPointToPdf, pdfRectToViewportBounds, viewportRectToPdfBounds, clampPdfRect } from '../../src/pdf/editor-geometry.js';
const photo = () => createEditorObject({ id: 'photo-1', type: 'photo', pageIndex: 0, x: 100, y: 200, width: 140, height: 90 });

test('editor objects validate type, page and positive dimensions', () => {
  assert.throws(() => createEditorObject({ id: 'x', type: 'unknown', pageIndex: 0, x: 0, y: 0, width: 10, height: 10 }), /Unsupported/);
  assert.throws(() => createEditorObject({ id: 'x', type: 'text', pageIndex: -1, x: 0, y: 0, width: 10, height: 10 }), /Page index/);
  assert.throws(() => createEditorObject({ id: 'x', type: 'text', pageIndex: 0, x: 0, y: 0, width: 0, height: 10 }), /greater than zero/);
});
test('moving an anchored object moves its reference point by the same delta', () => {
  const anchored = setEditorAnchor(photo(), 'center'), moved = moveEditorObject(anchored, 12, -8);
  assert.deepEqual([moved.x, moved.y], [112, 192]);
  assert.deepEqual([moved.anchor.x, moved.anchor.y], [182, 237]);
});
test('resizing preserves the anchored page coordinate and aspect ratio', () => {
  const anchored = setEditorAnchor(photo(), 'bottom-right'), resized = resizeEditorObject(anchored, { width: 70, height: 40 });
  assert.deepEqual([resized.width, resized.height], [70, 45]);
  // bottom-right is the visual bottom-right corner (x + width, y) in y-up editor space.
  assert.deepEqual([resized.anchor.x, resized.anchor.y], [240, 200]);
  assert.deepEqual([resized.x, resized.y], [170, 200]);
});
test('position lock prevents drag and nudge without losing the anchor', () => {
  const locked = setEditorPositionLock(setEditorAnchor(photo()), true);
  const moved = moveEditorObject(locked, 20, 20), nudged = nudgeEditorObject(locked, 1, 0);
  assert.deepEqual([moved.x, moved.y], [locked.x, locked.y]);
  assert.deepEqual([nudged.x, nudged.y], [locked.x, locked.y]);
  assert.deepEqual(moved.anchor, locked.anchor);
});
test('anchor can be removed and all nine reference positions are available', () => {
  const anchored = setEditorAnchor(photo(), 'top-left');
  assert.equal(anchored.anchor.position, 'top-left');
  assert.equal(clearEditorAnchor(anchored).anchor, null);
  assert.equal(getAnchorPositions().length, 9);
  assert.throws(() => setEditorAnchor(photo(), 'middle'), /supported anchor/);
});
test('history supports undo, redo and discards the redo branch after a new edit', () => {
  const history = createEditorHistory([{ x: 0 }], 4);
  history.push([{ x: 10 }]); history.push([{ x: 20 }]);
  assert.deepEqual(history.undo(), [{ x: 10 }]);
  assert.deepEqual(history.redo(), [{ x: 20 }]);
  history.undo(); history.push([{ x: 30 }]);
  assert.equal(history.canRedo, false);
  assert.deepEqual(history.getState(), [{ x: 30 }]);
});
test('history enforces its transaction limit and returns isolated snapshots', () => {
  const history = createEditorHistory([], 2);
  history.push([{ value: 1 }]); history.push([{ value: 2 }]); history.push([{ value: 3 }]);
  const snapshot = history.undo(); snapshot[0].value = 999;
  assert.deepEqual(history.getState(), [{ value: 2 }]);
  assert.equal(history.length, 2);
});
test('length conversion uses PDF points as the canonical unit', () => {
  assert.equal(convertLength(25.4, 'mm', 'pt'), 72);
  assert.equal(convertLength(1, 'in', 'mm'), 25.4);
  assert.equal(convertLength(96, 'px', 'pt'), 72);
  assert.throws(() => convertLength(1, 'em', 'pt'), /Use pt/);
});
test('viewport coordinate mapping handles a PDF.js viewport transform', () => {
  const viewport = {
    convertToPdfPoint: (x, y) => [x / 2, 500 - y / 2],
    convertToViewportPoint: (x, y) => [x * 2, (500 - y) * 2]
  };
  assert.deepEqual(viewportPointToPdf(viewport, 40, 80), { x: 20, y: 460 });
  assert.deepEqual(pdfRectToViewportBounds(viewport, { x: 20, y: 400, width: 30, height: 40 }), { x: 40, y: 120, width: 60, height: 80 });
  assert.deepEqual(viewportRectToPdfBounds(viewport, { x: 40, y: 120, width: 60, height: 80 }), { x: 20, y: 400, width: 30, height: 40 });
});
test('PDF rectangles are clamped without changing their requested dimensions unnecessarily', () => {
  assert.deepEqual(clampPdfRect({ x: -10, y: 790, width: 100, height: 30 }, 612, 792), { x: 0, y: 762, width: 100, height: 30 });
});

test('text boxes default to independent dimensions while images preserve aspect ratio', () => {
  const text = createEditorObject({ id: 'text-1', type: 'text', pageIndex: 0, x: 0, y: 0, width: 100, height: 20 });
  const image = createEditorObject({ id: 'image-1', type: 'photo', pageIndex: 0, x: 0, y: 0, width: 100, height: 50, assetId: 'asset-1' });
  assert.equal(text.lockAspect, false);
  assert.equal(image.lockAspect, true);
  assert.equal(image.assetId, 'asset-1');
});
