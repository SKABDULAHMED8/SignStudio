import { loadPdfLibraries } from './pdf-module.js';
import { exportPdf } from './pdf-export.js';
import { listAcroFormFields } from './forms.js';
import { createEditorObject, moveEditorObject, resizeEditorObject, setEditorAnchor, clearEditorAnchor, setEditorPositionLock, nudgeEditorObject, updateEditorObject } from './editor-model.js';
import { createEditorHistory } from './editor-history.js';
import { convertLength } from './editor-geometry.js';
import { visualPageSize, editorObjectToPlacement, objectPivot as visualPivot, MARK_SEGMENTS, TEXT_LINE_HEIGHT, textLines, firstBaselineOffset } from './coords.js';
import { FONT_CATEGORIES, FONT_CATALOG, fontsByCategory, isCustomFont, customFontStack } from './fonts.js';
import { checkPdfFile, describeExportError, describeOpenError, userError, EDIT_RESTRICTED_MESSAGE, UNREADABLE_MESSAGE } from './errors.js';

const $ = selector => document.querySelector(selector);
const state = {
  pdfjs: null, pdfLib: null, pdfJsDocument: null, pdfDocument: null, bytes: null,
  pageIndex: 0, scale: 1, viewport: null, pageWidth: 0, pageHeight: 0,
  objects: [], assets: new Map(), selectedId: null, tool: 'select',
  history: createEditorHistory([]), nudgeStep: 1, fields: [], fieldValues: {},
  drag: null, dpr: 1, renderTask: null, renderToken: 0, busy: false,
  page: null, visual: { width: 0, height: 0 }, dirty: false, allowUnload: false, navigationArmed: false
};
const pdfCanvas = $('#pdf-canvas'), objectCanvas = $('#object-canvas');
const pdfContext = pdfCanvas.getContext('2d', { alpha: false });
const objectContext = objectCanvas.getContext('2d');
const toast = message => {
  const element = $('#toast'); element.textContent = message; element.classList.add('visible');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => element.classList.remove('visible'), 3200);
};
const selected = () => state.objects.find(item => item.id === state.selectedId) ?? null;
// Editor objects live in visual page space (points, origin bottom-left, y up); see coords.js.
function pageGeometry(pdfPage) {
  const [x0, y0, x1, y1] = pdfPage.view;
  return { width: x1 - x0, height: y1 - y0, rotation: pdfPage.rotate || 0, originX: x0, originY: y0 };
}
const toScreen = (x, y) => ({ x: x * state.scale, y: (state.visual.height - y) * state.scale });
const screenToVisual = point => ({ x: point.x / state.scale, y: state.visual.height - point.y / state.scale });
function setStatus(message) { $('#document-status').textContent = message; }
function setHint(message) { $('#workspace-hint').textContent = message; }
function syncHistoryButtons() {
  $('#undo').disabled = !state.history.canUndo;
  $('#redo').disabled = !state.history.canRedo;
}
function commitHistory() {
  state.history.push(state.objects);
  if (state.pdfJsDocument) state.dirty = true;
  syncHistoryButtons();
  renderAddedObjects();
}
function restoreHistory(snapshot) {
  if (!snapshot) return;
  state.objects = snapshot;
  if (state.pdfJsDocument) state.dirty = true;
  state.selectedId = state.objects.some(item => item.id === state.selectedId) ? state.selectedId : null;
  drawObjects(); renderInspector(); syncHistoryButtons(); renderAddedObjects();
}
function updateTool(tool) {
  state.tool = tool;
  document.querySelectorAll('[data-tool]').forEach(button => {
    const active = button.dataset.tool === tool;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  setHint(tool === 'select' ? 'Select an object to edit it.' : `Click the PDF page to place ${tool === 'bullet' ? 'a bullet point' : tool}.`);
  document.querySelector('#more-tools')?.classList.toggle('active', ['tick', 'cross', 'bullet'].includes(tool));
}
function objectBounds(item) {
  const topLeft = toScreen(item.x, item.y + item.height);
  return { x: topLeft.x, y: topLeft.y, width: item.width * state.scale, height: item.height * state.scale };
}

// Font menu: standard PDF fonts first, then bundled families grouped by category.
for (const category of FONT_CATEGORIES) {
  const group = document.createElement('optgroup'); group.label = category.label;
  for (const { family } of fontsByCategory(category.id)) group.append(new Option(family, family));
  $('#prop-font-family').append(group);
}
// Bundled fonts load on first use (no font CDN, nothing is fetched until a font is picked).
const fontLoads = new Map();
function ensureFont(family) {
  const font = FONT_CATALOG.find(f => f.family === family);
  if (!font) return Promise.resolve();
  if (!fontLoads.has(family)) {
    const face = new FontFace(family, `url(${import.meta.env.BASE_URL}fonts/${font.file})`);
    fontLoads.set(family, face.load().then(loaded => { document.fonts.add(loaded); }).catch(() => { fontLoads.delete(family); }));
  }
  return fontLoads.get(family);
}
function canvasFontFamily(family = 'Helvetica') {
  if (isCustomFont(family)) { if (!document.fonts.check(`16px "${family}"`)) ensureFont(family).then(() => drawObjects()); return customFontStack(family); }
  return ({
    'Helvetica': 'Arial, Helvetica, sans-serif',
    'Times Roman': '"Times New Roman", Times, serif',
    'Courier': '"Courier New", Courier, monospace'
  })[family] ?? 'Arial, Helvetica, sans-serif';
}

function drawText(ctx, item, left, top, scale) {
  ctx.fillStyle = item.color;
  ctx.font = `${item.italic ? 'italic ' : ''}${item.bold ? 'bold ' : ''}${Math.max(1, item.fontSize * scale)}px ${canvasFontFamily(item.fontFamily)}`;
  ctx.textBaseline = 'alphabetic';
  const first = firstBaselineOffset(item) * scale, lineHeight = item.fontSize * TEXT_LINE_HEIGHT * scale;
  textLines(item.text).forEach((line, index) => ctx.fillText(line, left, top + first + index * lineHeight));
}
function drawMark(ctx, item, b) {
  ctx.strokeStyle = item.color; ctx.lineWidth = item.strokeWidth * state.scale; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [[ax, ay], [bx, by]] of MARK_SEGMENTS[item.type]) {
    ctx.moveTo(b.x + ax * b.width, b.y + ay * b.height); ctx.lineTo(b.x + bx * b.width, b.y + by * b.height);
  }
  ctx.stroke();
}
function drawObjects() {
  if (!state.viewport || !objectCanvas.width) return;
  const ctx = objectContext, ratio = state.dpr;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, objectCanvas.width / ratio, objectCanvas.height / ratio);
  for (const item of state.objects.filter(value => value.pageIndex === state.pageIndex)) {
    const b = objectBounds(item);
    ctx.save();
    const pivot = objectPivot(item, b);
    ctx.translate(pivot.x, pivot.y); ctx.rotate((item.rotation || 0) * Math.PI / 180); ctx.translate(-pivot.x, -pivot.y);
    if (item.type === 'text') {
      drawText(ctx, item, b.x, b.y, state.scale);
    } else if (MARK_SEGMENTS[item.type]) {
      drawMark(ctx, item, b);
    } else if (item.assetId && state.assets.has(item.assetId)) {
      ctx.drawImage(state.assets.get(item.assetId), b.x, b.y, b.width, b.height);
    }
    if (item.id === state.selectedId) {
      ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 3]);
      ctx.strokeRect(b.x, b.y, b.width, b.height); ctx.setLineDash([]);
      const size = 8;
      for (const [hx, hy] of [[b.x,b.y],[b.x+b.width/2,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height/2],[b.x+b.width,b.y+b.height/2],[b.x,b.y+b.height],[b.x+b.width/2,b.y+b.height],[b.x+b.width,b.y+b.height]]) {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 1.5;
        ctx.fillRect(hx-size/2, hy-size/2, size, size); ctx.strokeRect(hx-size/2, hy-size/2, size, size);
      }
      if (item.anchor) {
        const a = toScreen(item.anchor.x, item.anchor.y);
        ctx.beginPath(); ctx.arc(a.x, a.y, 5, 0, Math.PI*2); ctx.fillStyle = '#f59e0b'; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    ctx.restore();
  }
}
async function renderPage(index = state.pageIndex) {
  if (!state.pdfJsDocument || index < 0 || index >= state.pdfJsDocument.numPages) return;
  state.pageIndex = index;
  const token = ++state.renderToken;
  if (state.renderTask) { state.renderTask.cancel?.(); try { await state.renderTask.promise; } catch { /* cancelled */ } state.renderTask = null; }
  const page = await state.pdfJsDocument.getPage(index + 1);
  if (token !== state.renderToken) return;
  state.viewport = page.getViewport({ scale: state.scale });
  state.page = pageGeometry(page); state.visual = visualPageSize(state.page);
  state.pageWidth = state.visual.width;
  state.pageHeight = state.visual.height;
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.ceil(state.viewport.width), height = Math.ceil(state.viewport.height);
  for (const canvas of [pdfCanvas, objectCanvas]) {
    canvas.width = Math.ceil(width * state.dpr); canvas.height = Math.ceil(height * state.dpr);
    canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
  }
  $('#canvas-stage').style.width = width + 'px'; $('#canvas-stage').style.height = height + 'px';
  try {
    state.renderTask = page.render({ canvasContext: pdfContext, viewport: state.viewport, transform: state.dpr === 1 ? null : [state.dpr,0,0,state.dpr,0,0] });
    await state.renderTask.promise;
  } catch (error) {
    if (error?.name !== 'RenderingCancelledException') throw error;
    return;
  } finally {
    if (token === state.renderToken) state.renderTask = null;
  }
  if (token !== state.renderToken) return;
  drawObjects();
  $('#page-indicator').textContent = `Page ${index + 1} of ${state.pdfJsDocument.numPages}`;
  $('#page-count').textContent = String(state.pdfJsDocument.numPages);
  document.querySelectorAll('.page-button').forEach(button => button.classList.toggle('active', Number(button.dataset.page) === index));
  $('#zoom-value').textContent = Math.round(state.scale * 100) + '%';
  $('#pdf-canvas').setAttribute('aria-label', `PDF page ${index + 1}`);
}
function buildPageList() {
  const list = $('#page-list'); list.replaceChildren();
  for (let i = 0; i < state.pdfJsDocument.numPages; i++) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'page-button';
    button.dataset.page = String(i);
    const thumb = document.createElement('span'); thumb.className = 'page-thumb'; thumb.textContent = String(i + 1);
    const label = document.createElement('span'); const strong = document.createElement('strong'); strong.textContent = `Page ${i + 1}`;
    const small = document.createElement('small'); small.textContent = 'PDF page'; label.append(strong, small); button.append(thumb, label);
    button.addEventListener('click', () => renderPage(i).catch(showError));
    list.append(button);
  }
}
function renderFormFields() {
  const container = $('#interactive-fields'); container.replaceChildren();
  const supported = state.fields.filter(field => field.supported);
  if (!supported.length) {
    const p = document.createElement('p'); p.className = 'muted-copy'; p.textContent = 'No supported interactive fields found. Add text and marks directly to the page.'; container.append(p); return;
  }
  for (const field of supported) {
    const label = document.createElement('label'); label.className = 'field-label'; label.textContent = field.name;
    let input;
    if (field.kind === 'checkbox') {
      input = document.createElement('input'); input.type = 'checkbox'; input.checked = Boolean(field.value);
    } else if (['dropdown','option-list','radio'].includes(field.kind)) {
      input = document.createElement('select');
      for (const value of field.options) { const option = document.createElement('option'); option.value = value; option.textContent = value; input.append(option); }
      input.value = Array.isArray(field.value) ? field.value[0] ?? '' : field.value ?? '';
    } else {
      input = document.createElement('input'); input.type = 'text'; input.value = field.value ?? '';
    }
    input.addEventListener('change', () => { state.fieldValues[field.name] = input.type === 'checkbox' ? input.checked : input.value; state.dirty = true; });
    label.append(input); container.append(label);
  }
}
function renderAddedObjects() {
  const list = $('#added-object-list');
  if (!list) return;
  const count = state.objects.length;
  $('#added-object-count').textContent = String(count);
  list.replaceChildren();
  if (!count) {
    const empty = document.createElement('p');
    empty.className = 'muted-copy';
    empty.textContent = 'Objects you add will appear here, newest first.';
    list.append(empty);
    return;
  }
  for (const item of [...state.objects].reverse()) {
    const row = document.createElement('div');
    row.setAttribute('role', 'listitem');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'added-object-row';
    button.setAttribute('aria-pressed', String(item.id === state.selectedId));
    const icon = document.createElement('span');
    icon.className = 'added-object-type';
    icon.textContent = ({ text: 'T', tick: '✓', cross: '×', photo: '▧', signature: '✎' })[item.type] ?? '•';
    const details = document.createElement('span');
    details.className = 'added-object-details';
    const title = document.createElement('strong');
    title.textContent = item.type === 'text' ? (item.text.trim().slice(0, 28) || 'Text') : item.type[0].toUpperCase() + item.type.slice(1);
    const meta = document.createElement('small');
    meta.textContent = `Page ${item.pageIndex + 1} · ${Math.round(item.width)} × ${Math.round(item.height)} pt`;
    details.append(title, meta);
    button.append(icon, details);
    row.append(button);
    button.addEventListener('click', async () => {
      state.selectedId = item.id;
      if (item.pageIndex !== state.pageIndex) await renderPage(item.pageIndex);
      drawObjects();
      renderInspector();
      setHint(`${item.type[0].toUpperCase() + item.type.slice(1)} selected from the object list.`);
    });
    list.append(row);
  }
}
function renderInspector() {
  renderAddedObjects();
  const item = selected(), empty = $('#empty-selection'), properties = $('#object-properties');
  empty.classList.toggle('is-hidden', Boolean(item)); properties.classList.toggle('is-hidden', !item);
  $('#selection-type').textContent = item ? item.type[0].toUpperCase() + item.type.slice(1) : 'None';
  if (!item) return;
  $('#prop-text').closest('.field-label').classList.toggle('is-hidden', item.type !== 'text');
  $('#prop-font-size').closest('.field-label').classList.toggle('is-hidden', item.type !== 'text');
  $('#prop-font-family').closest('.field-label').classList.toggle('is-hidden', item.type !== 'text');
  $('#prop-font-family').value = item.fontFamily ?? 'Helvetica';
  syncTextStyle(item);
  $('#prop-color').value = item.color;
  syncPdfColorPalette(item.color);
  $('#prop-font-size').value = item.fontSize;
  $('#prop-text').value = item.text;
  const unit = $('#prop-unit').value;
  $('#prop-width').value = convertLength(item.width, 'pt', unit).toFixed(2);
  $('#prop-height').value = convertLength(item.height, 'pt', unit).toFixed(2);
  $('#prop-rotation').value = item.rotation;
  $('#prop-lock-ratio').checked = item.lockAspect;
  $('#prop-x').value = item.x.toFixed(2); $('#prop-y').value = item.y.toFixed(2);
  $('#prop-anchor').value = item.anchor?.position ?? '';
  $('#prop-position-lock').checked = item.positionLocked;
}
function mutateSelected(mutator) {
  const item = selected(); if (!item) return;
  const next = mutator(item); state.objects = state.objects.map(value => value.id === item.id ? next : value);
  commitHistory(); drawObjects(); renderInspector();
}
function addObject(type, point, options = {}) {
  const width = options.width ?? (type === 'text' ? Math.max(70, (options.text?.length ?? 8) * 7) : 28);
  const height = options.height ?? (type === 'text' ? 22 : 28);
  const id = crypto.randomUUID();
  const item = createEditorObject({
    id, type, pageIndex: state.pageIndex, x: point.x, y: point.y - height,
    width, height, text: options.text ?? '', fontSize: options.fontSize ?? 12, fontFamily: options.fontFamily ?? 'Helvetica',
    color: options.color ?? '#172b4d', assetId: options.assetId ?? null
  });
  state.objects.push(item); state.selectedId = id; if (!$('#repeat-placement').checked) updateTool('select'); commitHistory(); drawObjects(); renderInspector();
  setHint($('#repeat-placement').checked ? 'Object added. Click the page again to place another, or choose Select to stop.' : 'Object added. Adjust its size, position and anchor in Properties.');
}
function pointerPoint(event) {
  const rect = objectCanvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}
