import { removeEdgeBackground } from './processing/background.js';
import { transformImageData, applyTransformPipeline } from './processing/transforms.js';
import { ImageHistory } from './processing/history.js';
import { validateImageFile } from '../signature/validate.js';

const $ = selector => document.querySelector(selector);
const canvas = $('#photo-canvas');
const context = canvas.getContext('2d', { willReadFrequently: true });
const filePicker = $('#photo-file');
const stage = $('#photo-stage');
const MAX_EDITOR_PIXELS = 8_000_000;
const HISTORY_BUDGET_BYTES = 64 * 1024 * 1024;
const state = {
  baseOriginalCanvas: null,
  originalCanvas: null,
  fileName: 'image',
  transforms: [],
  history: new ImageHistory(HISTORY_BUDGET_BYTES),
  drawing: false,
  lastPoint: null,
  activePointer: null,
  cropMode: false,
  cropDrawing: false,
  cropPointer: null,
  cropStart: null,
  cropSelection: null
};
const launchedForPdf = new URLSearchParams(location.search).get('target') === 'pdf' &&
  (window.parent !== window || Boolean(window.opener));
if (launchedForPdf) $('#add-to-pdf').classList.remove('is-hidden');

function status(message) { $('#photo-status').textContent = message; }
function imageDataFromCanvas(source) {
  return source.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, source.width, source.height);
}
function canvasFromImageData(imageData) {
  const source = document.createElement('canvas');
  source.width = imageData.width;
  source.height = imageData.height;
  source.getContext('2d', { willReadFrequently: true }).putImageData(
    new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height), 0, 0
  );
  return source;
}
function currentImage() { return imageDataFromCanvas(canvas); }
function restoreImage(imageData) {
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  context.putImageData(new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height), 0, 0);
}
function rebuildOriginalCanvas(transforms = state.transforms) {
  if (!state.baseOriginalCanvas) return;
  if (!transforms.length) {
    state.originalCanvas = state.baseOriginalCanvas;
    return;
  }
  const source = applyTransformPipeline(imageDataFromCanvas(state.baseOriginalCanvas), transforms);
  state.originalCanvas = canvasFromImageData(source);
}
function setEditorEnabled(enabled) {
  for (const id of [
    'auto-remove', 'restore-original', 'brush-mode', 'brush-mode-side', 'brush-size', 'brush-size-side', 'brush-opacity', 'brush-opacity-side',
    'draw-color', 'background-tolerance', 'background-feather', 'run-auto-remove',
    'download-photo', 'rotate-left', 'rotate-right', 'flip-horizontal',
    'flip-vertical', 'crop-mode', 'preview-background'
  ]) $('#' + id).disabled = !enabled;
  if (launchedForPdf) $('#add-to-pdf').disabled = !enabled;
  syncHistory();
}
function syncHistory() {
  $('#undo-photo').disabled = !state.history.canUndo;
  $('#redo-photo').disabled = !state.history.canRedo;
}
function updateSizeLabels() {
  $('#brush-size-value').textContent = `${$('#brush-size').value} px`;
  $('#brush-size-side-value').textContent = `${$('#brush-size').value} px`;
  $('#brush-opacity-value').textContent = `${$('#brush-opacity').value}%`;
  $('#brush-opacity-side-value').textContent = `${$('#brush-opacity').value}%`;
  $('#tolerance-value').textContent = $('#background-tolerance').value;
  $('#feather-value').textContent = $('#background-feather').value;
}
function setCanvas(imageData) {
  restoreImage(imageData);
  canvas.classList.remove('is-hidden');
  $('#empty-stage').classList.add('is-hidden');
  $('#photo-dimensions').textContent = `${imageData.width.toLocaleString()} × ${imageData.height.toLocaleString()} px`;
  $('#export-note').textContent = 'PNG export preserves transparent pixels.';
  setEditorEnabled(true);
}
function currentSnapshot() {
  return { imageData: currentImage(), transforms: state.transforms };
}
function commitHistory() {
  state.history.push(currentSnapshot());
  syncHistory();
  $('#export-note').textContent = `${state.history.snapshotCount - 1} undo step${state.history.snapshotCount === 2 ? '' : 's'} available within the history memory limit.`;
}
function restoreHistory(snapshot) {
  if (!snapshot) return;
  cancelCropMode();
  state.transforms = snapshot.transforms.map(operation => ({ ...operation }));
  rebuildOriginalCanvas();
  setCanvas(snapshot.imageData);
  syncHistory();
  status('Edit restored.');
}
function setBrushMode(value) {
  $('#brush-mode').value = value;
  $('#brush-mode-side').value = value;
}
function setPaletteColor(color) {
  $('#draw-color').value = color;
  document.querySelectorAll('[data-palette-color]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.paletteColor.toLowerCase() === color.toLowerCase()));
  });
}
function setPreviewBackground(value) {
  stage.classList.toggle('preview-light', value === 'light');
  stage.classList.toggle('preview-dark', value === 'dark');
}
function clamp(value, low, high) { return Math.min(high, Math.max(low, value)); }
function pointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: 0, y: 0 };
  return {
    x: clamp((event.clientX - rect.left) * canvas.width / rect.width, 0, canvas.width),
    y: clamp((event.clientY - rect.top) * canvas.height / rect.height, 0, canvas.height)
  };
}
function normaliseRect(start, end) {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y)
  };
}
function updateCropOverlay() {
  const overlay = $('#crop-selection');
  const selection = state.cropSelection;
  if (!selection || !canvas.width || !canvas.height) {
    overlay.hidden = true;
    return;
  }
  const canvasRect = canvas.getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  overlay.hidden = false;
  overlay.style.left = `${canvasRect.left - stageRect.left + stage.scrollLeft + selection.x / canvas.width * canvasRect.width}px`;
  overlay.style.top = `${canvasRect.top - stageRect.top + stage.scrollTop + selection.y / canvas.height * canvasRect.height}px`;
  overlay.style.width = `${selection.width / canvas.width * canvasRect.width}px`;
  overlay.style.height = `${selection.height / canvas.height * canvasRect.height}px`;
}
function cancelCropMode() {
  state.cropMode = false;
  state.cropDrawing = false;
  state.cropPointer = null;
  state.cropStart = null;
  state.cropSelection = null;
  stage.classList.remove('is-cropping');
  $('#crop-mode').setAttribute('aria-pressed', 'false');
  $('#crop-selection').hidden = true;
  $('#apply-crop').disabled = true;
  $('#cancel-crop').disabled = true;
  $('#cancel-crop').classList.add('is-hidden');
}
function startCropMode() {
  if (!canvas.width) return;
  if (state.cropMode) { cancelCropMode(); status('Crop selection cancelled.'); return; }
  state.cropMode = true;
  state.cropSelection = null;
  stage.classList.add('is-cropping');
  $('#crop-mode').setAttribute('aria-pressed', 'true');
  $('#apply-crop').disabled = true;
  $('#cancel-crop').disabled = false;
  $('#cancel-crop').classList.remove('is-hidden');
  status('Drag across the image to select the crop area.');
}
function finishCropSelection(event) {
  if (!state.cropDrawing || (event && event.pointerId !== state.cropPointer)) return;
  state.cropDrawing = false;
  state.cropPointer = null;
  const selection = state.cropSelection;
  $('#apply-crop').disabled = !selection || selection.width < 2 || selection.height < 2;
  status($('#apply-crop').disabled ? 'Select a larger crop area.' : 'Crop area selected. Apply crop or cancel.');
}
function applyTransform(operation, description) {
  if (!canvas.width) return;
  try {
    const nextImage = transformImageData(currentImage(), operation);
    const nextTransforms = [...state.transforms, operation];
    const source = applyTransformPipeline(imageDataFromCanvas(state.baseOriginalCanvas), nextTransforms);
    const nextOriginalCanvas = canvasFromImageData(source);
    cancelCropMode();
    state.transforms = nextTransforms;
    state.originalCanvas = nextOriginalCanvas;
    setCanvas(nextImage);
    commitHistory();
    status(`${description} applied. Undo is available.`);
  } catch (error) {
    status(error.message || 'The image transform could not be applied.');
  }
}
function applyCrop() {
  if (!state.cropSelection || $('#apply-crop').disabled) return;
  const selection = state.cropSelection;
  const x = clamp(Math.floor(selection.x), 0, canvas.width - 1);
  const y = clamp(Math.floor(selection.y), 0, canvas.height - 1);
  const right = clamp(Math.ceil(selection.x + selection.width), x + 1, canvas.width);
  const bottom = clamp(Math.ceil(selection.y + selection.height), y + 1, canvas.height);
  applyTransform({ type: 'crop', x, y, width: right - x, height: bottom - y }, 'Crop');
}
function applyAutomaticRemoval() {
  if (!state.originalCanvas) return;
  try {
    const result = removeEdgeBackground(imageDataFromCanvas(state.originalCanvas), {
      tolerance: Number($('#background-tolerance').value),
      feather: Number($('#background-feather').value)
    });
    setCanvas(result);
    commitHistory();
    const [red, green, blue] = result.edgeColor.map(value => Math.round(value));
    status(`Background removed using edge-colour detection · RGB ${red}, ${green}, ${blue}. Refine the result with the brush.`);
  } catch (error) {
    status(error.message || 'Background removal failed.');
  }
}
function resetImage() {
  if (!state.baseOriginalCanvas) return;
  cancelCropMode();
  state.transforms = [];
  state.originalCanvas = state.baseOriginalCanvas;
  const original = imageDataFromCanvas(state.baseOriginalCanvas);
  setCanvas(original);
  commitHistory();
  status('Original image restored. All transforms and background edits were reset.');
}
function paintSegment(from, to) {
  const mode = $('#brush-mode').value;
  const radius = Math.max(1, Number($('#brush-size').value) / 2);
  const opacity = Number($('#brush-opacity').value) / 100;
  context.save();
  context.globalAlpha = opacity;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = radius * 2;

  if (mode === 'restore') {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius * 0.45)));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      const left = Math.max(0, Math.floor(x - radius));
      const top = Math.max(0, Math.floor(y - radius));
      const right = Math.min(canvas.width, Math.ceil(x + radius));
      const bottom = Math.min(canvas.height, Math.ceil(y + radius));
      context.save();
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.clip();
      context.drawImage(state.originalCanvas, left, top, right - left, bottom - top, left, top, right - left, bottom - top);
      context.restore();
    }
  } else {
    if (mode === 'erase') {
      context.globalCompositeOperation = 'destination-out';
      context.strokeStyle = '#000';
    } else {
      context.globalCompositeOperation = 'source-over';
      context.strokeStyle = $('#draw-color').value;
    }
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
  }
  context.restore();
}
function finishStroke(event) {
  if (!state.drawing || (event && event.pointerId !== state.activePointer)) return;
  state.drawing = false;
  state.lastPoint = null;
  state.activePointer = null;
  commitHistory();
  status(`${$('#brush-mode').selectedOptions[0].textContent} edit applied.`);
}

