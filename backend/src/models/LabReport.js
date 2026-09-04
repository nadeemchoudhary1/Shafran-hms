import mongoose from 'mongoose';
import { ABNORMAL_FLAGS } from '../config/labStatus.js';

// A thin, per-test queryable index over LabOrder — same pattern as
// Diagnosis mirroring Consultation.diagnoses in Step 5, and matching
// DATABASE-SCHEMA.md §11's `labReports` (one report row per test, test
// name denormalized for display without a join). The full order/workflow
// state lives on LabOrder; these rows are deleted and re-inserted (never
// hand-edited) whenever the parent order's results change, so they can
// never drift out of sync — and only ever exist once a result has been
// entered, so an unverified/nonexistent result can never appear here as
// if it were a report.
const labReportSchema = new mongoose.Schema(
  {
    labOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'LabOrder', required: true, index: true },
    orderNo: { type: String, required: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true },

    test: { type: String, required: true, trim: true },
    resultValue: { type: String, trim: true },
    unit: { type: String, trim: true },
    referenceRange: { type: String, trim: true },
    abnormalFlag: { type: String, enum: ABNORMAL_FLAGS },
    remarks: { type: String, trim: true },

    sampleDate: { type: Date },
    technicianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifierId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    status: { type: String, enum: ['Result Entered', 'Verified', 'Report Ready'], required: true },
    verifiedAt: { type: Date },
    reportReadyAt: { type: Date },
  },
  { timestamps: true },
);

export const LabReport = mongoose.model('LabReport', labReportSchema);
