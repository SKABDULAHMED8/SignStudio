// Plain-language PDF error messages (src/pdf/errors.js).
// Messages tell the user what happened and what to do, without technical terms.
import test from 'node:test';
import assert from 'node:assert/strict';

const load = () => import('../../src/pdf/errors.js');
const TECHNICAL = /exception|undefined|typeerror|stack|cannot read properties|NaN/i;
const MB = 1024 * 1024;
const named = (name, message = 'raw library text') => Object.assign(new Error(message), { name });

test('pdf errors: a file that is not a PDF is rejected', async () => {
  const { checkPdfFile } = await load();
  assert.throws(() => checkPdfFile({ name: 'notes.txt', type: 'text/plain', size: 10 }), error => {
    assert.equal(error.userFacing, true);
    assert.equal(error.message, 'Choose a PDF document.');
    return true;
  });
});

test('pdf errors: a PDF is recognised by MIME type or by the .pdf extension', async () => {
  const { checkPdfFile } = await load();
  assert.doesNotThrow(() => checkPdfFile({ name: 'a.bin', type: 'application/pdf', size: 10 }));
  assert.doesNotThrow(() => checkPdfFile({ name: 'Form.PDF', type: '', size: 10 }));
});

test('pdf errors: an empty PDF says it is empty', async () => {
  const { checkPdfFile } = await load();
  assert.throws(() => checkPdfFile({ name: 'a.pdf', type: 'application/pdf', size: 0 }), {
    message: 'This PDF is empty. Choose another copy of the document.'
  });
});

test('pdf errors: PDFs below 60 MB and up to the 99 MB cap are accepted', async () => {
  const { checkPdfFile, PDF_MAX_BYTES } = await load();
  assert.equal(PDF_MAX_BYTES, 99 * MB);
  for (const size of [1 * MB, 59 * MB, 60 * MB, 98 * MB, 99 * MB]) {
    assert.doesNotThrow(() => checkPdfFile({ name: 'a.pdf', type: 'application/pdf', size }), `${size / MB} MB should be accepted`);
  }
});

test('pdf errors: a PDF above 99 MB states the actual size and the hard limit', async () => {
  const { checkPdfFile } = await load();
  assert.throws(() => checkPdfFile({ name: 'a.pdf', type: 'application/pdf', size: 100 * MB }), {
    message: 'This PDF is 100 MB. The editor opens PDFs up to 99 MB.'
  });
});

test('pdf errors: open failures are explained by cause, never with the raw text', async () => {
  const { describeOpenError } = await load();
  const password = describeOpenError(named('PasswordException'));
  const damaged = describeOpenError(named('InvalidPDFException'));
  const unreadable = describeOpenError(named('NotReadableError'));
  const other = describeOpenError(new TypeError("Cannot read properties of undefined (reading 'x')"));
  assert.match(password, /password-protected/);
  assert.equal(damaged, 'This PDF could not be opened. It may be damaged or use an unsupported feature.');
  assert.equal(unreadable, 'This file could not be read. It may have been moved or changed. Choose it again.');
  assert.equal(other, damaged);
  for (const message of [password, damaged, unreadable, other]) assert.doesNotMatch(message, TECHNICAL, message);
});

test('pdf errors: a message already written for users is passed through unchanged', async () => {
  const { describeOpenError, userError } = await load();
  assert.equal(describeOpenError(userError('Choose a PDF document.')), 'Choose a PDF document.');
});

test('pdf errors: a PDF that displays but cannot be edited explains the restriction', async () => {
  const { EDIT_RESTRICTED_MESSAGE } = await load();
  assert.match(EDIT_RESTRICTED_MESSAGE, /cannot be edited safely/);
});

test('pdf errors: export failures never show raw library messages', async () => {
  const { describeExportError, userError } = await load();
  assert.equal(
    describeExportError(new TypeError("Cannot read properties of undefined (reading 'x')")),
    'The edited PDF could not be exported. Your original document is unchanged. Please try again.'
  );
  assert.equal(describeExportError(userError('An inserted image could not be encoded.')), 'An inserted image could not be encoded.');
});