function rotateScreenPoint(point, pivot, angle) {
  const dx = point.x - pivot.x, dy = point.y - pivot.y, c = Math.cos(angle), s = Math.sin(angle);
  return { x: pivot.x + dx * c - dy * s, y: pivot.y + dx * s + dy * c };
}
function objectPivot(item) {
  const pivot = visualPivot(item);
  return toScreen(pivot.x, pivot.y);
}
function findObjectAt(point) {
  return [...state.objects].reverse().find(item => item.pageIndex === state.pageIndex && (() => {
    const b = objectBounds(item), pivot = objectPivot(item, b);
    const local = rotateScreenPoint(point, pivot, -(item.rotation || 0) * Math.PI / 180);
    return local.x >= b.x && local.x <= b.x + b.width && local.y >= b.y && local.y <= b.y + b.height;
  })()) ?? null;
}
function isResizeHandle(item, point) {
  const b = objectBounds(item), pivot = objectPivot(item, b), angle = (item.rotation || 0) * Math.PI / 180;
  const handle = rotateScreenPoint({ x: b.x + b.width, y: b.y + b.height }, pivot, angle);
  const threshold = 13;
  return Math.abs(point.x - handle.x) <= threshold && Math.abs(point.y - handle.y) <= threshold;
}
objectCanvas.addEventListener('pointerdown', event => {
  if (!state.viewport || state.busy) return;
  const point = pointerPoint(event), pdfPoint = screenToVisual(point);
  if (state.tool !== 'select') {
    if (state.tool === 'text') {
      const text = $('#prop-text').value.trim() || 'Text';
      addObject('text', pdfPoint, { text }); 
    } else if (state.tool === 'bullet') {
      const typed = $('#prop-text').value.trim().replace(/^•\s*/, '');
      const text = `• ${typed || 'List item'}`;
      addObject('text', pdfPoint, { text, width: Math.max(90, text.length * 7) });
    } else addObject(state.tool, pdfPoint);
    event.preventDefault(); return;
  }
  const hit = findObjectAt(point);
  if (!hit) { state.selectedId = null; drawObjects(); renderInspector(); return; }
  state.selectedId = hit.id; renderInspector(); drawObjects();
  if (hit.positionLocked) { setHint('This object is locked. Unlock it in Properties to move it.'); return; }
  objectCanvas.setPointerCapture?.(event.pointerId);
  state.drag = {
    id: hit.id, mode: isResizeHandle(hit, point) ? 'resize' : 'move',
    start: pdfPoint, original: structuredClone(hit)
  };
  event.preventDefault();
});
objectCanvas.addEventListener('pointermove', event => {
  if (!state.drag || !state.viewport) return;
  const p = pointerPoint(event), current = screenToVisual(p);
  const dx = current.x - state.drag.start.x, dy = current.y - state.drag.start.y;
  const original = state.drag.original;
  let next;
  if (state.drag.mode === 'move') next = moveEditorObject(original, dx, dy);
  else {
    const width = Math.max(4, original.width + dx);
    const height = Math.max(4, original.height - dy);
    next = resizeEditorObject(original, { width, height, lockAspect: original.lockAspect });
  }
  state.objects = state.objects.map(item => item.id === original.id ? next : item);
  drawObjects(); renderInspector();
});
function finishDrag() {
  if (!state.drag) return;
  const before = state.drag.original, after = state.objects.find(item => item.id === before.id);
  state.drag = null;
  if (after && (before.x !== after.x || before.y !== after.y || before.width !== after.width || before.height !== after.height)) commitHistory();
}
objectCanvas.addEventListener('pointerup', finishDrag);
objectCanvas.addEventListener('pointercancel', finishDrag);
objectCanvas.addEventListener('lostpointercapture', finishDrag);

