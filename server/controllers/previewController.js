import Meeting from "../models/Meeting.js";

// Public link-preview data (WhatsApp/Telegram/Facebook crawlers ke liye).
// Sirf title + host ka pehla naam — koi private data nahi.
export const getMeetingPreview = async (req, res) => {
  try {
    const key = String(req.params.key || "").trim();
    const query = /^[a-f\d]{24}$/i.test(key)
      ? { _id: key }
      : { meetingCode: key.toUpperCase() };
    const meeting = await Meeting.findOne(query)
      .select("title host status")
      .populate("host", "name")
      .lean();
    if (!meeting) return res.status(404).json({ success: false });
    const hostFirstName = (meeting.host?.name || "").split(" ")[0];
    return res.json({
      success: true,
      data: { title: meeting.title, hostFirstName, status: meeting.status },
    });
  } catch {
    return res.status(500).json({ success: false });
  }
};
