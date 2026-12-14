import { applyFormValues } from './forms.js';
import { MARK_SEGMENTS, TEXT_LINE_HEIGHT, isWinAnsiText, textLines } from './coords.js';
import { isCustomFont } from './fonts.js';

export async function exportPdf(pdfBytes, { placements = [], textPlacements = [], overlayPlacements = [], fields = [], values = {}, flatten = false, rasterizeText = null } = {}) {
  const { PDFDocument, StandardFonts, rgb, degrees, LineCapStyle } = await import('pdf-lib');
  const document = await PDFDocument.load(pdfBytes);
  const form = document.getForm();
  applyFormValues(form, fields, values);
  if (fields.some(field => field.supported) && typeof form.updateFieldAppearances === 'function') form.updateFieldAppearances();
  for (const placement of placements) {
    assertPage(document, placement.pageIndex);
    const page = document.getPage(placement.pageIndex);
    const image = await document.embedPng(placement.pngBytes);
    page.drawImage(image, { x: placement.x, y: placement.y, width: placement.width, height: placement.height, rotate: placement.rotate });
  }
  const needsText = textPlacements.length || overlayPlacements.some(item => ['text','date','character-grid'].includes(item.type));
  const fontCache = new Map();
  const getFont = async ({ fontFamily: family, bold, italic } = {}) => {
    const base = ({ 'Helvetica': 'Helvetica', 'Times Roman': 'TimesRoman', 'Courier': 'Courier' })[family ?? 'Helvetica'];
    if (!base) throw new TypeError('Choose a supported PDF font.');
    const slant = base === 'TimesRoman' ? 'Italic' : 'Oblique';
    const key = base + (bold ? 'Bold' : '') + (italic ? slant : '') || base;
    if (!fontCache.has(key)) fontCache.set(key, await document.embedFont(StandardFonts[key]));
    return fontCache.get(key);
  };
  const textFont = needsText && overlayPlacements.some(item => item.type === 'character-grid') ? await getFont('Helvetica') : null;
  for (const placement of textPlacements) {
    assertPage(document, placement.pageIndex);
    const page = document.getPage(placement.pageIndex);
    if (placement.rasterizedPngBytes) {
      const image=await document.embedPng(placement.rasterizedPngBytes);
      page.drawImage(image,{x:placement.x,y:placement.y,width:placement.width??image.width/2,height:placement.height??image.height/2});
    } else page.drawText(String(placement.text ?? ''), { x: placement.x, y: placement.y, size: placement.fontSize, font: await getFont(placement), color: rgb(0.07, 0.09, 0.13), maxWidth: Math.max(1, page.getWidth() - placement.x - 12), lineHeight: placement.fontSize * 1.25 });
  }
  for (const raw of overlayPlacements) {
    assertPage(document, raw.pageIndex);
    const page = document.getPage(raw.pageIndex);
    if (raw.type === 'character-grid') { await drawCharacterGrid(document, page, raw, textFont, rgb); continue; }
    const item = resolvePlacement(raw);
    const color = parseColor(item.color, rgb);
    const rotate = degrees(item.rotation);
    if (item.type === 'tick' || item.type === 'cross') {
      for (const [start, end] of item.segments) page.drawLine({ start, end, thickness: item.strokeWidth ?? 1.8, color, lineCap: LineCapStyle.Round });
    } else if (item.type === 'text' || item.type === 'date') {
      const text = String(item.text ?? '');
      const angle = item.rotation * Math.PI / 180;
      if (item.rasterizedPngBytes || !isWinAnsiText(text) || isCustomFont(item.fontFamily)) {
        let raster = item.rasterizedPngBytes ? { bytes: item.rasterizedPngBytes, width: item.width, height: item.height } : null;
        if (!raster) {
          if (typeof rasterizeText !== 'function') {
            throw new Error('This text contains characters (such as ₹ or Hindi letters) that the standard PDF font cannot store as text. Open the document in the SignStudio PDF editor to export it as an image of the text.');
          }
          raster = await rasterizeText(text, item);
        }
        const image = await document.embedPng(raster.bytes);
        const { x, y } = item.topLeft;
        page.drawImage(image, { x: x + raster.height * Math.sin(angle), y: y - raster.height * Math.cos(angle), width: raster.width, height: raster.height, rotate });
      } else {
        const itemFont = await getFont(item);
        for (const [index, line] of textLines(text).entries()) {
          const offset = index * item.lineHeight;
          page.drawText(line, { x: item.textOrigin.x + offset * Math.sin(angle), y: item.textOrigin.y - offset * Math.cos(angle), size: item.fontSize, font: itemFont, color, rotate });
        }
      }
    } else if (item.type === 'photo') {
      const bytes = item.bytes instanceof Uint8Array ? item.bytes : new Uint8Array(item.bytes ?? []);
      const image = item.mimeType === 'image/jpeg' ? await document.embedJpg(bytes) : await document.embedPng(bytes);
      page.drawImage(image, { x: item.origin.x, y: item.origin.y, width: item.width, height: item.height, rotate });
    } else {
      throw new TypeError(`Unsupported overlay placement type: ${item.type}`);
    }
  }
  if (flatten) form.flatten();
  return document.save({ useObjectStreams: true });
}

function parseColor(value, rgb) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value ?? '#172b4d'));
  if (!match) return rgb(0.07, 0.09, 0.13);
  const hex = match[1];
  return rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
}

// Accepts placements from coords.editorObjectToPlacement() (with origin) or simple
// unrotated placements with PDF-space bounds.
function resolvePlacement(item) {
  if (item.origin) return { ...item, rotation: item.rotation ?? 0 };
  const b = item.bounds;
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) throw new TypeError('An overlay placement has invalid bounds.');
  const fontSize = item.fontSize ?? 11;
  const top = b.y + b.height;
  return {
    ...item, rotation: 0, width: b.width, height: b.height,
    origin: { x: b.x, y: b.y }, topLeft: { x: b.x, y: top },
    fontSize, lineHeight: fontSize * TEXT_LINE_HEIGHT,
    textOrigin: { x: b.x, y: top - Math.min(b.height, fontSize) },
    segments: (MARK_SEGMENTS[item.type] ?? []).map(segment => segment.map(([fx, fy]) => ({ x: b.x + fx * b.width, y: top - fy * b.height })))
  };
}

async function drawCharacterGrid(document, page, item, textFont, rgb) {
  for (const cell of item.cells ?? []) {
    if (!cell.character) continue;
    const cb = cell.bounds;
    const size = Math.min(item.fontSize ?? cb.height * 0.72, cb.height * 0.82);
    const text = String(cell.character);
    if (cell.rasterizedPngBytes) {
      const image = await document.embedPng(cell.rasterizedPngBytes);
      page.drawImage(image, { x: cb.x, y: cb.y, width: cb.width, height: cb.height });
    } else {
      const width = textFont.widthOfTextAtSize(text, size);
      page.drawText(text, { x: cb.x + Math.max(0, (cb.width - width) / 2), y: cb.y + Math.max(0, (cb.height - size) / 2), size, font: textFont, color: rgb(0.07, 0.09, 0.13), maxWidth: cb.width });
    }
  }
}

function assertPage(document, pageIndex) {
  if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= document.getPageCount()) throw new RangeError('A placement refers to a page that does not exist.');
}
