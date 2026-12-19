import File from "../models/File.js";
import Participant from "../models/Participant.js";
import {
  uploadToCloudinary,
} from "../services/storageService.js";

// UPLOAD FILE
export const uploadFile = async (req, res, next) => {
  try {
    const { meetingId } = req.body;

    if (!meetingId) {
      return res.status(400).json({
        success: false,
        message: "Meeting ID is required",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a file",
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
        message: "Join the meeting first",
      });
    }

    const result = await uploadToCloudinary(req.file.buffer, {
      folder: "meetflow/files",
      resource_type: "auto",
    });

    const file = await File.create({
      meeting: meetingId,
      uploadedBy: req.user._id,
      fileName: req.file.originalname,
      fileUrl: result.secure_url,
      publicId: result.public_id,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
    });

    // Notify meeting participants
    req.app.get("io")
      .to(`meeting:${meetingId}`)
      .emit("file:uploaded", file);

    res.status(201).json({
      success: true,
      message: "File uploaded successfully",
      file,
    });
  } catch (error) {
    next(error);
  }
};

// GET MEETING FILES
export const getMeetingFiles = async (req, res, next) => {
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

    const files = await File.find({
      meeting: meetingId,
    })
      .populate("uploadedBy", "name avatar")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: files.length,
      files,
    });
  } catch (error) {
    next(error);
  }
};