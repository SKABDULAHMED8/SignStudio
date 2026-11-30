// Plain-language error messages for the PDF editor.
//
// Errors the app writes for people are marked `userFacing` and shown as they are.
// Anything else (a library or browser error) is translated by cause, so users never
// see raw technical text such as stack traces or exception names.

export const PDF_MAX_BYTES = 99 * 1024 * 1024;

export const NOT_PDF_MESSAGE = 'Choose a PDF document.';
export const EMPTY_PDF_MESSAGE = 'This PDF is empty. Choose another copy of the document.';
export const LOCKED_PDF_MESSAGE = 'This PDF is password-protected. Password-protected PDF support is not available in this editor yet.';
export const DAMAGED_MESSAGE = 'This PDF could not be opened. It may be damaged or use an unsupported feature.';
export const UNREADABLE_MESSAGE = 'This file could not be read. It may have been moved or changed. Choose it again.';
export const EDIT_RESTRICTED_MESSAGE = 'This PDF can be displayed, but its structure cannot be edited safely. Try exporting an unencrypted copy.';
export const EXPORT_FAILED_MESSAGE = 'The edited PDF could not be exported. Your original document is unchanged. Please try again.';

/** An error whose message is written for people and can be shown as it is. */
export function userError(message, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.userFacing = true;
  return error;
}

const megabytes = bytes => {
  const value = bytes / (1024 * 1024);
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
};

/** Checks a chosen file before reading it. Throws a user-facing error when it can't be opened. */
export function checkPdfFile(file) {
  const isPdf = file?.type === 'application/pdf' || String(file?.name ?? '').toLowerCase().endsWith('.pdf');
  if (!isPdf) throw userError(NOT_PDF_MESSAGE);
  if (!file.size) throw userError(EMPTY_PDF_MESSAGE);
  if (file.size > PDF_MAX_BYTES) {
    throw userError(`This PDF is ${megabytes(file.size)} MB. The editor opens PDFs up to ${megabytes(PDF_MAX_BYTES)} MB.`);
  }
}

/** Message for a failure while reading or opening a PDF. */
export function describeOpenError(error) {
  if (error?.userFacing) return error.message;
  switch (error?.name) {
    case 'PasswordException': return LOCKED_PDF_MESSAGE;
    case 'NotReadableError':
    case 'NotFoundError':
    case 'SecurityError': return UNREADABLE_MESSAGE;
    default: return DAMAGED_MESSAGE;
  }
}

/** Message for a failure while exporting. */
export function describeExportError(error) {
  return error?.userFacing ? error.message : EXPORT_FAILED_MESSAGE;
}
