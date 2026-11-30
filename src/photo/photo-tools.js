import { removeEdgeBackground } from './processing/background.js';
import { validateImageFile } from '../signature/validate.js';

const $ = selector => document.querySelector(selector);
const canvas = $('#photo-canvas');
const context = canvas.getContext('2d', { willReadFrequently: true });
const filePicker = $('#photo-file');
const stage = $('#photo-stage');
const MAX_EDITOR_PIXELS = 8_000_000;
const MAX_HISTORY = 4;
const state = { originalCanvas: null, originalData: null, fileName: 'image', undo: [], redo: [], drawing: false, lastPoint: null, activePointer: null };
const launchedForPdf = new URLSearchParams(location.search).get('target') === 'pdf' && Boolean(window.opener);
if (launchedForPdf) $('#add-to-pdf').classList.remove('is-hidden');

function status(message) { $('#photo-status').textContent = message; }
function setEditorEnabled(enabled) {
  for (const id of ['auto-remove','restore-original','undo-photo','redo-photo','brush-mode','brush-mode-side','brush-size','draw-color','background-tolerance','background-feather','run-auto-remove','download-photo']) $('#'+id).disabled = !enabled;
  if (launchedForPdf) $('#add-to-pdf').disabled = !enabled;
}
function syncHistory() {
  $('#undo-photo').disabled = !canvas.width || state.undo.length === 0;
  $('#redo-photo').disabled = !canvas.width || state.redo.length === 0;
}
function syncBrushMode(value) {
  $('#brush-mode').value = value;
  $('#brush-mode-side').value = value;
}
function currentImage() { return context.getImageData(0, 0, canvas.width, canvas.height); }
function restoreImage(imageData) { context.putImageData(imageData, 0, 0); }
function recordUndo() {
  if (!canvas.width) return;
  state.undo.push(currentImage());
  if (state.undo.length > MAX_HISTORY) state.undo.shift();
  state.redo.length = 0;
  syncHistory();
}
function updateSizeLabels() {
  $('#brush-size-value').textContent = `${$('#brush-size').value} px`;
  $('#tolerance-value').textContent = $('#background-tolerance').value;
  $('#feather-value').textContent = $('#background-feather').value;
}
function setCanvas(imageData) {
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  restoreImage(imageData);
  canvas.classList.remove('is-hidden');
  $('#empty-stage').classList.add('is-hidden');
  $('#photo-dimensions').textContent = `${imageData.width.toLocaleString()} × ${imageData.height.toLocaleString()} px`;
  $('#export-note').textContent = 'PNG export preserves transparency.';
  setEditorEnabled(true);
  syncHistory();
}
function setHistoryLabel() {
  syncHistory();
  $('#export-note').textContent = state.undo.length ? `${state.undo.length} undo step${state.undo.length === 1 ? '' : 's'} available.` : 'PNG export preserves transparency.';
}

async function loadImage(file) {
  if (!file) return;
  try {
    const check = validateImageFile(file);
    if (!check.valid) throw new TypeError(check.message);
    const bitmap = await createImageBitmap(file);
    if (bitmap.width * bitmap.height > MAX_EDITOR_PIXELS) {
      bitmap.close?.();
      throw new RangeError('This image is too detailed for the local photo editor. Choose an image up to 8 megapixels.');
    }
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = bitmap.width;
    sourceCanvas.height = bitmap.height;
    sourceCanvas.getContext('2d', { willReadFrequently: true }).drawImage(bitmap, 0, 0);
    bitmap.close?.();
    state.originalCanvas = sourceCanvas;
    state.originalData = sourceCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    state.fileName = (file.name || 'image').replace(/\.[^.]+$/, '') || 'image';
    state.undo.length = 0;
    state.redo.length = 0;
    setCanvas(state.originalData);
    status('Image loaded. Removing the edge background…');
    applyAutomaticRemoval(true);
  } catch (error) {
    status(error.message || 'The image could not be opened.');
    $('#export-note').textContent = error.message || 'The image could not be opened.';
  } finally {
    filePicker.value = '';
  }
}

function applyAutomaticRemoval(record = true) {
  if (!state.originalData) return;
  if (record) recordUndo();
  try {
    const result = removeEdgeBackground(state.originalData, {
      tolerance: Number($('#background-tolerance').value),
      feather: Number($('#background-feather').value)
    });
    restoreImage(result);
    const [r, g, b] = result.edgeColor.map(value => Math.round(value));
    status(`Background removed · edge colour RGB ${r}, ${g}, ${b}. Refine with the brush.`);
    setHistoryLabel();
  } catch (error) {
    status(error.message || 'Background removal failed.');
    $('#export-note').textContent = error.message || 'Background removal failed.';
  }
}

