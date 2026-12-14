const POINTS_PER_INCH = 72;
const CSS_PIXELS_PER_INCH = 96;
const MILLIMETRES_PER_INCH = 25.4;
const TO_POINTS = {
  pt: value => value, in: value => value * POINTS_PER_INCH,
  mm: value => value * POINTS_PER_INCH / MILLIMETRES_PER_INCH,
  px: value => value * POINTS_PER_INCH / CSS_PIXELS_PER_INCH
};
const FROM_POINTS = {
  pt: value => value, in: value => value / POINTS_PER_INCH,
  mm: value => value * MILLIMETRES_PER_INCH / POINTS_PER_INCH,
  px: value => value * CSS_PIXELS_PER_INCH / POINTS_PER_INCH
};
export function convertLength(value, from = 'pt', to = 'pt') {
  if (!Number.isFinite(value)) throw new TypeError('Length must be a finite number.');
  if (!TO_POINTS[from] || !FROM_POINTS[to]) throw new TypeError('Use pt, mm, in or px as the unit.');
  return FROM_POINTS[to](TO_POINTS[from](value));
}
export function viewportPointToPdf(viewport, x, y) {
  if (!viewport || typeof viewport.convertToPdfPoint !== 'function') throw new TypeError('A PDF.js viewport is required.');
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError('Viewport coordinates must be finite.');
  const point = viewport.convertToPdfPoint(x, y);
  return { x: point[0], y: point[1] };
}
export function pdfRectToViewportBounds(viewport, rect) {
  if (!viewport || typeof viewport.convertToViewportPoint !== 'function') throw new TypeError('A PDF.js viewport is required.');
  const { x, y, width, height } = rect;
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) throw new TypeError('PDF rectangle is invalid.');
  const points = [
    viewport.convertToViewportPoint(x, y), viewport.convertToViewportPoint(x + width, y),
    viewport.convertToViewportPoint(x, y + height), viewport.convertToViewportPoint(x + width, y + height)
  ];
  const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
  const left = Math.min(...xs), top = Math.min(...ys);
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}
export function viewportRectToPdfBounds(viewport, rect) {
  const { x, y, width, height } = rect;
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) throw new TypeError('Viewport rectangle is invalid.');
  const points = [
    viewportPointToPdf(viewport, x, y), viewportPointToPdf(viewport, x + width, y),
    viewportPointToPdf(viewport, x, y + height), viewportPointToPdf(viewport, x + width, y + height)
  ];
  const xs = points.map(point => point.x), ys = points.map(point => point.y);
  const left = Math.min(...xs), bottom = Math.min(...ys);
  return { x: left, y: bottom, width: Math.max(...xs) - left, height: Math.max(...ys) - bottom };
}
export function clampPdfRect(rect, pageWidth, pageHeight) {
  if (![pageWidth, pageHeight].every(Number.isFinite) || pageWidth <= 0 || pageHeight <= 0) throw new TypeError('Page dimensions are invalid.');
  const width = Math.min(Math.max(0.1, rect.width), pageWidth);
  const height = Math.min(Math.max(0.1, rect.height), pageHeight);
  return { x: Math.min(Math.max(0, rect.x), pageWidth - width), y: Math.min(Math.max(0, rect.y), pageHeight - height), width, height };
}
