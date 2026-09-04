import mongoose from 'mongoose';

// Metadata only - binaries live in Firebase Storage, never in MongoDB.
// Matches DATABASE-SCHEMA.md section 17 / FILE-STORAGE.md exactly.
const fileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    checksum: { type: String },

    // patients/{patientId}/{relatedType}/{fileId}-{sanitizedFileName}
    storagePath: { type: String, required: true, unique: true },

    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit' },

    relatedType: {
      type: String,
      enum: ['radiologyReport', 'labReport', 'patientDocument', 'other'],
      required: true,
    },
    relatedId: { type: mongoose.Schema.Types.ObjectId, index: true },

    status: { type: String, enum: ['Active', 'Deleted'], default: 'Active' },
  },
  { timestamps: true },
);

export const File = mongoose.model('File', fileSchema);
