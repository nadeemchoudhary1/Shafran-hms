import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    wardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ward', required: true, index: true },
    roomNumber: { type: String, required: true, trim: true, maxlength: 50 },
    roomType: { type: String, trim: true, maxlength: 100 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

// A room number only has to be unique within its own ward.
roomSchema.index({ wardId: 1, roomNumber: 1 }, { unique: true });

export const Room = mongoose.model('Room', roomSchema);
