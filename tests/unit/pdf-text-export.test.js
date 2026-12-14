// Text that the standard PDF font (WinAnsi) cannot encode, such as ₹ or Devanagari,
// must be routed to an image instead of crashing the export.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { exportPdf } from '../../src/pdf/pdf-export.js';

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
const chunk = (type, data) => {
  const name = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, sum]);
};
// A 1 x 1 transparent PNG, standing in for the browser's canvas text rasterizer.
function tinyPng() {
  const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 6;
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.from([0, 0, 0, 0, 0]))), chunk('IEND', Buffer.alloc(0))]));
}

async function blankPdf() {
  const document = await PDFDocument.create();
  document.addPage([595, 842]);
  return document.save();
}
const textItem = text => ({ type: 'text', pageIndex: 0, text, fontSize: 12, bounds: { x: 40, y: 700, width: 220, height: 20 } });

test('pdf text: ₹ and Hindi text export without throwing when a rasterizer is available', async () => {
  const bytes = await blankPdf();
  const rasterized = [];
  const rasterizeText = async text => { rasterized.push(text); return { bytes: tinyPng(), width: 1, height: 1 }; };
  for (const text of ['Fee ₹500', 'नाम: अब्दुल']) {
    const output = await exportPdf(bytes, { overlayPlacements: [textItem(text)], rasterizeText });
    assert.ok(output.length > 0, `${text} produced a PDF`);
  }
  assert.deepEqual(rasterized, ['Fee ₹500', 'नाम: अब्दुल'], 'non-WinAnsi text is sent to the rasterizer');
});

test('pdf text: plain Latin text stays as real (selectable) PDF text', async () => {
  const bytes = await blankPdf();
  let calls = 0;
  const rasterizeText = async () => { calls += 1; return { bytes: tinyPng(), width: 1, height: 1 }; };
  await exportPdf(bytes, { overlayPlacements: [textItem('Name: Abdul, 28/11/2026')], rasterizeText });
  assert.equal(calls, 0);
});

test('pdf text: without a rasterizer, unsupported characters give a readable error', async () => {
  const bytes = await blankPdf();
  await assert.rejects(
    exportPdf(bytes, { overlayPlacements: [textItem('Fee ₹500')] }),
    error => {
      assert.doesNotMatch(error.message, /WinAnsi/, 'raw pdf-lib encoding error must not reach the user');
      assert.match(error.message, /character|text/i);
      return true;
    }
  );
});
