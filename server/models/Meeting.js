
import mongoose from "mongoose";

const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "MeetFlow Meeting",
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    meetingCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },

    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: ["scheduled", "active", "ended", "cancelled"],
      default: "scheduled",
    },

    scheduledAt: {
      type: Date,
      default: null,
    },

    duration: {
      type: Number,
      min: 5,
      max: 480,
      default: 60,
    },

    timezone: {
      type: String,
      trim: true,
      default: "Asia/Kolkata",
    },

    startedAt: {
      type: Date,
      default: null,
    },

    endedAt: {
      type: Date,
      default: null,
    },

    // Actual meeting duration in minutes
    actualDuration: {
      type: Number,
      min: 0,
      default: 0,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    reminderSentAt: {
      type: Date,
      default: null,
    },

    // Shared meeting notes, saved with the room so participants
    // can look up later what was decided.
    notes: {
      content: {
        type: String,
        maxlength: 20000,
        default: "",
      },
      updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      updatedAt: {
        type: Date,
        default: null,
      },
    },

    // Live transcript lines: spoken words converted to text in
    // the browser and auto-saved with the room.
    transcript: [
      {
        speaker: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          default: null,
        },
        speakerName: {
          type: String,
          trim: true,
          maxlength: 100,
          default: "",
        },
        text: {
          type: String,
          trim: true,
          maxlength: 2000,
          required: true,
        },
        spokenAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    settings: {
      waitingRoom: {
        type: Boolean,
        default: false,
      },
      muteOnJoin: {
        type: Boolean,
        default: false,
      },
      allowChat: {
        type: Boolean,
        default: true,
      },
      allowScreenShare: {
        type: Boolean,
        default: true,
      },
      allowParticipantUnmute: {
        type: Boolean,
        default: true,
      },
      allowParticipantVideo: {
        type: Boolean,
        default: true,
      },
      allowParticipantScreenShare: {
        type: Boolean,
        default: true,
      },
      allowParticipantRename: {
        type: Boolean,
        default: false,
      },
    },
  },
  { timestamps: true }
);

meetingSchema.index({ host: 1, createdAt: -1 });
meetingSchema.index({ status: 1, scheduledAt: 1 });

const Meeting = mongoose.model("Meeting", meetingSchema);

export default Meeting;
