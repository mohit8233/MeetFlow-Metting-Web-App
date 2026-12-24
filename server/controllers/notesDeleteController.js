// Notes / transcript delete: sirf host poore notes delete kar
// sakta hai; transcript line host ya wohi speaker delete kar
// sakta hai jisne boli thi. Baaki sab ko 403.
import mongoose from "mongoose";
import Meeting from "../models/Meeting.js";

// DELETE /api/meetings/:id/notes  (host only)
export const deleteMeetingNotes = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ success: false, message: "Invalid meeting ID" });
    const meeting = await Meeting.findById(id);
    if (!meeting)
      return res.status(404).json({ success: false, message: "Meeting not found" });
    if (meeting.host.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: "Sirf host notes delete kar sakta hai" });
    meeting.notes = { content: "", updatedBy: req.user._id, updatedAt: new Date() };
    await meeting.save();
    const io = req.app.get("io");
    io?.to(`meeting:${meeting._id}`).emit("notes:updated", {
      meetingId: meeting._id.toString(),
      notes: { content: "", updatedBy: req.user._id, updatedAt: meeting.notes.updatedAt },
      updatedByName: req.user.name || "",
    });
    return res.status(200).json({ success: true, message: "Meeting notes deleted" });
  } catch (error) { next(error); }
};

// DELETE /api/meetings/:id/transcript/:lineId  (host ya speaker)
export const deleteTranscriptLine = async (req, res, next) => {
  try {
    const { id, lineId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ success: false, message: "Invalid meeting ID" });
    const meeting = await Meeting.findById(id);
    if (!meeting)
      return res.status(404).json({ success: false, message: "Meeting not found" });
    const line = meeting.transcript?.id(lineId);
    if (!line)
      return res.status(404).json({ success: false, message: "Transcript line not found" });
    const isHost = meeting.host.toString() === req.user._id.toString();
    const isSpeaker = line.speaker && line.speaker.toString() === req.user._id.toString();
    if (!isHost && !isSpeaker)
      return res.status(403).json({ success: false, message: "Sirf host ya bolne wala ye line delete kar sakta hai" });
    line.deleteOne();
    await meeting.save();
    return res.status(200).json({ success: true, message: "Transcript line deleted" });
  } catch (error) { next(error); }
};