document.querySelectorAll('[data-tool]').forEach(button => button.addEventListener('click', () => updateTool(button.dataset.tool)));
$('#undo').addEventListener('click', () => restoreHistory(state.history.undo()));
$('#redo').addEventListener('click', () => restoreHistory(state.history.redo()));
$('#zoom-in').addEventListener('click', () => setZoom(state.scale + .1));
$('#zoom-out').addEventListener('click', () => setZoom(state.scale - .1));
$('#zoom-100').addEventListener('click', () => setZoom(1));
function setZoom(value) { state.scale = Math.min(4, Math.max(.25, value)); renderPage().catch(showError); }
function fitWidth() {
  if (!state.pdfJsDocument) return;
  const pageWidth = state.pdfJsDocument.getPage(state.pageIndex + 1).then(page => {
    const unit = page.getViewport({ scale: 1 }).width;
    setZoom(Math.max(.25, Math.min(4, ($('#canvas-scroller').clientWidth - 40) / unit)));
  }).catch(showError);
  return pageWidth;
}
function fitPage() {
  if (!state.pdfJsDocument) return;
  state.pdfJsDocument.getPage(state.pageIndex + 1).then(page => {
    const unit = page.getViewport({ scale: 1 });
    const widthScale = ($('#canvas-scroller').clientWidth - 36) / unit.width;
    const heightScale = ($('#canvas-scroller').clientHeight - 36) / unit.height;
    setZoom(Math.max(.25, Math.min(4, Math.min(widthScale, heightScale))));
  }).catch(showError);
}
$('#fit-width').addEventListener('click', fitWidth);
$('#fit-page').addEventListener('click', fitPage);
$('#prop-unit').addEventListener('change', renderInspector);
$('#prop-text').addEventListener('change', event => mutateSelected(item => updateEditorObject(item, { text: event.target.value })));
$('#prop-font-size').addEventListener('change', event => mutateSelected(item => updateEditorObject(item, { fontSize: Number(event.target.value) })));
$('#prop-font-family').addEventListener('change', event => ensureFont(event.target.value).then(() => drawObjects()) && mutateSelected(item => updateEditorObject(item, { fontFamily: event.target.value })));
function syncPdfColorPalette(color) {
  document.querySelectorAll('[data-pdf-color]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.pdfColor.toLowerCase() === color.toLowerCase()));
  });
}
$('#prop-color').addEventListener('input', event => syncPdfColorPalette(event.target.value));
$('#prop-color').addEventListener('change', event => {
  syncPdfColorPalette(event.target.value);
  mutateSelected(item => updateEditorObject(item, { color: event.target.value }));
});
document.querySelectorAll('[data-pdf-color]').forEach(button => {
  button.addEventListener('click', () => {
    const color = button.dataset.pdfColor;
    $('#prop-color').value = color;
    syncPdfColorPalette(color);
    mutateSelected(item => updateEditorObject(item, { color }));
  });
});
$('#prop-rotation').addEventListener('change', event => mutateSelected(item => updateEditorObject(item, { rotation: Number(event.target.value) })));
$('#prop-lock-ratio').addEventListener('change', event => mutateSelected(item => updateEditorObject(item, { lockAspect: event.target.checked })));
$('#prop-width').addEventListener('change', event => {
  const item = selected(); if (!item) return;
  const width = convertLength(Number(event.target.value), $('#prop-unit').value, 'pt');
  mutateSelected(value => resizeEditorObject(value, { width, height: value.height, lockAspect: $('#prop-lock-ratio').checked }));
});
$('#prop-height').addEventListener('change', event => {
  const item = selected(); if (!item) return;
  const height = convertLength(Number(event.target.value), $('#prop-unit').value, 'pt');
  const lockAspect = $('#prop-lock-ratio').checked;
  const width = lockAspect ? height * (item.width / item.height) : item.width;
  mutateSelected(value => resizeEditorObject(value, { width, height, lockAspect }));
});
$('#prop-x').addEventListener('change', event => mutateSelected(item => moveEditorObject(item, Number(event.target.value) - item.x, 0)));
$('#prop-y').addEventListener('change', event => mutateSelected(item => moveEditorObject(item, 0, Number(event.target.value) - item.y)));
$('#prop-anchor').addEventListener('change', event => mutateSelected(item => event.target.value ? setEditorAnchor(item, event.target.value) : clearEditorAnchor(item)));
$('#prop-position-lock').addEventListener('change', event => mutateSelected(item => setEditorPositionLock(item, event.target.checked)));
document.querySelectorAll('[data-nudge]').forEach(button => button.addEventListener('click', () => {
  const [dx, dy] = button.dataset.nudge.split(',').map(Number);
  mutateSelected(item => nudgeEditorObject(item, dx * state.nudgeStep, dy * state.nudgeStep));
}));
document.querySelectorAll('[data-nudge-step]').forEach(button => button.addEventListener('click', () => {
  state.nudgeStep = Number(button.dataset.nudgeStep);
  document.querySelectorAll('[data-nudge-step]').forEach(node => node.classList.toggle('selected', node === button));
}));
function deleteSelected() {
  if (!selected()) return;
  state.objects = state.objects.filter(item => item.id !== state.selectedId); state.selectedId = null;
  commitHistory(); drawObjects(); renderInspector();
  setHint('Object deleted. Press Ctrl+Z to undo.');
}
$('#delete-object').addEventListener('click', deleteSelected);
$('#duplicate-object').addEventListener('click', () => {
  const item = selected(); if (!item) return;
  const copy = createEditorObject({ ...item, id: crypto.randomUUID(), x: item.x + 12, y: item.y - 12, anchor: null, positionLocked: false });
  state.objects.push(copy); state.selectedId = copy.id; commitHistory(); drawObjects(); renderInspector();
});
$('#toggle-properties').addEventListener('click', () => {
  const open = $('#inspector').classList.toggle('open');
  $('#toggle-properties').setAttribute('aria-expanded', String(open));
});
async function addImageFile(file, type = 'photo') {
  if (!file) return;
  if (!['image/png','image/jpeg','image/webp'].includes(file.type)) throw new TypeError('Choose a PNG, JPEG or WEBP image.');
  if (file.size > 24 * 1024 * 1024) throw new RangeError('Image exceeds the 24 MB limit.');
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 16_777_216) throw new RangeError('Image has too many pixels.');
    const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    const id = crypto.randomUUID(); state.assets.set(id, canvas);
    const width = 140, height = width * canvas.height / canvas.width;
    addObject(type, { x: 36, y: state.visual.height - 36 }, { width, height, assetId: id });
    toast(type === 'signature' ? 'Signature added. Select it to position and size it.' : 'Photo added. Select it to position and size it.');
  } finally { bitmap.close?.(); }
}
const photoToolsDialog = $('#photo-tools-dialog');
const photoToolsFrame = $('#photo-tools-frame');
function openPhotoTools() {
  if (!photoToolsFrame.getAttribute('src')) {
    photoToolsFrame.src = `${import.meta.env.BASE_URL}photo-tools.html?target=pdf&embedded=1`;
  }
  if (!photoToolsDialog.open) photoToolsDialog.showModal();
}
function closePhotoTools() {
  photoToolsFrame.removeAttribute('src');
}
$('#add-photo').addEventListener('click', () => $('#photo-file').click());
$('#menu-cutout').addEventListener('click', () => { closeMoreTools(); openPhotoTools(); });
$('#open-photo-tools').addEventListener('click', openPhotoTools);
$('#close-photo-tools').addEventListener('click', () => photoToolsDialog.close());
photoToolsDialog.addEventListener('close', closePhotoTools);
window.addEventListener('message', async event => {
  if (event.origin !== location.origin ||
      event.source !== photoToolsFrame.contentWindow ||
      event.data?.type !== 'signstudio:photo-ready') return;
  const { blob, fileName } = event.data;
  if (!(blob instanceof Blob) || blob.type !== 'image/png') {
    toast('The Photo tools sent an unsupported image.');
    return;
  }
  try {
    const file = new File([blob], typeof fileName === 'string' ? fileName : 'edited-photo.png', { type: 'image/png' });
    await addImageFile(file);
    photoToolsDialog.close();
    toast('Edited PNG added to the PDF. Select it to position and size it.');
  } catch (error) {
    showError(error);
  }
});
$('#photo-file').addEventListener('change', async event => {
  try { await addImageFile(event.target.files?.[0]); } catch (error) { showError(error); }
  event.target.value = '';
});
const signatureCanvas = $('#signature-pad'), signatureContext = signatureCanvas.getContext('2d');
signatureContext.lineWidth = 4; signatureContext.lineCap = 'round'; signatureContext.lineJoin = 'round'; signatureContext.strokeStyle = $('#signature-color').value;
let signatureDrawing = false, signatureInk = false;
function syncSignaturePalette(color) {
  document.querySelectorAll('[data-signature-color]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.signatureColor.toLowerCase() === color.toLowerCase()));
  });
  signatureContext.strokeStyle = color;
}
$('#signature-color').addEventListener('input', event => syncSignaturePalette(event.target.value));
document.querySelectorAll('[data-signature-color]').forEach(button => {
  button.addEventListener('click', () => {
    const color = button.dataset.signatureColor;
    $('#signature-color').value = color;
    syncSignaturePalette(color);
  });
});
function signaturePoint(event) {
  const rect = signatureCanvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * signatureCanvas.width / rect.width, y: (event.clientY - rect.top) * signatureCanvas.height / rect.height };
}
signatureCanvas.addEventListener('pointerdown', event => {
  signatureCanvas.setPointerCapture(event.pointerId); const p = signaturePoint(event);
  signatureContext.beginPath(); signatureContext.moveTo(p.x, p.y); signatureDrawing = true; signatureInk = true; event.preventDefault();
});
signatureCanvas.addEventListener('pointermove', event => {
  if (!signatureDrawing) return; const p = signaturePoint(event);
  signatureContext.lineTo(p.x, p.y); signatureContext.stroke(); event.preventDefault();
});
function stopSignature() { signatureDrawing = false; signatureContext.closePath(); }
signatureCanvas.addEventListener('pointerup', stopSignature);
signatureCanvas.addEventListener('pointercancel', stopSignature);
$('#add-signature').addEventListener('click', () => {
  signatureContext.clearRect(0,0,signatureCanvas.width,signatureCanvas.height); signatureInk = false;
  $('#signature-dialog').showModal();
});
$('#clear-signature').addEventListener('click', () => {
  signatureContext.clearRect(0,0,signatureCanvas.width,signatureCanvas.height); signatureInk = false;
});
$('#use-signature').addEventListener('click', async () => {
  if (!signatureInk) { toast('Draw your signature before using it.'); return; }
  cropToInk(signatureCanvas).toBlob(async blob => {
    if (!blob) { toast('The signature image could not be created.'); return; }
    try {
      const file = new File([blob], 'signature.png', { type: 'image/png' });
      await addImageFile(file, 'signature'); $('#signature-dialog').close();
    } catch (error) { showError(error); }
  }, 'image/png');
});
// Trims transparent margins so the signature image is only as large as the drawn ink.
function cropToInk(canvas, padding = 12) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] === 0) continue;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (maxX < 0) return canvas;
  minX = Math.max(0, minX - padding); minY = Math.max(0, minY - padding);
  maxX = Math.min(width - 1, maxX + padding); maxY = Math.min(height - 1, maxY + padding);
  const cropped = document.createElement('canvas');
  cropped.width = maxX - minX + 1; cropped.height = maxY - minY + 1;
  cropped.getContext('2d').drawImage(canvas, minX, minY, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
  return cropped;
}
// Draws text the standard PDF font cannot encode (₹, Devanagari…) exactly like the preview,
// as a PNG for pdf-export.js. The result is an image, so that text is not selectable.
async function rasterizeText(text, placement) {
  await ensureFont(placement.fontFamily);
  const pixelsPerPoint = 4;
  const item = { text, fontSize: placement.fontSize, height: placement.height, color: placement.color ?? '#172b4d', fontFamily: placement.fontFamily ?? 'Helvetica', bold: placement.bold, italic: placement.italic };
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `${item.italic ? 'italic ' : ''}${item.bold ? 'bold ' : ''}${item.fontSize * pixelsPerPoint}px ${canvasFontFamily(item.fontFamily)}`;
  const lines = textLines(text);
  const widest = Math.max(...lines.map(line => measure.measureText(line).width)) / pixelsPerPoint;
  const width = Math.max(1, widest + 1);
  const height = Math.max(item.height, firstBaselineOffset(item) + (lines.length - 1) * item.fontSize * TEXT_LINE_HEIGHT + item.fontSize * 0.3);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * pixelsPerPoint); canvas.height = Math.ceil(height * pixelsPerPoint);
  drawText(canvas.getContext('2d'), item, 0, 0, pixelsPerPoint);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw userError('Text could not be prepared for the PDF.');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width / pixelsPerPoint, height: canvas.height / pixelsPerPoint };
}
const openStatus = () => (state.pdfJsDocument ? `${state.pdfJsDocument.numPages} pages · Unsaved work in this tab` : 'No document open');

