import mongoose from "mongoose";

const fileSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Meeting",
      required: true,
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    fileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },

    fileUrl: {
      type: String,
      required: true,
      trim: true,
    },

    publicId: {
      type: String,
      default: null,
    },

    fileType: {
      type: String,
      default: "application/octet-stream",
    },

    fileSize: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

fileSchema.index({ meeting: 1, createdAt: -1 });

const File = mongoose.model("File", fileSchema);

export default File;