$('#choose-photo').addEventListener('click', () => filePicker.click());
$('#convert-another').addEventListener('click', () => filePicker.click());
$('#reload-tool').addEventListener('click', () => location.reload());
$('#empty-choose').addEventListener('click', () => filePicker.click());
filePicker.addEventListener('change', () => loadImage(filePicker.files?.[0]));
stage.addEventListener('dragover', event => { event.preventDefault(); stage.classList.add('dragging'); });
stage.addEventListener('dragleave', () => stage.classList.remove('dragging'));
stage.addEventListener('drop', event => {
  event.preventDefault();
  stage.classList.remove('dragging');
  loadImage(event.dataTransfer.files?.[0]);
});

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

    state.baseOriginalCanvas = sourceCanvas;
    state.originalCanvas = sourceCanvas;
    state.transforms = [];
    state.fileName = (file.name || 'image').replace(/\.[^.]+$/, '') || 'image';
    setCanvas(imageDataFromCanvas(sourceCanvas));
    state.history.reset(currentSnapshot());
    updateSizeLabels();
    status('Image loaded. Removing the edge-connected background…');
    applyAutomaticRemoval();
  } catch (error) {
    status(error.message || 'The image could not be opened.');
    $('#export-note').textContent = error.message || 'The image could not be opened.';
  } finally {
    filePicker.value = '';
  }
}

