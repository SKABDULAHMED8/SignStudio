import { applyFormValues } from './forms.js';

export async function exportPdf(pdfBytes, { placements = [], textPlacements = [], overlayPlacements = [], fields = [], values = {}, flatten = false } = {}) {
  const { PDFDocument, StandardFonts, rgb, degrees } = await import('pdf-lib');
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
  const textFont = needsText ? await document.embedFont(StandardFonts.Helvetica) : null;
  for (const placement of textPlacements) {
    assertPage(document, placement.pageIndex);
    const page = document.getPage(placement.pageIndex);
    if (placement.rasterizedPngBytes) {
      const image=await document.embedPng(placement.rasterizedPngBytes);
      page.drawImage(image,{x:placement.x,y:placement.y,width:placement.width??image.width/2,height:placement.height??image.height/2});
    } else page.drawText(String(placement.text ?? ''), { x: placement.x, y: placement.y, size: placement.fontSize, font: textFont, color: rgb(0.07, 0.09, 0.13), maxWidth: Math.max(1, page.getWidth() - placement.x - 12), lineHeight: placement.fontSize * 1.25 });
  }
  for (const item of overlayPlacements) {
    assertPage(document, item.pageIndex);
    const page = document.getPage(item.pageIndex);
    const b = item.bounds;
    if (!b || ![b.x,b.y,b.width,b.height].every(Number.isFinite)) throw new TypeError('An overlay placement has invalid bounds.');
    if (item.type === 'tick') {
      const pivot = { x: item.anchor?.x ?? b.x + b.width / 2, y: item.anchor?.y ?? b.y + b.height / 2 };
      const a = rotatePoint({ x: b.x + b.width*0.16, y: b.y + b.height*0.52 }, pivot, item.rotation);
      const m = rotatePoint({ x: b.x + b.width*0.42, y: b.y + b.height*0.24 }, pivot, item.rotation);
      const z = rotatePoint({ x: b.x + b.width*0.88, y: b.y + b.height*0.82 }, pivot, item.rotation);
      page.drawLine({ start: a, end: m, thickness: item.strokeWidth ?? 1.8, color: parseColor(item.color, rgb) });
      page.drawLine({ start: m, end: z, thickness: item.strokeWidth ?? 1.8, color: parseColor(item.color, rgb) });
    } else if (item.type === 'cross') {
      const pivot = { x: item.anchor?.x ?? b.x + b.width / 2, y: item.anchor?.y ?? b.y + b.height / 2 };
      const a = rotatePoint({ x: b.x, y: b.y }, pivot, item.rotation);
      const z = rotatePoint({ x: b.x+b.width, y: b.y+b.height }, pivot, item.rotation);
      const c = rotatePoint({ x: b.x, y: b.y+b.height }, pivot, item.rotation);
      const d = rotatePoint({ x: b.x+b.width, y: b.y }, pivot, item.rotation);
      page.drawLine({ start: a, end: z, thickness: item.strokeWidth ?? 1.8, color: parseColor(item.color, rgb) });
      page.drawLine({ start: c, end: d, thickness: item.strokeWidth ?? 1.8, color: parseColor(item.color, rgb) });
    } else if (item.type === 'text' || item.type === 'date') {
      if(item.rasterizedPngBytes){const image=await document.embedPng(item.rasterizedPngBytes);page.drawImage(image,{x:b.x,y:b.y,width:b.width,height:b.height});}
      else {
        const origin = rotationOrigin({ ...b, height: item.fontSize ?? 11 }, item.anchor, item.rotation);
        page.drawText(String(item.text ?? ''), { x: origin.x, y: origin.y, size: item.fontSize ?? 11, font: textFont, color: parseColor(item.color, rgb), maxWidth: b.width, lineHeight: (item.fontSize ?? 11)*1.2, rotate: degrees(item.rotation ?? 0) });
      }
    } else if (item.type === 'character-grid') {
      const cells = item.cells ?? [];
      for (const cell of cells) {
        if (!cell.character) continue;
        const cb = cell.bounds;
        const size = Math.min(item.fontSize ?? cb.height*0.72, cb.height*0.82);
        const text = String(cell.character);
        if(cell.rasterizedPngBytes){const image=await document.embedPng(cell.rasterizedPngBytes);page.drawImage(image,{x:cb.x,y:cb.y,width:cb.width,height:cb.height});}
        else {const width = textFont.widthOfTextAtSize(text, size);page.drawText(text, { x: cb.x + Math.max(0,(cb.width-width)/2), y: cb.y + Math.max(0,(cb.height-size)/2), size, font: textFont, color: rgb(0.07,0.09,0.13), maxWidth: cb.width });}
      }
    } else if (item.type === 'photo') {
      const bytes = item.bytes instanceof Uint8Array ? item.bytes : new Uint8Array(item.bytes ?? []);
      const image = item.mimeType === 'image/jpeg' ? await document.embedJpg(bytes) : await document.embedPng(bytes);
      const origin = rotationOrigin(b, item.anchor, item.rotation);
      page.drawImage(image, { x: origin.x, y: origin.y, width: b.width, height: b.height, rotate: degrees(item.rotation ?? 0) });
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

function rotationOrigin(bounds, anchor, rotation) {
  const angle = (Number(rotation) || 0) * Math.PI / 180;
  const fx = anchor?.fx ?? 0.5;
  const fy = anchor?.fy ?? 0.5;
  const ax = anchor?.x ?? bounds.x + bounds.width * fx;
  const ay = anchor?.y ?? bounds.y + bounds.height * fy;
  const localX = bounds.width * fx;
  const localY = bounds.height * fy;
  return {
    x: ax - (Math.cos(angle) * localX - Math.sin(angle) * localY),
    y: ay - (Math.sin(angle) * localX + Math.cos(angle) * localY)
  };
}

function rotatePoint(point, pivot, rotation) {
  const angle = (Number(rotation) || 0) * Math.PI / 180;
  const dx = point.x - pivot.x, dy = point.y - pivot.y;
  return {
    x: pivot.x + dx * Math.cos(angle) - dy * Math.sin(angle),
    y: pivot.y + dx * Math.sin(angle) + dy * Math.cos(angle)
  };
}

function assertPage(document, pageIndex) {
  if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= document.getPageCount()) throw new RangeError('A placement refers to a page that does not exist.');
}
