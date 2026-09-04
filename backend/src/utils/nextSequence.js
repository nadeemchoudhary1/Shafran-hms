import { Counter } from '../models/Counter.js';

/**
 * Atomically increments and returns the next sequence number for `name`.
 * Used by later modules to mint human-readable business IDs (e.g. SH-000123)
 * without an in-memory counter, which isn't safe under concurrent requests.
 */
export const nextSequence = async (name) => {
  const counter = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );
  return counter.seq;
};

export const formatSequence = (prefix, seq, padLength = 6) =>
  `${prefix}-${String(seq).padStart(padLength, '0')}`;
