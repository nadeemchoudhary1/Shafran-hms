import multer from 'multer';
import { env } from '../config/env.js';

// Buffered in memory (not streamed to disk) — the 10MB default cap keeps
// this safe; validateUploadedFile() re-checks size/type/signature against
// the actual bytes before anything is written to Storage, so multer's own
// limits are a first-pass guard, not the only one.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.radiologyFile.maxSizeMb * 1024 * 1024 },
});

export const uploadRadiologyFileMiddleware = upload.single('file');
