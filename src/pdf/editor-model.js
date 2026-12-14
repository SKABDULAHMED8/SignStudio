import { allFontFamilies } from './fonts.js';
const TYPES = new Set(['text', 'tick', 'cross', 'photo', 'signature']);
export const PDF_EDITOR_FONTS = Object.freeze(allFontFamilies());
const ANCHORS = {
  'top-left': [0, 0], 'top-center': [0.5, 0], 'top-right': [1, 0],
  'center-left': [0, 0.5], 'center': [0.5, 0.5], 'center-right': [1, 0.5],
  'bottom-left': [0, 1], 'bottom-center': [0.5, 1], 'bottom-right': [1, 1]
};
function finite(value, name) {
  if (!Number.isFinite(value)) throw new TypeError(`${name} must be a finite number.`);
  return value;
}
function positive(value, name) {
  finite(value, name);
  if (value <= 0) throw new RangeError(`${name} must be greater than zero.`);
  return value;
}
export function createEditorObject(input) {
  if (!input || typeof input !== 'object') throw new TypeError('An editor object is required.');
  if (!TYPES.has(input.type)) throw new TypeError('Unsupported editor object type.');
  if (typeof input.id !== 'string' || !input.id.trim()) throw new TypeError('An object id is required.');
  if (!Number.isInteger(input.pageIndex) || input.pageIndex < 0) throw new RangeError('Page index must be a non-negative integer.');
  const fontFamily = input.fontFamily ?? 'Helvetica';
  if (!PDF_EDITOR_FONTS.includes(fontFamily)) throw new TypeError('Choose a supported PDF font.');
  const item = {
    id: input.id, type: input.type, pageIndex: input.pageIndex, fontFamily,
    x: finite(input.x, 'x'), y: finite(input.y, 'y'),
    width: positive(input.width, 'width'), height: positive(input.height, 'height'),
    rotation: finite(input.rotation ?? 0, 'rotation'),
    color: input.color ?? '#172b4d', bold: Boolean(input.bold), italic: Boolean(input.italic), fontSize: positive(input.fontSize ?? 12, 'fontSize'),
    text: String(input.text ?? ''), assetId: input.assetId ?? null, strokeWidth: positive(input.strokeWidth ?? 1.8, 'strokeWidth'),
    lockAspect: input.lockAspect ?? (input.type === 'photo' || input.type === 'signature'), positionLocked: Boolean(input.positionLocked), anchor: null
  };
  if (input.anchor) {
    const a = input.anchor;
    if (![a.fx, a.fy, a.x, a.y].every(Number.isFinite) || a.fx < 0 || a.fx > 1 || a.fy < 0 || a.fy > 1) {
      throw new TypeError('Anchor data is invalid.');
    }
    item.anchor = { position: a.position ?? 'custom', fx: a.fx, fy: a.fy, x: a.x, y: a.y };
  }
  return item;
}
export function moveEditorObject(item, dx, dy) {
  finite(dx, 'dx'); finite(dy, 'dy');
  if (item.positionLocked) return { ...item, anchor: item.anchor ? { ...item.anchor } : null };
  return { ...item, x: item.x + dx, y: item.y + dy,
    anchor: item.anchor ? { ...item.anchor, x: item.anchor.x + dx, y: item.anchor.y + dy } : null };
}
export function resizeEditorObject(item, dimensions) {
  const width = positive(dimensions.width, 'width');
  let height = positive(dimensions.height, 'height');
  const lockAspect = dimensions.lockAspect ?? item.lockAspect;
  if (lockAspect) height = width * (item.height / item.width);
  let x = item.x, y = item.y;
  if (item.anchor) {
    x = item.anchor.x - item.anchor.fx * width;
    y = item.anchor.y - (1 - item.anchor.fy) * height;
  }
  return { ...item, x, y, width, height, lockAspect };
}
export function setEditorAnchor(item, position = 'center') {
  const point = ANCHORS[position];
  if (!point) throw new TypeError('Choose a supported anchor position.');
  const [fx, fy] = point;
  // fy is measured from the visual top edge; editor space is y-up, so the top edge is y + height.
  return { ...item, anchor: { position, fx, fy, x: item.x + item.width * fx, y: item.y + item.height * (1 - fy) } };
}
export function clearEditorAnchor(item) { return { ...item, anchor: null }; }
export function setEditorPositionLock(item, locked) { return { ...item, positionLocked: Boolean(locked) }; }
export function nudgeEditorObject(item, dx, dy) { return moveEditorObject(item, dx, dy); }
export function updateEditorObject(item, patch) {
  return createEditorObject({ ...item, ...patch, anchor: patch.anchor === undefined ? item.anchor : patch.anchor });
}
export function getAnchorPositions() { return Object.keys(ANCHORS); }
