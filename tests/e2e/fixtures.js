// Shared in-memory fixtures for browser tests. Nothing is written to disk.
import { deflateSync } from 'node:zlib';
import { PDFDocument, degrees } from 'pdf-lib';

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const name = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

/** 64 x 64 white PNG with a blue ink stroke across the middle. */
export function createInkPng() {
  const width = 64;
  const height = 64;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const rows = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 4);
    for (let x = 0; x < width; x++) {
      const pixel = row + 1 + x * 4;
      const ink = y >= 29 && y <= 33 && x >= 12 && x <= 51;
      rows[pixel] = ink ? 20 : 255;
      rows[pixel + 1] = ink ? 55 : 255;
      rows[pixel + 2] = ink ? 120 : 255;
      rows[pixel + 3] = 255;
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(rows)),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

export async function createPdf({ rotation = 0, blank = false } = {}) {
  const document = await PDFDocument.create();
  const page = document.addPage([612, 792]);
  if (!blank) page.drawText('SignStudio PDF test fixture', { x: 48, y: 740, size: 14 });
  page.setRotation(degrees(rotation));
  return Buffer.from(await document.save());
}

/** Opens the PDF editor page with an in-memory PDF. */
export async function openEditor(page, buffer, name = 'fixture.pdf') {
  await page.goto('pdf-editor.html');
  await page.locator('#pdf-file').setInputFiles({ name, mimeType: 'application/pdf', buffer: buffer ?? await createPdf() });
  await page.locator('#workspace').waitFor({ state: 'visible' });
  await page.locator('#page-indicator').filter({ hasText: /Page 1 of/ }).waitFor();
}

/** Bounding box (CSS px) of drawn pixels on a canvas: alpha > 0, or dark pixels when darkOnly. */
export function canvasInkBox(page, selector, { darkOnly = false } = {}) {
  return page.evaluate(({ selector, darkOnly }) => {
    const canvas = document.querySelector(selector);
    const { width, height } = canvas;
    if (!width || !height) return null;
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
    const ratio = width / canvas.getBoundingClientRect().width;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const ink = darkOnly ? data[i + 3] > 0 && data[i] + data[i + 1] + data[i + 2] < 480 : data[i + 3] > 0;
        if (!ink) continue;
        if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y;
      }
    }
    if (minX === Infinity) return null;
    return { x: minX / ratio, y: minY / ratio, width: (maxX - minX + 1) / ratio, height: (maxY - minY + 1) / ratio };
  }, { selector, darkOnly });
}

export async function openCleanerWithImage(page) {
  await page.goto('./');
  await page.locator('[data-open="cleaner"]').click();
  await page.getByLabel(/choose image/i).setInputFiles({ name: 'ink.png', mimeType: 'image/png', buffer: createInkPng() });
  await page.locator('#image-work').waitFor({ state: 'visible' });
}
