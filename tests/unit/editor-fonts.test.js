import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditorObject, updateEditorObject, PDF_EDITOR_FONTS } from '../../src/pdf/editor-model.js';

const base = { id: 'font-test', type: 'text', pageIndex: 0, x: 10, y: 20, width: 100, height: 20 };

test('PDF text objects default to a supported embedded font', () => {
  assert.equal(createEditorObject(base).fontFamily, 'Helvetica');
});

test('PDF text objects retain a supported font family', () => {
  for (const fontFamily of PDF_EDITOR_FONTS) {
    assert.equal(createEditorObject({ ...base, fontFamily }).fontFamily, fontFamily);
  }
});

test('PDF text objects reject fonts that cannot be embedded by the editor', () => {
  assert.throws(() => createEditorObject({ ...base, fontFamily: 'Comic Sans' }), /font/i);
});

test('PDF text objects reject unsupported fonts during later edits too', () => {
  assert.throws(() => updateEditorObject(createEditorObject(base), { fontFamily: 'Comic Sans' }), /font/i);
});
