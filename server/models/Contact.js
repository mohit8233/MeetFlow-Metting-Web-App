
import mongoose from "mongoose";

const contactSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "accepted", "rejected"],
      default: "pending",
    },

    respondedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate requests in the same direction
contactSchema.index(
  { requester: 1, recipient: 1 },
  { unique: true }
);

// Faster lookup of received and sent requests
contactSchema.index({ recipient: 1, status: 1 });
contactSchema.index({ requester: 1, status: 1 });

const Contact = mongoose.model("Contact", contactSchema);

export default Contact;
