import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { RadiologyRequest } from '../models/RadiologyRequest.js';
import { RadiologyReport } from '../models/RadiologyReport.js';
import { File } from '../models/File.js';
import { logger } from '../utils/logger.js';

// One-time data-correction script for the upload/verify status-drift bug
// (see radiologyService.js's uploadRadiologyFile/verifyRadiologyReport):
// a request could have real, valid files durably attached to its report's
// `fileIds` while `RadiologyRequest.status` never advanced past
// 'Report Entered', because the two writes were previously separate and
// unguarded.
//
// This script repairs ONLY that exact, narrow drift pattern:
//   - request.status === 'Report Entered' (the one pre-'File Uploaded'
//     stage that can legitimately have a report+files already attached)
//   - its RadiologyReport has at least one fileIds entry that resolves to
//     a real, Active File record
// It advances status to 'File Uploaded' only — never to 'Completed'
// (verification remains a deliberate human action) — and never touches
// fileIds, the File records, or any other request/report field.
//
// Idempotent: rerunning finds nothing left to fix once repaired requests
// have moved past 'Report Entered'. Read-only for every non-matching
// document. NOT wired into application startup or any seed script — run
// manually only: `npm run repair:radiology-file-status`.

export const repairRadiologyFileUploadStatus = async () => {
  const candidates = await RadiologyRequest.find({ status: 'Report Entered', reportId: { $ne: null } });

  const repaired = [];
  const skippedNoValidFiles = [];

  for (const request of candidates) {
    const report = await RadiologyReport.findById(request.reportId);
    if (!report || !report.fileIds.length) {
      skippedNoValidFiles.push(String(request._id));
      continue;
    }

    const validFileCount = await File.countDocuments({
      _id: { $in: report.fileIds },
      status: 'Active',
      relatedType: 'radiologyReport',
    });

    if (validFileCount === 0) {
      skippedNoValidFiles.push(String(request._id));
      continue;
    }

    // Guarded on the exact status we inspected, so a concurrent legitimate
    // change (e.g. a fresh upload landing between our read and this write)
    // is never clobbered.
    const updated = await RadiologyRequest.findOneAndUpdate(
      { _id: request._id, status: 'Report Entered' },
      { $set: { status: 'File Uploaded' } },
      { new: true },
    );
    if (updated) {
      repaired.push(String(request._id));
    }
  }

  logger.info(
    { repairedCount: repaired.length, repairedIds: repaired, skippedCount: skippedNoValidFiles.length },
    'Radiology file-upload status repair complete',
  );

  return { repaired, skipped: skippedNoValidFiles };
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(repairRadiologyFileUploadStatus)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Radiology status repair script complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Radiology status repair script failed');
      process.exit(1);
    });
}