// Opens a PDF. On any failure the previous state is kept: if a document was already open
// it stays open with its status; otherwise the upload screen shows "No document open".
// Every error that leaves this function has a plain-language message.
async function openPdf(file) {
  if (!file) return;
  try {
    checkPdfFile(file);
    state.busy = true; setStatus('Opening PDF…');
    let bytes;
    try { bytes = await file.arrayBuffer(); } catch (error) { throw userError(UNREADABLE_MESSAGE, error); }
    const { pdfjs, PDFDocument } = await loadPdfLibraries();
    let pdfJsDocument, pdfDocument;
    try {
      pdfJsDocument = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
    } catch (error) {
      throw userError(describeOpenError(error), error);
    }
    try {
      pdfDocument = await PDFDocument.load(bytes.slice(0), { updateMetadata: false });
    } catch (error) {
      await pdfJsDocument.destroy();
      throw userError(EDIT_RESTRICTED_MESSAGE, error);
    }
    await showOpenedPdf(file, bytes, pdfjs, PDFDocument, pdfJsDocument, pdfDocument);
  } catch (error) {
    setStatus(openStatus());
    throw userError(describeOpenError(error), error);
  } finally {
    state.busy = false;
  }
}
async function showOpenedPdf(file, bytes, pdfjs, PDFDocument, pdfJsDocument, pdfDocument) {
  const previous = state.pdfJsDocument;
  state.pdfjs = pdfjs; state.pdfLib = PDFDocument; state.pdfJsDocument = pdfJsDocument;
  state.pdfDocument = pdfDocument; state.bytes = bytes; state.fields = listAcroFormFields(pdfDocument);
  state.fieldValues = Object.fromEntries(state.fields.filter(field => field.supported).map(field => [field.name, field.value]));
  state.objects = []; state.assets.clear(); state.selectedId = null; state.history.reset([]);
  state.dirty = true; state.allowUnload = false;
  if (!state.navigationArmed) { history.pushState({ signStudioPdfGuard: true }, '', location.href); state.navigationArmed = true; }
  $('#document-name').textContent = file.name; $('#workspace-title').textContent = `Editing ${file.name}`; setStatus(`${pdfJsDocument.numPages} pages · Unsaved work in this tab`);
  $('#upload-screen').classList.add('is-hidden'); $('#workspace').classList.remove('is-hidden');
  $('#close-document').disabled = false; $('#export-pdf').disabled = false; $('#reload-editor').disabled = false;
  buildPageList(); renderFormFields(); renderInspector(); renderAddedObjects(); syncHistoryButtons();
  state.scale = Math.min(1.25, Math.max(.5, ($('#canvas-scroller').clientWidth - 40) / (await pdfJsDocument.getPage(1)).getViewport({scale:1}).width));
  await renderPage(0);
  // Free the document that was open before, now that the new one is shown.
  if (previous && previous !== pdfJsDocument) previous.destroy().catch(() => {});
}
$('#choose-pdf').addEventListener('click', () => $('#pdf-file').click());
$('#pdf-file').addEventListener('change', async event => {
  try { await openPdf(event.target.files?.[0]); } catch (error) { toast(describeOpenError(error)); }
  event.target.value = '';
});
const drop = $('#pdf-drop-zone');
drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('dragging'); });
drop.addEventListener('dragleave', () => drop.classList.remove('dragging'));
drop.addEventListener('drop', async event => {
  event.preventDefault(); drop.classList.remove('dragging');
  try { await openPdf(event.dataTransfer.files?.[0]); } catch (error) { toast(describeOpenError(error)); }
});
function showError(error) { toast(error?.message || 'The operation could not be completed.'); }
async function exportDocument() {
  if (!state.bytes || state.busy) return;
  state.busy = true; $('#export-pdf').disabled = true; $('#export-pdf').textContent = 'Preparing…';
  try {
    const overlays = [], geometry = new Map();
    for (const item of state.objects) {
      if (!geometry.has(item.pageIndex)) geometry.set(item.pageIndex, pageGeometry(await state.pdfJsDocument.getPage(item.pageIndex + 1)));
      const placement = editorObjectToPlacement(item, geometry.get(item.pageIndex));
      if (item.type === 'text') Object.assign(placement, { fontFamily: item.fontFamily ?? 'Helvetica', bold: item.bold, italic: item.italic });
      if (item.assetId && state.assets.has(item.assetId)) {
        const blob = await new Promise(resolve => state.assets.get(item.assetId).toBlob(resolve, 'image/png'));
        if (!blob) throw userError('An inserted image could not be encoded.');
        placement.bytes = new Uint8Array(await blob.arrayBuffer()); placement.mimeType = 'image/png';
      }
      overlays.push(placement);
    }
    const output = await exportPdf(state.bytes, { fields: state.fields, values: state.fieldValues, overlayPlacements: overlays, rasterizeText });
    const blob = new Blob([output], { type: 'application/pdf' }), url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'signstudio-edited.pdf';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    toast(`PDF exported · ${(blob.size / 1024).toFixed(1)} KB`);
    state.dirty = false;
    return true;
  } catch (error) { toast(describeExportError(error)); return false; }
  finally { state.busy = false; $('#export-pdf').disabled = false; $('#export-pdf').textContent = 'Export PDF'; }
}
$('#export-pdf').addEventListener('click', exportDocument);
async function closeDocument() {
  state.renderTask?.cancel?.(); await state.pdfJsDocument?.destroy?.();
  state.pdfJsDocument = null; state.pdfDocument = null; state.bytes = null; state.fields = []; state.fieldValues = {};
  state.objects = []; state.assets.clear(); state.selectedId = null; state.viewport = null; state.history.reset([]);
  state.dirty = false;
  for (const canvas of [pdfCanvas, objectCanvas]) { canvas.width = 0; canvas.height = 0; canvas.removeAttribute('style'); }
  $('#canvas-stage').style.width = ''; $('#canvas-stage').style.height = '';
  $('#workspace').classList.add('is-hidden'); $('#upload-screen').classList.remove('is-hidden');
  $('#close-document').disabled = true; $('#export-pdf').disabled = true; $('#reload-editor').disabled = true;
  $('#document-name').textContent = 'PDF Editor'; $('#workspace-title').textContent = 'PDF editing workspace'; setStatus('No document open');
  $('#page-list').replaceChildren(); $('#interactive-fields').replaceChildren();
  renderInspector(); syncHistoryButtons(); $('#pdf-file').value = ''; updateTool('select');
}
let continueAfterUnsaved = null;
function showUnsavedDialog(action, copy, discardLabel = 'No thanks, reload') {
  continueAfterUnsaved = action;
  $('#unsaved-dialog-copy').textContent = copy;
  $('#unsaved-discard').textContent = discardLabel;
  const dialog = $('#unsaved-dialog');
  if (!dialog.open) dialog.showModal();
}
function finishUnsavedDecision(discard) {
  const action = continueAfterUnsaved;
  continueAfterUnsaved = null;
  $('#unsaved-dialog').close();
  if (discard) state.dirty = false;
  action?.();
}
$('#unsaved-export').addEventListener('click', async () => {
  if (state.busy) return;
  const exported = await exportDocument();
  if (exported) finishUnsavedDecision(false);
});
$('#unsaved-discard').addEventListener('click', () => finishUnsavedDecision(true));
$('#unsaved-cancel').addEventListener('click', () => { continueAfterUnsaved = null; $('#unsaved-dialog').close(); });
function requestCloseDocument() {
  if (!state.pdfJsDocument) return;
  if (!state.dirty) { closeDocument(); return; }
  showUnsavedDialog(() => closeDocument(), 'Closing this document removes its PDF, form values and edits from memory. Export the current work before leaving.', 'No thanks, close document');
}
$('#close-document').addEventListener('click', requestCloseDocument);
function requestReload() {
  if (!state.pdfJsDocument || !state.dirty) { location.reload(); return; }
  showUnsavedDialog(() => { state.allowUnload = true; location.reload(); }, 'Reloading the editor removes the loaded PDF, form values and unsaved edits from memory. Export your current PDF before reloading.', 'No thanks, reload');
}
$('#reload-editor').addEventListener('click', requestReload);
$('#toggle-added-objects').addEventListener('click', () => {
  const button = $('#toggle-added-objects'), list = $('#added-object-list');
  const expanded = button.getAttribute('aria-expanded') !== 'true';
  button.setAttribute('aria-expanded', String(expanded));
  list.classList.toggle('is-hidden', !expanded);
});

