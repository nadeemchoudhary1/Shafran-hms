import admin from 'firebase-admin';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let app;

const buildCredential = () => {
  const { projectId, clientEmail, privateKey } = env.firebase;
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      'Firebase Admin SDK is not configured — set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, ' +
        'and FIREBASE_PRIVATE_KEY to use radiology file storage.',
    );
  }
  return admin.credential.cert({ projectId, clientEmail, privateKey });
};

/**
 * Lazily initializes the Firebase Admin app on first use — most of the API
 * (auth, patients, appointments, consultations, lab) has nothing to do
 * with file storage, so a missing/invalid Firebase config must not block
 * the rest of the backend from starting or being tested. Only a route
 * that actually needs Storage fails, clearly, the first time it's hit.
 * Never logs the private key or full credential — only that
 * initialization succeeded, and for which project.
 */
export const getFirebaseApp = () => {
  if (app) return app;

  if (!env.firebase.storageBucket) {
    throw new Error('FIREBASE_STORAGE_BUCKET is not configured.');
  }

  app = admin.initializeApp({
    credential: buildCredential(),
    storageBucket: env.firebase.storageBucket,
  });

  logger.info(`Firebase Storage configured for project ${env.firebase.projectId}`);

  return app;
};

export const getBucket = () => getFirebaseApp().storage().bucket();

export const isFirebaseConfigured = () =>
  Boolean(env.firebase.projectId && env.firebase.clientEmail && env.firebase.privateKey && env.firebase.storageBucket);
