import Recording from "../models/Recording.js";
import Participant from "../models/Participant.js";

// SAVE RECORDING
export const saveRecording = async (req, res, next) => {
  try {
    const { meetingId, fileUrl, publicId, duration } = req.body;

    if (!meetingId || !fileUrl?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Meeting ID and recording URL are required",
      });
    }

    if (
      duration !== undefined &&
      (!Number.isFinite(Number(duration)) || Number(duration) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid recording duration",
      });
    }

    const participant = await Participant.findOne({
      meeting: meetingId,
      user: req.user._id,
      status: "joined",
    });

    if (!participant) {
      return res.status(403).json({
        success: false,
        message: "You are not a joined meeting participant",
      });
    }

    const recording = await Recording.create({
      meeting: meetingId,
      user: req.user._id,
      fileUrl: fileUrl.trim(),
      publicId,
      duration: duration === undefined ? 0 : Number(duration),
      status: "completed",
    });

    res.status(201).json({
      success: true,
      message: "Recording saved successfully",
      recording,
    });
  } catch (error) {
    next(error);
  }
};

// GET MEETING RECORDINGS
export const getMeetingRecordings = async (req, res, next) => {
  try {
    const { meetingId } = req.params;

    const participant = await Participant.findOne({
      meeting: meetingId,
      user: req.user._id,
      status: "joined",
    });

    if (!participant) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const recordings = await Recording.find({
      meeting: meetingId,
    })
      .populate("user", "name avatar")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: recordings.length,
      recordings,
    });
  } catch (error) {
    next(error);
  }
};