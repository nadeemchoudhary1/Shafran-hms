import mongoose from 'mongoose';

// One issue event = one pharmacist action that may span multiple
// medicines and, for a single medicine, multiple batches (FEFO can split
// one line across batches). Preserves exactly the fields Billing will
// need later (§32 of the task brief) without building Billing itself.
const medicineIssueItemSchema = new mongoose.Schema(
  {
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    name: { type: String, required: true, trim: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'PharmacyBatch', required: true },
    batchNumber: { type: String, required: true },

    prescribedQuantity: { type: Number, required: true, min: 0 },
    issuedQuantity: { type: Number, required: true, min: 1 },
    unit: { type: String, trim: true },

    // Snapshotted from the batch at the moment of issue - never
    // recomputed from current medicine/batch pricing later, so a
    // historical issue's total never silently changes.
    issuePrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const medicineIssueSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true },
    prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', required: true, index: true },
    pharmacistId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    issuedAt: { type: Date, required: true },
    items: {
      type: [medicineIssueItemSchema],
      validate: { validator: (v) => Array.isArray(v) && v.length > 0, message: 'At least one item is required' },
    },
    totalQuantity: { type: Number, required: true, min: 1 },
    notes: { type: String, trim: true, maxlength: 500 },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const MedicineIssue = mongoose.model('MedicineIssue', medicineIssueSchema);
