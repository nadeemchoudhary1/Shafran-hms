import { getBucket, isFirebaseConfigured } from '../config/firebase.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const DEFAULT_SIGNED_URL_TTL_MS = 5 * 60 * 1000; // 5 minutes, per FILE-STORAGE.md §4

// Test-only in-memory driver — never used in production. Automated tests
// run against an isolated in-memory MongoDB with no real Firebase project
// available (and per this step's instructions, no credentials are ever
// faked or requested); this stands in for the same
// upload/getSignedUrl/delete contract so the authorization/validation
// logic around it is fully exercised without touching the network. It
// only ever activates when NODE_ENV=test, set exclusively by
// test/helpers/testServer.js — never by production configuration.
const memoryStore = new Map();
const useMemoryDriver = env.nodeEnv === 'test';

const assertConfigured = () => {
  if (!useMemoryDriver && !isFirebaseConfigured()) {
    throw new ApiError(
      503,
      'File storage is not configured on this server. Contact an administrator.',
    );
  }
};

export const uploadFile = async (storagePath, buffer, mimeType) => {
  assertConfigured();

  if (useMemoryDriver) {
    memoryStore.set(storagePath, { buffer, mimeType, uploadedAt: new Date() });
    return;
  }

  const bucket = getBucket();
  const file = bucket.file(storagePath);
  await file.save(buffer, {
    resumable: false,
    metadata: { contentType: mimeType },
  });
};

export const getSignedUrl = async (storagePath, ttlMs = DEFAULT_SIGNED_URL_TTL_MS) => {
  assertConfigured();

  const expiresAt = new Date(Date.now() + ttlMs);

  if (useMemoryDriver) {
    if (!memoryStore.has(storagePath)) {
      throw new ApiError(404, 'File not found in storage');
    }
    // Opaque, non-public placeholder — never a real reachable URL. Good
    // enough to prove "the backend authorized this and minted something
    // short-lived" without ever hitting a real bucket in tests.
    return { url: `memory://${encodeURIComponent(storagePath)}`, expiresAt };
  }

  const bucket = getBucket();
  const file = bucket.file(storagePath);
  const [url] = await file.getSignedUrl({ action: 'read', expires: expiresAt });
  return { url, expiresAt };
};

export const deleteFile = async (storagePath) => {
  assertConfigured();

  if (useMemoryDriver) {
    memoryStore.delete(storagePath);
    return;
  }

  const bucket = getBucket();
  await bucket.file(storagePath).delete({ ignoreNotFound: true });
};
