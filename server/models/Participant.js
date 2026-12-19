
import mongoose from "mongoose";

const participantPermissionsSchema = new mongoose.Schema(
  {
    canUnmute: { type: Boolean, default: true },
    canEnableVideo: { type: Boolean, default: true },
    canShareScreen: { type: Boolean, default: true },
    canSendChat: { type: Boolean, default: true },
  },
  { _id: false }
);

const participantSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Meeting",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      enum: ["host", "co-host", "participant"],
      default: "participant",
    },

    status: {
      type: String,
      enum: ["waiting", "joined", "left", "removed", "rejected"],
      default: "waiting",
    },

    joinedAt: {
      type: Date,
      default: null,
    },

    leftAt: {
      type: Date,
      default: null,
    },

    waitingAt: {
      type: Date,
      default: null,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    rejectedAt: {
      type: Date,
      default: null,
    },

    isMuted: {
      type: Boolean,
      default: false,
    },

    isVideoOff: {
      type: Boolean,
      default: false,
    },

    isHandRaised: {
      type: Boolean,
      default: false,
    },

    permissions: {
      type: participantPermissionsSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

participantSchema.index(
  { meeting: 1, user: 1 },
  { unique: true }
);

participantSchema.index({
  meeting: 1,
  status: 1,
  waitingAt: 1,
});

const Participant = mongoose.model(
  "Participant",
  participantSchema
);

export default Participant;
