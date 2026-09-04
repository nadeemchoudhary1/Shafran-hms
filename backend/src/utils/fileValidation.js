import { randomUUID, createHash } from 'node:crypto';
import { ApiError } from './ApiError.js';

// Matches FILE-STORAGE.md section 5 exactly - no new types introduced
// without a documented reason.
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);

const MIME_TO_EXTENSIONS = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
};

// Magic-byte signatures, checked against the actual uploaded bytes, not
// the client-declared Content-Type or filename, which are never trusted
// as the security boundary (OWASP file-upload guidance).
const matchesSignature = (buffer, mimeType) => {
  if (buffer.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    return buffer.subarray(0, 8).equals(pngSignature);
  }
  return false;
};

const getExtension = (filename) => {
  const match = /\.[^.\\/]+$/.exec(filename || '');
  return match ? match[0].toLowerCase() : '';
};

const CONTROL_CHAR_PATTERN = new RegExp('[\\u0000-\\u001f\\u007f]', 'g');

// Drops any directory component (path traversal defense) and strips
// control characters. Only used for display/the metadata `name` field -
// never as an actual storage path segment (a server-generated id is used
// for that instead).
export const sanitizeFilename = (filename) => {
  const base = (filename || 'file').split(/[\\/]/).pop();
  const cleaned = base.replace(CONTROL_CHAR_PATTERN, '').trim();
  return cleaned.slice(0, 200) || 'file';
};

export const validateUploadedFile = (file, { maxSizeBytes }) => {
  if (!file) {
    throw new ApiError(400, 'No file was uploaded');
  }

  if (file.size > maxSizeBytes) {
    throw new ApiError(413, `File exceeds the maximum allowed size of ${Math.round(maxSizeBytes / (1024 * 1024))}MB`);
  }

  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    throw new ApiError(415, 'Unsupported file type. Allowed types: PDF, JPG, JPEG, PNG');
  }

  const extension = getExtension(file.originalname);
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw new ApiError(415, 'Unsupported file extension. Allowed: .pdf, .jpg, .jpeg, .png');
  }

  // A declared image/jpeg with a .png extension (or similar mismatch) is
  // rejected outright - cheap malware-masquerade defense per
  // FILE-STORAGE.md section 5.
  if (!MIME_TO_EXTENSIONS[file.mimetype].includes(extension)) {
    throw new ApiError(415, 'File extension does not match its declared content type');
  }

  if (!matchesSignature(file.buffer, file.mimetype)) {
    throw new ApiError(415, 'File content does not match its declared type');
  }

  return {
    sanitizedName: sanitizeFilename(file.originalname),
    checksum: createHash('sha256').update(file.buffer).digest('hex'),
  };
};

// Server-generated, unguessable storage object id - the storage path
// never incorporates the original filename or any PII.
export const generateFileId = () => randomUUID();
