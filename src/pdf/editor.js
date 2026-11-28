import { loadPdfLibraries } from './pdf-module.js';
import { exportPdf } from './pdf-export.js';
import { listAcroFormFields } from './forms.js';
import { createEditorObject, moveEditorObject, resizeEditorObject, setEditorAnchor, clearEditorAnchor, setEditorPositionLock, nudgeEditorObject, updateEditorObject } from './editor-model.js';
import { createEditorHistory } from './editor-history.js';
import { convertLength, viewportPointToPdf, pdfRectToViewportBounds } from './editor-geometry.js';

const $ = selector => document.querySelector(selector);
const state = {
  pdfjs: null, pdfLib: null, pdfJsDocument: null, pdfDocument: null, bytes: null,
  pageIndex: 0, scale: 1, viewport: null, pageWidth: 0, pageHeight: 0,
  objects: [], assets: new Map(), selectedId: null, tool: 'select',
  history: createEditorHistory([]), nudgeStep: 1, fields: [], fieldValues: {},
  drag: null, dpr: 1, renderTask: null, busy: false
};
const pdfCanvas = $('#pdf-canvas'), objectCanvas = $('#object-canvas');
const pdfContext = pdfCanvas.getContext('2d', { alpha: false });
const objectContext = objectCanvas.getContext('2d');
const toast = message => {
  const element = $('#toast'); element.textContent = message; element.classList.add('visible');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => element.classList.remove('visible'), 3200);
};
const selected = () => state.objects.find(item => item.id === state.selectedId) ?? null;
const bytesToBase64 = bytes => {
  let binary = ''; const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
};
function setStatus(message) { $('#document-status').textContent = message; }
function setHint(message) { $('#workspace-hint').textContent = message; }
function syncHistoryButtons() {
  $('#undo').disabled = !state.history.canUndo;
  $('#redo').disabled = !state.history.canRedo;
}
function commitHistory() {
  state.history.push(state.objects);
  syncHistoryButtons();
}
function restoreHistory(snapshot) {
  if (!snapshot) return;
  state.objects = snapshot;
  state.selectedId = state.objects.some(item => item.id === state.selectedId) ? state.selectedId : null;
  drawObjects(); renderInspector(); syncHistoryButtons();
}
function updateTool(tool) {
  state.tool = tool;
  document.querySelectorAll('[data-tool]').forEach(button => {
    const active = button.dataset.tool === tool;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  setHint(tool === 'select' ? 'Select an object to edit it.' : `Click the PDF page to place ${tool}.`);
}
function objectBounds(item) {
  return pdfRectToViewportBounds(state.viewport, { x: item.x, y: item.y, width: item.width, height: item.height });
}
function drawObjects() {
  if (!state.viewport || !objectCanvas.width) return;
  const ctx = objectContext, ratio = state.dpr;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, objectCanvas.width / ratio, objectCanvas.height / ratio);
  for (const item of state.objects.filter(value => value.pageIndex === state.pageIndex)) {
    const b = objectBounds(item);
    ctx.save();
    const pivot = item.anchor ? state.viewport.convertToViewportPoint(item.anchor.x, item.anchor.y) : [b.x + b.width / 2, b.y + b.height / 2];
    ctx.translate(pivot[0], pivot[1]); ctx.rotate((item.rotation || 0) * Math.PI / 180); ctx.translate(-pivot[0], -pivot[1]);
    if (item.type === 'text') {
      ctx.fillStyle = item.color;
      ctx.font = `${Math.max(1, item.fontSize * state.scale)}px Arial, sans-serif`;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(item.text, b.x, b.y + Math.min(b.height, item.fontSize * state.scale));
    } else if (item.type === 'tick') {
      ctx.strokeStyle = item.color; ctx.lineWidth = item.strokeWidth * state.scale; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x + b.width * .12, b.y + b.height * .52);
      ctx.lineTo(b.x + b.width * .4, b.y + b.height * .82); ctx.lineTo(b.x + b.width * .9, b.y + b.height * .12); ctx.stroke();
    } else if (item.type === 'cross') {
      ctx.strokeStyle = item.color; ctx.lineWidth = item.strokeWidth * state.scale; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x + 1, b.y + 1); ctx.lineTo(b.x + b.width - 1, b.y + b.height - 1);
      ctx.moveTo(b.x + b.width - 1, b.y + 1); ctx.lineTo(b.x + 1, b.y + b.height - 1); ctx.stroke();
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
        const a = state.viewport.convertToViewportPoint(item.anchor.x, item.anchor.y);
        ctx.beginPath(); ctx.arc(a[0], a[1], 5, 0, Math.PI*2); ctx.fillStyle = '#f59e0b'; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    ctx.restore();
  }
}
async function renderPage(index = state.pageIndex) {
  if (!state.pdfJsDocument || index < 0 || index >= state.pdfJsDocument.numPages) return;
  state.pageIndex = index;
  state.renderTask?.cancel?.();
  const page = await state.pdfJsDocument.getPage(index + 1);
  state.viewport = page.getViewport({ scale: state.scale });
  state.pageWidth = page.view[2] - page.view[0];
  state.pageHeight = page.view[3] - page.view[1];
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
  }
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
    input.addEventListener('change', () => { state.fieldValues[field.name] = input.type === 'checkbox' ? input.checked : input.value; });
    label.append(input); container.append(label);
  }
}
function renderInspector() {
  const item = selected(), empty = $('#empty-selection'), properties = $('#object-properties');
  empty.classList.toggle('is-hidden', Boolean(item)); properties.classList.toggle('is-hidden', !item);
  $('#selection-type').textContent = item ? item.type[0].toUpperCase() + item.type.slice(1) : 'None';
  if (!item) return;
  $('#prop-text').closest('.field-label').classList.toggle('is-hidden', item.type !== 'text');
  $('#prop-font-size').closest('.field-label').classList.toggle('is-hidden', item.type !== 'text');
  $('#prop-color').value = item.color;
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
    width, height, text: options.text ?? '', fontSize: options.fontSize ?? 12,
    color: options.color ?? '#172b4d', assetId: options.assetId ?? null
  });
  state.objects.push(item); state.selectedId = id; updateTool('select'); commitHistory(); drawObjects(); renderInspector();
  setHint('Object added. Adjust its size, position and anchor in Properties.');
}
function pointerPoint(event) {
  const rect = objectCanvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}
