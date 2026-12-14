import test from 'node:test';
import assert from 'node:assert/strict';
import { ImageHistory } from '../../src/photo/processing/history.js';

function snapshot(value, byteLength = 4) {
  return { imageData: { width: 1, height: 1, data: new Uint8ClampedArray(byteLength).fill(value) }, transforms: [] };
}
const firstByte = state => state.imageData.data[0];

test('history supports undo and redo without mutating stored snapshots', () => {
  const history = new ImageHistory(64);
  history.reset(snapshot(1));
  history.push(snapshot(2));
  history.push(snapshot(3));
  assert.equal(firstByte(history.undo()), 2);
  assert.equal(firstByte(history.undo()), 1);
  assert.equal(history.canUndo, false);
  assert.equal(firstByte(history.redo()), 2);
  assert.equal(firstByte(history.redo()), 3);
  assert.equal(history.canRedo, false);
});

test('a new edit after undo discards the redo branch', () => {
  const history = new ImageHistory(64);
  history.reset(snapshot(1));
  history.push(snapshot(2));
  history.undo();
  history.push(snapshot(4));
  assert.equal(history.canRedo, false);
  assert.equal(firstByte(history.undo()), 1);
  assert.equal(firstByte(history.redo()), 4);
});

test('history evicts oldest snapshots when its byte budget is reached', () => {
  const history = new ImageHistory(8);
  history.reset(snapshot(1, 4));
  history.push(snapshot(2, 4));
  history.push(snapshot(3, 4));
  assert.equal(history.bytes, 8);
  assert.equal(history.snapshotCount, 2);
  assert.equal(firstByte(history.undo()), 2);
  assert.equal(history.canUndo, false);
});

test('history rejects invalid snapshots and budgets smaller than one snapshot', () => {
  assert.throws(() => new ImageHistory(0), /budget/i);
  const history = new ImageHistory(8);
  assert.throws(() => history.push({ imageData: { width: 2, height: 2, data: new Uint8ClampedArray(3) }, transforms: [] }), /image/i);
});