// The browser owns its native close/reload prompt; custom action buttons are only
// available for in-app navigation and the editor's Close document control.
window.addEventListener('beforeunload', event => {
  if (!state.dirty || !state.pdfJsDocument || state.allowUnload) return;
  event.preventDefault();
  event.returnValue = '';
});
window.addEventListener('popstate', () => {
  if (!state.dirty || !state.pdfJsDocument || state.allowUnload) return;
  history.pushState({ signStudioPdfGuard: true }, '', location.href);
  showUnsavedDialog(() => { state.allowUnload = true; history.back(); }, 'Going back removes the loaded PDF and all unsaved edits from memory. Export your current PDF before leaving.', 'No thanks, go back');
});
document.addEventListener('keydown', event => {
  if (state.pdfJsDocument && state.dirty && (event.key === 'F5' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'r'))) {
    event.preventDefault(); requestReload();
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault(); restoreHistory(event.shiftKey ? state.history.redo() : state.history.undo());
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
    event.preventDefault(); restoreHistory(state.history.redo());
  } else if (state.selectedId && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key) && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) {
    event.preventDefault(); const amount = event.shiftKey ? 10 : 1;
    const delta = { ArrowUp:[0,amount], ArrowDown:[0,-amount], ArrowLeft:[-amount,0], ArrowRight:[amount,0] }[event.key];
    mutateSelected(item => nudgeEditorObject(item, ...delta));
  } else if (state.selectedId && (event.key === 'Delete' || event.key === 'Backspace') && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName) && !document.activeElement.isContentEditable) {
    event.preventDefault(); deleteSelected();
  } else if (event.key === 'Escape' && state.selectedId) {
    state.selectedId = null; drawObjects(); renderInspector();
  }
});
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (state.pdfJsDocument) renderPage().catch(showError); }, 150);
});

