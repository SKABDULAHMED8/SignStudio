import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditorObject, updateEditorObject } from '../../src/pdf/editor-model.js';

const base = { id: 't1', type: 'text', pageIndex: 0, x: 10, y: 10, width: 100, height: 20, text: 'Hi' };

test('text objects default to regular weight and upright style', () => {
  const item = createEditorObject(base);
  assert.equal(item.bold, false);
  assert.equal(item.italic, false);
});

test('bold and italic are kept and can be switched independently', () => {
  const item = createEditorObject({ ...base, bold: true });
  assert.equal(item.bold, true);
  const next = updateEditorObject(item, { italic: true });
  assert.equal(next.bold, true);
  assert.equal(next.italic, true);
  assert.equal(updateEditorObject(next, { bold: false }).bold, false);
});
