import mongoose from "mongoose";

const meetingInvitationSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Meeting",
      required: true,
    },

    sender: {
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
      enum: ["pending", "accepted", "declined"],
      default: "pending",
    },
  },
  { timestamps: true }
);

// One invitation record per meeting and recipient
meetingInvitationSchema.index(
  { meeting: 1, recipient: 1 },
  { unique: true }
);

const MeetingInvitation = mongoose.model(
  "MeetingInvitation",
  meetingInvitationSchema
);

export default MeetingInvitation;