// More tools dropdown (Tick, Cross, Bullet, Cut-out photo, Signature Maker).
const moreButton = $('#more-tools'), moreMenu = $('#more-tools-menu');
function closeMoreTools(returnFocus = false) {
  moreMenu.hidden = true; moreButton.setAttribute('aria-expanded', 'false');
  if (returnFocus) moreButton.focus();
}
function openMoreTools() {
  moreMenu.hidden = false; moreButton.setAttribute('aria-expanded', 'true');
  const rect = moreMenu.getBoundingClientRect();
  if (rect.right > innerWidth - 8) moreMenu.style.left = `${Math.max(8 - rect.left, innerWidth - 8 - rect.right) + moreMenu.offsetLeft}px`;
  moreMenu.querySelector('[role="menuitem"]').focus();
}
moreButton.addEventListener('click', () => (moreMenu.hidden ? openMoreTools() : closeMoreTools()));
moreMenu.addEventListener('click', event => { if (event.target.closest('[role="menuitem"]')) closeMoreTools(); });
moreMenu.addEventListener('keydown', event => {
  const items = [...moreMenu.querySelectorAll('[role="menuitem"]')], at = items.indexOf(document.activeElement);
  if (event.key === 'Escape') { event.preventDefault(); closeMoreTools(true); }
  else if (event.key === 'ArrowDown') { event.preventDefault(); items[(at + 1) % items.length].focus(); }
  else if (event.key === 'ArrowUp') { event.preventDefault(); items[(at - 1 + items.length) % items.length].focus(); }
});
document.addEventListener('pointerdown', event => { if (!moreMenu.hidden && !event.target.closest('.more-tools')) closeMoreTools(); });

