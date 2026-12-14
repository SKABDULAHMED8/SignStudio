import '../styles/app.css';
import { WorkerClient } from './platform/worker-client.js';
import { decodeImageFile, savePng } from './platform/file-io.js';
import { encodePng } from './signature/export-png.js';
import { DEFAULT_PROCESSING_SETTINGS } from './signature/processing/constants.js';
import { validateImageFile } from './signature/validate.js';

const $ = selector => document.querySelector(selector);
const toast = message => {
  const element = $('#toast-region');
  element.textContent = message;
  element.classList.add('visible');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('visible'), 3800);
};

let source = null;
let result = null;
let worker = null;

function clearImagePreview() {
  const canvas = $('#result-canvas');
  canvas.width = 0;
  canvas.height = 0;
  $('#preview-empty').classList.remove('is-hidden');
  $('#image-dimensions').textContent = 'No result yet';
  $('#image-status').textContent = 'Ready for an image';
  $('#source-name').textContent = '';
  $('#image-work').classList.add('is-hidden');
  $('#image-drop').classList.remove('is-hidden');
  $('#process-image').disabled = true;
  $('#download-png').disabled = true; $('#use-in-pdf').disabled = true;
  $('#image-picker').value = '';
}

function releaseImage() {
  worker?.terminate();
  worker = null;
  if (source?.previewUrl) URL.revokeObjectURL(source.previewUrl);
  source = null;
  result = null;
  clearImagePreview();
}

// Hash routes: #home and #cleaner are views on this page; #pdf opens the PDF editor page.
// Each view change is a real history entry, so the browser Back button works.
const VIEWS = ['home', 'cleaner'];
let currentView = null;

function showView(name) {
  document.querySelectorAll('[data-panel]').forEach(panel => {
    panel.classList.toggle('active', panel.dataset.panel === name);
  });
  document.querySelectorAll('[data-view]').forEach(link => {
    const active = link.dataset.view === name;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (name !== 'cleaner') releaseImage();
  if (currentView !== null && currentView !== name) window.scrollTo(0, 0);
  currentView = name;
}

function route() {
  const name = decodeURIComponent(location.hash.slice(1));
  if (name === 'pdf') {
    location.replace('pdf-editor.html');
    return;
  }
  showView(VIEWS.includes(name) ? name : 'home');
}

// The skip link moves focus to the main content without changing the current view.
document.querySelector('.skip-link')?.addEventListener('click', event => {
  event.preventDefault();
  document.getElementById('main-content').focus();
});

window.addEventListener('hashchange', route);
route();

const imagePicker = $('#image-picker');
const imageDrop = $('#image-drop');
$('#choose-image').addEventListener('click', () => imagePicker.click());
$('#replace-image').addEventListener('click', () => imagePicker.click());
imagePicker.addEventListener('change', () => loadImage(imagePicker.files?.[0]));
imageDrop.addEventListener('dragover', event => {
  event.preventDefault();
  imageDrop.classList.add('dragging');
});
imageDrop.addEventListener('dragleave', () => imageDrop.classList.remove('dragging'));
imageDrop.addEventListener('drop', event => {
  event.preventDefault();
  imageDrop.classList.remove('dragging');
  loadImage(event.dataTransfer.files?.[0]);
});

async function loadImage(file) {
  if (!file) return;
  try {
    const check = validateImageFile(file);
    if (!check.valid) throw new TypeError(check.message);
    releaseImage();
    source = await decodeImageFile(file);
    $('#source-name').textContent = file.name;
    $('#image-drop').classList.add('is-hidden');
    $('#image-work').classList.remove('is-hidden');
    $('#process-image').disabled = false;
    await processImage();
  } catch (error) {
    toast(error.message || 'Image could not be opened.');
  } finally {
    imagePicker.value = '';
  }
}

function processingSettings() {
  return {
    ...DEFAULT_PROCESSING_SETTINGS,
    ink: $('#ink').value,
    sensitivity: Number($('#threshold').value) / 100,
    lightingStrength: Number($('#shadow').value) / 100,
    noiseRemoval: Number($('#noise').value) / 100,
    cropMargin: Number($('#margin').value),
    outputSize: $('#output-size').value === 'original' ? 'original' : Number($('#output-size').value)
  };
}

async function processImage() {
  if (!source) return;
  $('#process-image').disabled = true;
  $('#download-png').disabled = true; $('#use-in-pdf').disabled = true;
  $('#image-status').textContent = 'Processing image…';
  try {
    worker?.terminate();
    worker = new WorkerClient();
    const output = await worker.process(source.imageData, processingSettings());
    result = output.image;
    const canvas = $('#result-canvas');
    canvas.width = result.width;
    canvas.height = result.height;
    canvas.getContext('2d').putImageData(
      new ImageData(new Uint8ClampedArray(result.data), result.width, result.height),
      0,
      0
    );
    $('#preview-empty').classList.add('is-hidden');
    $('#image-dimensions').textContent = result.width + ' × ' + result.height + ' px · transparent PNG';
    $('#image-status').textContent = 'Processing complete. Review the result.';
    $('#download-png').disabled = false; $('#use-in-pdf').disabled = false;
  } catch (error) {
    result = null;
    $('#image-status').textContent = error.message || 'Processing failed.';
    toast(error.message || 'Image processing failed.');
  } finally {
    worker?.terminate();
    worker = null;
    $('#process-image').disabled = false;
  }
}

// Labels follow the slider while it moves ('input'); the image is reprocessed once the
// value is committed ('change'), so dragging does not start a new job on every step.
function updateSliderLabels() {
  ['threshold', 'shadow', 'noise'].forEach(key => {
    $('#' + key + '-value').textContent = $('#' + key).value + '%';
  });
  $('#margin-value').textContent = $('#margin').value + ' px';
}
['threshold', 'shadow', 'noise', 'margin'].forEach(id => {
  $('#' + id).addEventListener('input', updateSliderLabels);
});
['threshold', 'shadow', 'noise', 'margin', 'ink', 'output-size'].forEach(id => {
  $('#' + id).addEventListener('change', () => {
    updateSliderLabels();
    if (source) processImage();
  });
});

$('#download-png').addEventListener('click', async () => {
  if (!result) return;
  try {
    // savePng reports what happened: saved, downloaded or cancelled by the user.
    const outcome = await savePng(result);
    toast(outcome.message);
  } catch (error) {
    toast(error.message || 'PNG export failed.');
  }
});

document.querySelectorAll('[data-bg]').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-bg]').forEach(item => item.classList.toggle('selected', item === button));
    $('#preview-area').className = 'preview-area ' + (button.dataset.bg === 'checker' ? 'checker' : button.dataset.bg);
  });
});

$('#clear-image').addEventListener('click', releaseImage);
$('#convert-another').addEventListener('click', () => { releaseImage(); imagePicker.click(); });
$('#reload-tool').addEventListener('click', () => location.reload());
// Opened inside the PDF Editor: offer to send the cleaned signature back instead of leaving the tab.
const launchedForPdf = new URLSearchParams(location.search).get('target') === 'pdf' && window.parent !== window;
if (launchedForPdf) $('#use-in-pdf').classList.remove('is-hidden');
$('#use-in-pdf').addEventListener('click', async () => {
  try {
    if (!result) return;
    const blob = await encodePng(result);
    window.parent.postMessage({ type: 'signstudio:signature-ready', blob, fileName: 'signature.png' }, location.origin);
    $('#image-status').textContent = 'Signature sent to the PDF Editor.';
  } catch (error) { $('#image-status').textContent = error.message || 'The signature could not be sent.'; }
});

window.addEventListener('pagehide', releaseImage);
