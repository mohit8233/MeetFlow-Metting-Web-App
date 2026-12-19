import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";

// VALID DATE RANGES
const getDateRange = (range = "30d") => {
  const allowedRanges = ["7d", "30d", "90d", "1y"];

  const selectedRange = allowedRanges.includes(range)
    ? range
    : "30d";

  const endDate = new Date();
  const startDate = new Date(endDate);

  switch (selectedRange) {
    case "7d":
      startDate.setDate(startDate.getDate() - 7);
      break;

    case "90d":
      startDate.setDate(startDate.getDate() - 90);
      break;

    case "1y":
      startDate.setFullYear(startDate.getFullYear() - 1);
      break;

    default:
      startDate.setDate(startDate.getDate() - 30);
  }

  return { startDate, endDate, selectedRange };
};

// GET USER'S ATTENDED MEETING IDS
const getUserMeetingIds = async (userId) => {
  const participations = await Participant.find({
    user: userId,
    joinedAt: { $ne: null },
  }).select("meeting");

  return participations.map((item) => item.meeting);
};

// GET ACTUAL MEETING DURATION
const getMeetingDuration = (meeting) => {
  const actualDuration = Number(meeting.actualDuration) || 0;

  if (actualDuration > 0) {
    return actualDuration;
  }

  if (meeting.startedAt && meeting.endedAt) {
    return Math.max(
      0,
      (new Date(meeting.endedAt) -
        new Date(meeting.startedAt)) / 60000
    );
  }

  return 0;
};

// GET MEETING ANALYTICS OVERVIEW
export const getMeetingAnalyticsOverview = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { range = "30d" } = req.query;

    const { startDate, endDate, selectedRange } =
      getDateRange(range);

    const participantMeetingIds =
      await getUserMeetingIds(userId);

    const meetings = await Meeting.find({
      $or: [
        { host: userId },
        { _id: { $in: participantMeetingIds } },
      ],
      createdAt: {
        $gte: startDate,
        $lte: endDate,
      },
    })
      .select(
        "_id title host status createdAt startedAt endedAt actualDuration duration"
      )
      .lean();

    const totalMeetings = meetings.length;

    const hostedMeetings = meetings.filter(
      (meeting) =>
        meeting.host.toString() === userId.toString()
    ).length;

    const attendedMeetings = meetings.filter(
      (meeting) =>
        meeting.host.toString() !== userId.toString()
    ).length;

    const completedMeetings = meetings.filter(
      (meeting) => meeting.status === "ended"
    );

    const activeMeetings = meetings.filter(
      (meeting) => meeting.status === "active"
    ).length;

    const scheduledMeetings = meetings.filter(
      (meeting) => meeting.status === "scheduled"
    ).length;

    const cancelledMeetings = meetings.filter(
      (meeting) => meeting.status === "cancelled"
    ).length;

    const totalMeetingMinutes = completedMeetings.reduce(
      (total, meeting) => {
        return total + getMeetingDuration(meeting);
      },
      0
    );

    const averageDuration =
      completedMeetings.length > 0
        ? totalMeetingMinutes / completedMeetings.length
        : 0;

    const participantStats = await Participant.aggregate([
      {
        $match: {
          meeting: {
            $in: meetings.map((meeting) => meeting._id),
          },
          joinedAt: { $ne: null },
        },
      },
      {
        $group: {
          _id: null,
          totalParticipants: { $sum: 1 },
          uniqueParticipants: { $addToSet: "$user" },
        },
      },
    ]);

    const totalParticipants =
      participantStats[0]?.totalParticipants || 0;

    const uniqueParticipants =
      participantStats[0]?.uniqueParticipants?.length || 0;

    return res.status(200).json({
      success: true,
      range: selectedRange,
      stats: {
        totalMeetings,
        hostedMeetings,
        attendedMeetings,
        completedMeetings: completedMeetings.length,
        activeMeetings,
        scheduledMeetings,
        cancelledMeetings,
        totalMeetingMinutes: Math.round(totalMeetingMinutes),
        totalMeetingHours: Number(
          (totalMeetingMinutes / 60).toFixed(2)
        ),
        averageDuration: Math.round(averageDuration),
        totalParticipants,
        uniqueParticipants,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET MEETING ANALYTICS TRENDS
export const getMeetingAnalyticsTrends = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { range = "30d" } = req.query;

    const { startDate, endDate, selectedRange } =
      getDateRange(range);

    const participantMeetingIds =
      await getUserMeetingIds(userId);

    const meetings = await Meeting.find({
      $or: [
        { host: userId },
        { _id: { $in: participantMeetingIds } },
      ],
      startedAt: {
        $gte: startDate,
        $lte: endDate,
      },
    })
      .select(
        "_id title status startedAt endedAt actualDuration"
      )
      .sort({ startedAt: 1 })
      .lean();

    const trendMap = new Map();

    meetings.forEach((meeting) => {
      if (!meeting.startedAt) return;

      const dateKey = new Date(meeting.startedAt)
        .toISOString()
        .slice(0, 10);

      if (!trendMap.has(dateKey)) {
        trendMap.set(dateKey, {
          date: dateKey,
          meetings: 0,
          completedMeetings: 0,
          totalMinutes: 0,
        });
      }

      const day = trendMap.get(dateKey);

      day.meetings += 1;

      if (meeting.status === "ended") {
        day.completedMeetings += 1;
        day.totalMinutes += getMeetingDuration(meeting);
      }
    });

    const trends = Array.from(trendMap.values()).map((day) => ({
      ...day,
      totalMinutes: Math.round(day.totalMinutes),
    }));

    return res.status(200).json({
      success: true,
      range: selectedRange,
      trends,
    });
  } catch (error) {
    next(error);
  }
};
