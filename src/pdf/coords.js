// Coordinate model for the PDF editor.
//
// The editor stores every object in "visual page space": the page as the user sees it
// (after the PDF's /Rotate is applied), measured in PDF points, origin at the visual
// bottom-left corner, y pointing up. On an unrotated page whose MediaBox starts at 0,0
// this is exactly PDF user space. Object rotation is clockwise on screen.
//
// The preview (canvas) and the export (pdf-lib) both go through this module, so what
// the user sees is what ends up in the PDF.

export const TEXT_LINE_HEIGHT = 1.2;
/** Mark shapes as fractions of the object box, measured from the visual top-left (y down). */
export const MARK_SEGMENTS = {
  tick: [[[0.12, 0.52], [0.4, 0.82]], [[0.4, 0.82], [0.9, 0.12]]],
  cross: [[[0, 0], [1, 1]], [[1, 0], [0, 1]]]
};

export function normaliseRotation(degrees) {
  const value = Math.round(Number(degrees) || 0) % 360;
  return value < 0 ? value + 360 : value;
}

/** page: { width, height, rotation, originX, originY } using the unrotated page box. */
export function visualPageSize(page) {
  return normaliseRotation(page.rotation) % 180
    ? { width: page.height, height: page.width }
    : { width: page.width, height: page.height };
}

export function visualToPdfPoint(x, y, page) {
  const ox = page.originX ?? 0, oy = page.originY ?? 0;
  switch (normaliseRotation(page.rotation)) {
    case 90: return { x: ox + page.width - y, y: oy + x };
    case 180: return { x: ox + page.width - x, y: oy + page.height - y };
    case 270: return { x: ox + y, y: oy + page.height - x };
    default: return { x: ox + x, y: oy + y };
  }
}

/** pdf-lib rotation (counter-clockwise degrees) that shows an object upright, turned
 *  clockwise by itemRotation, on a page displayed with pageRotation. */
export function exportRotation(itemRotation, pageRotation) {
  return normaliseRotation((Number(pageRotation) || 0) - (Number(itemRotation) || 0));
}

export function objectPivot(item) {
  return item.anchor
    ? { x: item.anchor.x, y: item.anchor.y }
    : { x: item.x + item.width / 2, y: item.y + item.height / 2 };
}

/** Rotates a visual point clockwise on screen (negative angle in y-up space). */
export function rotateVisualPoint(point, pivot, clockwiseDegrees) {
  const angle = -(Number(clockwiseDegrees) || 0) * Math.PI / 180;
  const dx = point.x - pivot.x, dy = point.y - pivot.y;
  return { x: pivot.x + dx * Math.cos(angle) - dy * Math.sin(angle), y: pivot.y + dx * Math.sin(angle) + dy * Math.cos(angle) };
}

/** Distance from the top of a text box to its first baseline, as drawn by the preview. */
export function firstBaselineOffset(item) {
  return Math.min(item.height, item.fontSize);
}

export function textLines(text) {
  return String(text ?? '').split(/\r?\n/);
}

/** Converts an editor object into a placement in PDF user space for pdf-export.js. */
export function editorObjectToPlacement(item, page) {
  const pivot = objectPivot(item);
  const toPdf = point => {
    const turned = rotateVisualPoint(point, pivot, item.rotation);
    return visualToPdfPoint(turned.x, turned.y, page);
  };
  const top = item.y + item.height;
  const placement = {
    type: item.type === 'signature' ? 'photo' : item.type,
    pageIndex: item.pageIndex,
    rotation: exportRotation(item.rotation, page.rotation),
    width: item.width,
    height: item.height,
    origin: toPdf({ x: item.x, y: item.y }),
    topLeft: toPdf({ x: item.x, y: top }),
    color: item.color,
    strokeWidth: item.strokeWidth
  };
  if (item.type === 'text') {
    placement.text = String(item.text ?? '');
    placement.fontSize = item.fontSize;
    placement.lineHeight = item.fontSize * TEXT_LINE_HEIGHT;
    placement.textOrigin = toPdf({ x: item.x, y: top - firstBaselineOffset(item) });
  }
  if (MARK_SEGMENTS[item.type]) {
    placement.segments = MARK_SEGMENTS[item.type].map(segment => segment.map(([fx, fy]) => toPdf({ x: item.x + fx * item.width, y: top - fy * item.height })));
  }
  return placement;
}

// Characters the standard PDF fonts can encode (Windows-1252 / WinAnsi).
const WIN_ANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');
export function isWinAnsiText(text) {
  for (const character of String(text ?? '')) {
    const code = character.codePointAt(0);
    if (code === 10 || code === 13 || code === 9) continue;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.has(character)) continue;
    return false;
  }
  return true;
}