function rotateScreenPoint(point, pivot, angle) {
  const dx = point.x - pivot.x, dy = point.y - pivot.y, c = Math.cos(angle), s = Math.sin(angle);
  return { x: pivot.x + dx * c - dy * s, y: pivot.y + dx * s + dy * c };
}
function objectPivot(item, bounds) {
  const anchor = item.anchor ? state.viewport.convertToViewportPoint(item.anchor.x, item.anchor.y) : [bounds.x + bounds.width / 2, bounds.y + bounds.height / 2];
  return { x: anchor[0], y: anchor[1] };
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
  const point = pointerPoint(event), pdfPoint = viewportPointToPdf(state.viewport, point.x, point.y);
  if (state.tool !== 'select') {
    if (state.tool === 'text') {
      const text = $('#prop-text').value.trim() || 'Text';
      addObject('text', pdfPoint, { text }); 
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
  const p = pointerPoint(event), current = viewportPointToPdf(state.viewport, p.x, p.y);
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
  const pageWidth = state.pdfJsDocument.getPage(1).then(page => {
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
$('#prop-color').addEventListener('change', event => mutateSelected(item => updateEditorObject(item, { color: event.target.value })));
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
$('#delete-object').addEventListener('click', () => {
  if (!selected()) return;
  state.objects = state.objects.filter(item => item.id !== state.selectedId); state.selectedId = null;
  commitHistory(); drawObjects(); renderInspector();
});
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
  if (file.size > 8 * 1024 * 1024) throw new RangeError('Image exceeds the 8 MB limit.');
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 16_777_216) throw new RangeError('Image has too many pixels.');
    const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    const id = crypto.randomUUID(); state.assets.set(id, canvas);
    const width = 140, height = width * canvas.height / canvas.width;
    const page = await state.pdfJsDocument.getPage(state.pageIndex + 1);
    const pageHeight = page.view[3] - page.view[1];
    addObject(type, { x: 36, y: pageHeight - 36 }, { width, height, assetId: id });
    toast(type === 'signature' ? 'Signature added. Select it to position and size it.' : 'Photo added. Select it to position and size it.');
  } finally { bitmap.close?.(); }
}
$('#add-photo').addEventListener('click', () => $('#photo-file').click());
$('#photo-file').addEventListener('change', async event => {
  try { await addImageFile(event.target.files?.[0]); } catch (error) { showError(error); }
  event.target.value = '';
});
const signatureCanvas = $('#signature-pad'), signatureContext = signatureCanvas.getContext('2d');
signatureContext.lineWidth = 4; signatureContext.lineCap = 'round'; signatureContext.lineJoin = 'round'; signatureContext.strokeStyle = '#172b4d';
let signatureDrawing = false, signatureInk = false;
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
  signatureCanvas.toBlob(async blob => {
    if (!blob) { toast('The signature image could not be created.'); return; }
    try {
      const file = new File([blob], 'signature.png', { type: 'image/png' });
      await addImageFile(file, 'signature'); $('#signature-dialog').close();
    } catch (error) { showError(error); }
  }, 'image/png');
});
async function openPdf(file) {
  if (!file) return;
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) throw new TypeError('Choose a PDF document.');
  if (!file.size || file.size > 40 * 1024 * 1024) throw new RangeError('PDF must be between 1 byte and 40 MB.');
  state.busy = true; setStatus('Opening PDF…');
  const bytes = await file.arrayBuffer();
  const { pdfjs, PDFDocument } = await loadPdfLibraries();
  let pdfJsDocument, pdfDocument;
  try {
    pdfJsDocument = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
  } catch (error) {
    if (error?.name === 'PasswordException') throw new Error('This PDF is password-protected. Password-protected PDF support is not available in this editor yet.');
    throw new Error('This PDF could not be opened. It may be damaged or use an unsupported feature.');
  }
  try {
    pdfDocument = await PDFDocument.load(bytes.slice(0), { updateMetadata: false });
  } catch {
    await pdfJsDocument.destroy();
    throw new Error('This PDF can be displayed, but its structure cannot be edited safely. Try exporting an unencrypted copy.');
  }
  state.pdfjs = pdfjs; state.pdfLib = PDFDocument; state.pdfJsDocument = pdfJsDocument;
  state.pdfDocument = pdfDocument; state.bytes = bytes; state.fields = listAcroFormFields(pdfDocument);
  state.fieldValues = Object.fromEntries(state.fields.filter(field => field.supported).map(field => [field.name, field.value]));
  state.objects = []; state.assets.clear(); state.selectedId = null; state.history.reset([]);
  $('#document-name').textContent = file.name; setStatus(`${pdfJsDocument.numPages} pages · Local session`);
  $('#upload-screen').classList.add('is-hidden'); $('#workspace').classList.remove('is-hidden');
  $('#close-document').disabled = false; $('#export-pdf').disabled = false;
  buildPageList(); renderFormFields(); renderInspector(); syncHistoryButtons();
  state.scale = Math.min(1.25, Math.max(.5, ($('#canvas-scroller').clientWidth - 40) / (await pdfJsDocument.getPage(1)).getViewport({scale:1}).width));
  await renderPage(0); state.busy = false;
}
$('#choose-pdf').addEventListener('click', () => $('#pdf-file').click());
$('#pdf-file').addEventListener('change', async event => {
  try { await openPdf(event.target.files?.[0]); } catch (error) { state.busy = false; showError(error); setStatus('No document open'); }
  event.target.value = '';
});
const drop = $('#pdf-drop-zone');
drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('dragging'); });
drop.addEventListener('dragleave', () => drop.classList.remove('dragging'));
drop.addEventListener('drop', async event => {
  event.preventDefault(); drop.classList.remove('dragging');
  try { await openPdf(event.dataTransfer.files?.[0]); } catch (error) { state.busy = false; showError(error); }
});
function showError(error) { toast(error?.message || 'The operation could not be completed.'); }
async function exportDocument() {
  if (!state.bytes || state.busy) return;
  state.busy = true; $('#export-pdf').disabled = true; $('#export-pdf').textContent = 'Preparing…';
  try {
    const overlays = [];
    for (const item of state.objects) {
      const placement = { type: item.type === 'signature' ? 'photo' : item.type, pageIndex: item.pageIndex,
        text: item.text, fontSize: item.fontSize, strokeWidth: item.strokeWidth, color: item.color, rotation: item.rotation, anchor: item.anchor,
        bounds: { x: item.x, y: item.y, width: item.width, height: item.height } };
      if (item.assetId && state.assets.has(item.assetId)) {
        const blob = await new Promise(resolve => state.assets.get(item.assetId).toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('An inserted image could not be encoded.');
        placement.bytes = new Uint8Array(await blob.arrayBuffer()); placement.mimeType = 'image/png';
      }
      overlays.push(placement);
    }
    const output = await exportPdf(state.bytes, { fields: state.fields, values: state.fieldValues, overlayPlacements: overlays });
    const blob = new Blob([output], { type: 'application/pdf' }), url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'signstudio-edited.pdf';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    toast(`PDF exported · ${(blob.size / 1024).toFixed(1)} KB`);
  } catch (error) { showError(error); }
  finally { state.busy = false; $('#export-pdf').disabled = false; $('#export-pdf').textContent = 'Export PDF'; }
}
$('#export-pdf').addEventListener('click', exportDocument);
async function closeDocument() {
  state.renderTask?.cancel?.(); await state.pdfJsDocument?.destroy?.();
  state.pdfJsDocument = null; state.pdfDocument = null; state.bytes = null; state.fields = []; state.fieldValues = {};
  state.objects = []; state.assets.clear(); state.selectedId = null; state.viewport = null; state.history.reset([]);
  for (const canvas of [pdfCanvas, objectCanvas]) { canvas.width = 0; canvas.height = 0; canvas.removeAttribute('style'); }
  $('#canvas-stage').style.width = ''; $('#canvas-stage').style.height = '';
  $('#workspace').classList.add('is-hidden'); $('#upload-screen').classList.remove('is-hidden');
  $('#close-document').disabled = true; $('#export-pdf').disabled = true;
  $('#document-name').textContent = 'PDF Editor'; setStatus('No document open');
  $('#page-list').replaceChildren(); $('#interactive-fields').replaceChildren();
  renderInspector(); syncHistoryButtons(); $('#pdf-file').value = ''; updateTool('select');
}
$('#close-document').addEventListener('click', () => {
  if (state.objects.length && !confirm('Close this document and clear all unsaved edits?')) return;
  closeDocument();
});
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault(); restoreHistory(event.shiftKey ? state.history.redo() : state.history.undo());
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
    event.preventDefault(); restoreHistory(state.history.redo());
  } else if (state.selectedId && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key) && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) {
    event.preventDefault(); const amount = event.shiftKey ? 10 : 1;
    const delta = { ArrowUp:[0,amount], ArrowDown:[0,-amount], ArrowLeft:[-amount,0], ArrowRight:[amount,0] }[event.key];
    mutateSelected(item => nudgeEditorObject(item, ...delta));
  } else if (event.key === 'Escape' && state.selectedId) {
    state.selectedId = null; drawObjects(); renderInspector();
  }
});
window.addEventListener('resize', () => { if (state.pdfJsDocument) renderPage().catch(showError); });