// Bullet lists: Enter on a bullet line starts the next bullet; Enter on an empty bullet ends the list.
$('#prop-text').addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  const field = event.target, at = field.selectionStart, lineStart = field.value.lastIndexOf('\n', at - 1) + 1;
  const line = field.value.slice(lineStart, at);
  if (!line.startsWith('• ')) return;
  event.preventDefault();
  if (line === '• ') field.setRangeText('', lineStart, at, 'end'); else field.setRangeText('\n• ', at, field.selectionEnd, 'end');
  field.dispatchEvent(new Event('change', { bubbles: true }));
});

// Signature Maker runs inside this tab so the open PDF and its edits are never left.
const makerDialog = $('#signature-maker-dialog'), makerFrame = $('#signature-maker-frame');
function openSignatureMaker() {
  if (!makerFrame.getAttribute('src')) makerFrame.src = `${import.meta.env.BASE_URL}index.html?target=pdf&embedded=1#cleaner`;
  if (!makerDialog.open) makerDialog.showModal();
}
$('#open-signature-maker').addEventListener('click', openSignatureMaker);
$('#menu-signature-maker').addEventListener('click', openSignatureMaker);
$('#close-signature-maker').addEventListener('click', () => makerDialog.close());
makerDialog.addEventListener('close', () => makerFrame.removeAttribute('src'));
window.addEventListener('message', async event => {
  if (event.origin !== location.origin || event.source !== makerFrame.contentWindow || event.data?.type !== 'signstudio:signature-ready') return;
  const { blob, fileName } = event.data;
  if (!(blob instanceof Blob) || blob.type !== 'image/png') { toast('Signature Maker sent an unsupported image.'); return; }
  try {
    await addImageFile(new File([blob], typeof fileName === 'string' ? fileName : 'signature.png', { type: 'image/png' }), 'signature');
    makerDialog.close();
  } catch (error) { showError(error); }
});

