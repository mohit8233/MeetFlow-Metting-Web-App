// Late-joiner catch-up: jo banda meeting late join kare, use
// ab tak ke auto-saved notes + transcript ek saath mil jayein.
// Summary simple list hai (AI summary nahi) - notes ki lines aur
// transcript ki lines time + speaker ke saath, chronological order me.
import mongoose from "mongoose";
import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";

// GET /api/meetings/:id/catchup
// Access sirf host ya meeting join kar chuke participant ko.
export const getMeetingCatchup = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const meeting = await Meeting.findById(id).lean();

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    const isHost = meeting.host.toString() === req.user._id.toString();

    const participant = isHost
      ? null
      : await Participant.findOne({
          meeting: meeting._id,
          user: req.user._id,
          status: { $in: ["joined", "left"] },
        }).lean();

    if (!isHost && !participant) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this meeting's catch-up",
      });
    }

    const notesContent = meeting.notes?.content || "";
    const transcript = Array.isArray(meeting.transcript)
      ? meeting.transcript
      : [];

    // Simple summary list: pehle notes ki important lines,
    // fir transcript ki lines (time + speaker ke saath).
    const summary = [];

    notesContent
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 20)
      .forEach((line) => {
        summary.push({
          type: "note",
          text: line,
          speakerName: "",
          at: meeting.notes?.updatedAt || null,
        });
      });

    transcript.slice(-50).forEach((line) => {
      summary.push({
        type: "transcript",
        text: line.text || "",
        speakerName: line.speakerName || "Participant",
        at: line.spokenAt || null,
      });
    });

    const startedAt = meeting.startedAt || meeting.createdAt || null;
    const joinedAt = participant?.joinedAt || null;

    // Late join = meeting shuru hone ke 2 minute se zyada baad join,
    // aur peeche kuch notes/transcript pehle se maujood ho.
    const joinedLate = Boolean(
      startedAt &&
        joinedAt &&
        new Date(joinedAt).getTime() - new Date(startedAt).getTime() >
          2 * 60 * 1000 &&
        summary.length > 0
    );

    return res.status(200).json({
      success: true,
      catchup: {
        joinedLate,
        startedAt,
        joinedAt,
        notes: {
          content: notesContent,
          updatedAt: meeting.notes?.updatedAt || null,
        },
        transcript: transcript.map((line) => ({
          speakerName: line.speakerName || "Participant",
          text: line.text || "",
          spokenAt: line.spokenAt || null,
        })),
        summary,
      },
    });
  } catch (error) {
    next(error);
  }
};
