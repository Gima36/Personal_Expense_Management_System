import mongoose from 'mongoose';

// A message an administrator sends to every user (delivered as a notification).
const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Please add a title'], trim: true, maxlength: [100, 'Title is too long (100 max)'] },
    message: { type: String, required: [true, 'Please write a message'], trim: true, maxlength: [400, 'Message is too long (400 max)'] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdByName: { type: String, required: true },
    recipients: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

announcementSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    title: this.title,
    message: this.message,
    createdByName: this.createdByName,
    recipients: this.recipients,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Announcement', announcementSchema);