// Convert another file: closes this PDF (asking first if there is unsaved work), then opens the file picker.
$('#convert-another').addEventListener('click', () => {
  const choose = () => $('#pdf-file').click();
  if (!state.pdfJsDocument) { choose(); return; }
  const go = async () => { await closeDocument(); choose(); };
  if (!state.dirty) { go(); return; }
  showUnsavedDialog(go, 'Choosing another file removes this PDF and its edits from memory. Export the current work first.', 'No thanks, choose another file');
});

// Bold / italic toggles and the live font sample under the font list.
function syncTextStyle(item) {
  for (const [id, on] of [['prop-bold', item.bold], ['prop-italic', item.italic]]) $(`#${id}`).setAttribute('aria-pressed', String(Boolean(on)));
  const sample = $('#font-sample');
  sample.style.fontFamily = canvasFontFamily(item.fontFamily);
  sample.style.fontWeight = item.bold ? '700' : '400';
  sample.style.fontStyle = item.italic ? 'italic' : 'normal';
}
for (const [id, key] of [['prop-bold', 'bold'], ['prop-italic', 'italic']]) {
  $(`#${id}`).addEventListener('click', event => mutateSelected(item => updateEditorObject(item, { [key]: event.currentTarget.getAttribute('aria-pressed') !== 'true' })));
}
