// PDF open errors in the editor: each failure gives a plain-language message, never a raw
// technical error, and leaves the editor in a correct, usable state.
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { mkdtemp, rm, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPdf, openEditor } from './fixtures.js';

const fixturePath = name => new URL(`../fixtures/${name}`, import.meta.url);
const TECHNICAL = /exception|undefined|typeerror|stack|NotReadableError|InvalidPDF/i;
const toast = page => page.locator('#toast');
const status = page => page.locator('#document-status');

async function choose(page, file) {
  await page.locator('#pdf-file').setInputFiles(file);
}

async function expectUploadScreen(page) {
  await expect(page.locator('#upload-screen')).toBeVisible();
  await expect(page.locator('#workspace')).toBeHidden();
  await expect(status(page)).toHaveText('No document open');
}

test.beforeEach(async ({ page }) => {
  await page.goto('pdf-editor.html');
});

test('a password-protected PDF explains that it needs a password', async ({ page }) => {
  await choose(page, { name: 'locked.pdf', mimeType: 'application/pdf', buffer: await readFile(fixturePath('password-protected.pdf')) });
  await expect(toast(page)).toContainText(/password-protected/i);
  await expect(toast(page)).not.toContainText(TECHNICAL);
  await expectUploadScreen(page);
});

test('a PDF protected against changes explains why it cannot be edited', async ({ page }) => {
  await choose(page, { name: 'restricted.pdf', mimeType: 'application/pdf', buffer: await readFile(fixturePath('edit-restricted.pdf')) });
  await expect(toast(page)).toContainText(/cannot be edited safely/i);
  await expect(toast(page)).not.toContainText(TECHNICAL);
  await expectUploadScreen(page);
});

test('an empty PDF says it is empty', async ({ page }) => {
  await choose(page, { name: 'empty.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) });
  await expect(toast(page)).toHaveText('This PDF is empty. Choose another copy of the document.');
  await expectUploadScreen(page);
});

test('a PDF over 99 MB states its size and the 99 MB limit', async ({ page }) => {
  const directory = await mkdtemp(join(tmpdir(), 'signstudio-large-pdf-'));
  const filePath = join(directory, 'large.pdf');
  try {
    await writeFile(filePath, '%PDF-1.7\n');
    await truncate(filePath, 100 * 1024 * 1024);
    await page.locator('#pdf-file').setInputFiles(filePath);
    await expect(toast(page)).toHaveText('This PDF is 100 MB. The editor opens PDFs up to 99 MB.');
    await expectUploadScreen(page);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('a failed open keeps the document that is already open, with its status', async ({ page }) => {
  await openEditor(page, await createPdf(), 'first.pdf');
  await expect(page.locator('#document-name')).toHaveText('first.pdf');
  const openStatus = await status(page).textContent();
  expect(openStatus).toMatch(/pages · Unsaved work in this tab/);
  await choose(page, { name: 'corrupt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 not really a pdf') });
  await expect(toast(page)).toContainText(/could not be opened/i);
  await expect(page.locator('#workspace')).toBeVisible();
  await expect(page.locator('#document-name')).toHaveText('first.pdf');
  await expect(status(page)).toHaveText(openStatus);
  await expect(page.getByRole('button', { name: 'Export PDF' })).toBeEnabled();
});

// Drops a file on the upload zone the way a browser does, with a real DataTransfer.
async function dropFile(page, { name, text }) {
  await page.evaluate(({ name, text }) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([text], name, { type: 'application/pdf' }));
    document.querySelector('#pdf-drop-zone').dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }));
  }, { name, text });
}

test('a failed drag-and-drop open resets the status instead of leaving "Opening PDF…"', async ({ page }) => {
  await dropFile(page, { name: 'dropped.pdf', text: '%PDF-1.7 broken' });
  await expect(toast(page)).toContainText(/could not be opened/i);
  await expectUploadScreen(page);
});

test('a file that cannot be read gives a plain message, not the browser error', async ({ page }) => {
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      if (this.name === 'unreadable.pdf') return Promise.reject(new DOMException('The requested file could not be read', 'NotReadableError'));
      return original.call(this);
    };
  });
  await dropFile(page, { name: 'unreadable.pdf', text: '%PDF-1.7' });
  await expect(toast(page)).toHaveText('This file could not be read. It may have been moved or changed. Choose it again.');
  await expectUploadScreen(page);
});