$('#choose-photo').addEventListener('click', () => filePicker.click());
$('#empty-choose').addEventListener('click', () => filePicker.click());
filePicker.addEventListener('change', () => loadImage(filePicker.files?.[0]));
stage.addEventListener('dragover', event => { event.preventDefault(); stage.classList.add('dragging'); });
stage.addEventListener('dragleave', () => stage.classList.remove('dragging'));
stage.addEventListener('drop', event => {
  event.preventDefault(); stage.classList.remove('dragging');
  loadImage(event.dataTransfer.files?.[0]);
});
$('#auto-remove').addEventListener('click', () => applyAutomaticRemoval(true));
$('#run-auto-remove').addEventListener('click', () => applyAutomaticRemoval(true));
$('#restore-original').addEventListener('click', () => {
  if (!state.originalData) return;
  recordUndo(); restoreImage(state.originalData); status('Original image restored.'); setHistoryLabel();
});
$('#background-tolerance').addEventListener('input', updateSizeLabels);
$('#background-feather').addEventListener('input', updateSizeLabels);
$('#brush-size').addEventListener('input', updateSizeLabels);
$('#brush-mode').addEventListener('change', event => syncBrushMode(event.target.value));
$('#brush-mode-side').addEventListener('change', event => syncBrushMode(event.target.value));

function pointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: clamp((event.clientX - rect.left) * canvas.width / rect.width, 0, canvas.width), y: clamp((event.clientY - rect.top) * canvas.height / rect.height, 0, canvas.height) };
}
function clamp(value, low, high) { return Math.min(high, Math.max(low, value)); }
function paintSegment(from, to) {
  const mode = $('#brush-mode').value;
  const radius = Math.max(1, Number($('#brush-size').value) / 2);
  if (mode === 'restore') {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius * 0.45)));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps, x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t;
      const left = Math.max(0, Math.floor(x - radius));
      const top = Math.max(0, Math.floor(y - radius));
      const right = Math.min(canvas.width, Math.ceil(x + radius));
      const bottom = Math.min(canvas.height, Math.ceil(y + radius));
      context.save(); context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2); context.clip();
      context.drawImage(state.originalCanvas, left, top, right - left, bottom - top, left, top, right - left, bottom - top);
      context.restore();
    }
    return;
  }
  context.save();
  context.lineCap = 'round'; context.lineJoin = 'round'; context.lineWidth = radius * 2;
  if (mode === 'erase') { context.globalCompositeOperation = 'destination-out'; context.strokeStyle = '#000'; }
  else { context.globalCompositeOperation = 'source-over'; context.strokeStyle = $('#draw-color').value; }
  context.beginPath();
  if (Math.abs(to.x - from.x) + Math.abs(to.y - from.y) < 0.01) {
    context.arc(from.x, from.y, radius, 0, Math.PI * 2);
    context.fillStyle = context.strokeStyle;
    context.fill();
  } else {
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
  }
  context.restore();
}
canvas.addEventListener('pointerdown', event => {
  if (!canvas.width || state.drawing) return;
  event.preventDefault(); recordUndo(); state.drawing = true; state.activePointer = event.pointerId;
  state.lastPoint = pointFromEvent(event); canvas.setPointerCapture(event.pointerId);
  paintSegment(state.lastPoint, state.lastPoint);
});
canvas.addEventListener('pointermove', event => {
  if (!state.drawing || event.pointerId !== state.activePointer) return;
  event.preventDefault(); const point = pointFromEvent(event); paintSegment(state.lastPoint, point); state.lastPoint = point;
});
function finishStroke(event) {
  if (!state.drawing || (event && event.pointerId !== state.activePointer)) return;
  state.drawing = false; state.lastPoint = null; state.activePointer = null;
  status(`${$('#brush-mode').selectedOptions[0].textContent} edit applied.`); setHistoryLabel();
}
canvas.addEventListener('pointerup', finishStroke);
canvas.addEventListener('pointercancel', finishStroke);
canvas.addEventListener('lostpointercapture', finishStroke);

$('#undo-photo').addEventListener('click', () => {
  if (!state.undo.length) return;
  state.redo.push(currentImage()); restoreImage(state.undo.pop()); syncHistory(); status('Last edit undone.');
});
$('#redo-photo').addEventListener('click', () => {
  if (!state.redo.length) return;
  state.undo.push(currentImage()); if (state.undo.length > MAX_HISTORY) state.undo.shift();
  restoreImage(state.redo.pop()); syncHistory(); status('Edit restored.');
});
function canvasBlob() {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG could not be created.')), 'image/png'));
}
async function exportPng() {
  if (!canvas.width) return null;
  const blob = await canvasBlob();
  return blob;
}
$('#download-photo').addEventListener('click', async () => {
  try {
    const blob = await exportPng(); if (!blob) return;
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `${state.fileName}-transparent.png`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    status(`Transparent PNG exported · ${(blob.size / 1024).toFixed(0)} KB`);
  } catch (error) { status(error.message || 'PNG export failed.'); }
});
$('#add-to-pdf').addEventListener('click', async () => {
  if (!launchedForPdf || !window.opener || window.opener.closed) {
    status('Open this tool from the PDF editor to send the image directly.'); return;
  }
  try {
    const blob = await exportPng(); if (!blob) return;
    window.opener.postMessage({ type: 'signstudio:photo-ready', blob, fileName: `${state.fileName}-transparent.png` }, location.origin);
    status('Image sent to the PDF editor. Switch back to that tab to position it.');
  } catch (error) { status(error.message || 'The image could not be sent to the PDF editor.'); }
});

setEditorEnabled(false);
updateSizeLabels();