$('#auto-remove').addEventListener('click', applyAutomaticRemoval);
$('#run-auto-remove').addEventListener('click', applyAutomaticRemoval);
$('#restore-original').addEventListener('click', resetImage);
['background-tolerance', 'background-feather'].forEach(id => {
  $('#' + id).addEventListener('input', updateSizeLabels);
});
function syncBrushSize(value) {
  $('#brush-size').value = value;
  $('#brush-size-side').value = value;
  updateSizeLabels();
}
function syncBrushOpacity(value) {
  $('#brush-opacity').value = value;
  $('#brush-opacity-side').value = value;
  updateSizeLabels();
}
$('#brush-size').addEventListener('input', event => syncBrushSize(event.target.value));
$('#brush-size-side').addEventListener('input', event => syncBrushSize(event.target.value));
$('#brush-opacity').addEventListener('input', event => syncBrushOpacity(event.target.value));
$('#brush-opacity-side').addEventListener('input', event => syncBrushOpacity(event.target.value));
$('#brush-mode').addEventListener('change', event => setBrushMode(event.target.value));
$('#brush-mode-side').addEventListener('change', event => setBrushMode(event.target.value));
$('#draw-color').addEventListener('input', event => {
  document.querySelectorAll('[data-palette-color]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.paletteColor.toLowerCase() === event.target.value.toLowerCase())));
});
document.querySelectorAll('[data-palette-color]').forEach(button => {
  button.addEventListener('click', () => setPaletteColor(button.dataset.paletteColor));
});
$('#preview-background').addEventListener('change', event => setPreviewBackground(event.target.value));
$('#rotate-left').addEventListener('click', () => applyTransform({ type: 'rotate', degrees: 270 }, 'Rotate left'));
$('#rotate-right').addEventListener('click', () => applyTransform({ type: 'rotate', degrees: 90 }, 'Rotate right'));
$('#flip-horizontal').addEventListener('click', () => applyTransform({ type: 'flip', axis: 'horizontal' }, 'Horizontal flip'));
$('#flip-vertical').addEventListener('click', () => applyTransform({ type: 'flip', axis: 'vertical' }, 'Vertical flip'));
$('#crop-mode').addEventListener('click', startCropMode);
$('#apply-crop').addEventListener('click', applyCrop);
$('#cancel-crop').addEventListener('click', () => {
  cancelCropMode();
  status('Crop selection cancelled.');
});

canvas.addEventListener('pointerdown', event => {
  if (!canvas.width) return;
  if (state.cropMode) {
    event.preventDefault();
    state.cropDrawing = true;
    state.cropPointer = event.pointerId;
    state.cropStart = pointFromEvent(event);
    state.cropSelection = normaliseRect(state.cropStart, state.cropStart);
    canvas.setPointerCapture(event.pointerId);
    updateCropOverlay();
    return;
  }
  if (state.drawing) return;
  event.preventDefault();
  state.drawing = true;
  state.activePointer = event.pointerId;
  state.lastPoint = pointFromEvent(event);
  canvas.setPointerCapture(event.pointerId);
  paintSegment(state.lastPoint, state.lastPoint);
});
canvas.addEventListener('pointermove', event => {
  if (state.cropDrawing && event.pointerId === state.cropPointer) {
    event.preventDefault();
    state.cropSelection = normaliseRect(state.cropStart, pointFromEvent(event));
    updateCropOverlay();
    return;
  }
  if (!state.drawing || event.pointerId !== state.activePointer) return;
  event.preventDefault();
  const point = pointFromEvent(event);
  paintSegment(state.lastPoint, point);
  state.lastPoint = point;
});
canvas.addEventListener('pointerup', event => {
  if (state.cropDrawing && event.pointerId === state.cropPointer) finishCropSelection(event);
  else finishStroke(event);
});
canvas.addEventListener('pointercancel', event => {
  if (state.cropDrawing && event.pointerId === state.cropPointer) cancelCropMode();
  else finishStroke(event);
});
canvas.addEventListener('lostpointercapture', event => {
  if (state.cropDrawing && event.pointerId === state.cropPointer) cancelCropMode();
  else finishStroke(event);
});

$('#undo-photo').addEventListener('click', () => restoreHistory(state.history.undo()));
$('#redo-photo').addEventListener('click', () => restoreHistory(state.history.redo()));

function canvasBlob() {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG could not be created.')), 'image/png'));
}
async function exportPng() {
  if (!canvas.width) return null;
  return canvasBlob();
}
$('#download-photo').addEventListener('click', async () => {
  try {
    const blob = await exportPng();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${state.fileName}-transparent.png`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    status(`Transparent PNG exported · ${(blob.size / 1024).toFixed(0)} KB`);
  } catch (error) {
    status(error.message || 'PNG export failed.');
  }
});

$('#add-to-pdf').addEventListener('click', async () => {
  if (!launchedForPdf) {
    status('Open this editor from PDF Editor to send the image there.');
    return;
  }
  const target = window.parent !== window ? window.parent : window.opener;
  if (!target || target.closed) {
    status('The PDF Editor is no longer available.');
    return;
  }
  try {
    const blob = await exportPng();
    if (!blob) return;
    target.postMessage({ type: 'signstudio:photo-ready', blob, fileName: `${state.fileName}-transparent.png` }, location.origin);
    status('Edited PNG sent to the PDF Editor.');
  } catch (error) {
    status(error.message || 'The image could not be sent to the PDF Editor.');
  }
});

setEditorEnabled(false);
updateSizeLabels();
