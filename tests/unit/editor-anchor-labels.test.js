// Anchor names describe what the user sees: "top-left" is the visual top-left corner.
// Editor objects use y-up page space, so the top edge is y + height.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditorObject, setEditorAnchor } from '../../src/pdf/editor-model.js';

const box = () => createEditorObject({ id: 'p', type: 'photo', pageIndex: 0, x: 100, y: 200, width: 140, height: 90 });

test('anchor labels: top-left is the visual top-left corner (y + height)', () => {
  const anchored = setEditorAnchor(box(), 'top-left');
  assert.deepEqual([anchored.anchor.x, anchored.anchor.y], [100, 290]);
});

test('anchor labels: bottom-right is the visual bottom-right corner (y)', () => {
  const anchored = setEditorAnchor(box(), 'bottom-right');
  assert.deepEqual([anchored.anchor.x, anchored.anchor.y], [240, 200]);
});

test('anchor labels: centre stays the centre', () => {
  const anchored = setEditorAnchor(box(), 'center');
  assert.deepEqual([anchored.anchor.x, anchored.anchor.y], [170, 245]);
});
