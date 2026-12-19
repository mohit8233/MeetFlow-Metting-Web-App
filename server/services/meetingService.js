import mongoose from "mongoose";
import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";
import MeetingInvitation from "../models/MeetingInvitation.js";
import User from "../models/User.js";
import generateMeetingCode from "../utils/generateMeetingCode.js";
import { notifyManyUsers } from "./notificationService.js";

const resolveInvitedUsers = async (hostId, invitedEmails = [], invitedUserIds = []) => {
  const emailList = Array.isArray(invitedEmails)
    ? [...new Set(invitedEmails.map((e) => String(e).trim().toLowerCase()).filter(Boolean))]
    : [];

  const idList = Array.isArray(invitedUserIds)
    ? [...new Set(invitedUserIds.filter((id) => mongoose.isValidObjectId(id)).map(String))]
    : [];

  if (emailList.length === 0 && idList.length === 0) {
    return [];
  }

  const orConditions = [];
  if (emailList.length > 0) {
    orConditions.push({ email: { $in: emailList } });
  }
  if (idList.length > 0) {
    orConditions.push({ _id: { $in: idList } });
  }

  return User.find({
    status: "active",
    _id: { $ne: hostId },
    $or: orConditions,
  }).select("_id name email avatar");
};

export const inviteUsersToMeeting = async ({
  meeting,
  hostUser,
  invitedEmails = [],
  invitedUserIds = [],
  io = null,
}) => {
  const recipients = await resolveInvitedUsers(
    hostUser._id,
    invitedEmails,
    invitedUserIds
  );

  if (recipients.length === 0) return [];

  const invitations = await Promise.all(
    recipients.map((recipient) =>
      MeetingInvitation.findOneAndUpdate(
        {
          meeting: meeting._id,
          recipient: recipient._id,
        },
        {
          $setOnInsert: {
            sender: hostUser._id,
            status: "pending",
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      )
    )
  );

  const whenText = meeting.scheduledAt
    ? ` for ${new Date(meeting.scheduledAt).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: meeting.timezone || "UTC",
      })} (${meeting.timezone || "UTC"})`
    : "";

  await notifyManyUsers({
    recipients: recipients.map((r) => r._id),
    sender: hostUser._id,
    type: "meeting_invite",
    title: "Meeting invitation",
    message: `${hostUser.name} invited you to "${meeting.title}"${whenText}`,
    relatedMeeting: meeting._id,
    relatedUser: hostUser._id,
    link: meeting.status === "scheduled" ? "/meetings" : `/meeting/${meeting._id}`,
    io,
  });

  return invitations;
};

export const createNewMeeting = async (userId, meetingData = {}) => {
  const session = await mongoose.startSession();

  try {
    let createdMeeting;

    await session.withTransaction(async () => {
      let meetingCode;
      let exists = true;

      while (exists) {
        meetingCode = generateMeetingCode();
        exists = await Meeting.exists({ meetingCode }).session(session);
      }

      const scheduledAt = meetingData.scheduledAt
        ? new Date(meetingData.scheduledAt)
        : null;

      const isScheduled =
        scheduledAt && scheduledAt.getTime() > Date.now();

      const [meeting] = await Meeting.create(
        [
          {
            title: meetingData.title?.trim() || "MeetFlow Meeting",
            description: meetingData.description?.trim() || "",
            meetingCode,
            host: userId,
            scheduledAt,
            duration: meetingData.duration ? Number(meetingData.duration) : 60,
            timezone: meetingData.timezone?.trim() || "Asia/Kolkata",
            status: isScheduled ? "scheduled" : "active",
            startedAt: isScheduled ? null : new Date(),
            settings: meetingData.settings || {},
          },
        ],
        { session }
      );

      await Participant.create(
        [
          {
            meeting: meeting._id,
            user: userId,
            role: "host",
            status: isScheduled ? "waiting" : "joined",
            joinedAt: isScheduled ? null : new Date(),
          },
        ],
        { session }
      );

      createdMeeting = meeting;
    });

    return createdMeeting;
  } finally {
    await session.endSession();
  }
};

// GET MEETING BY CODE
export const getMeetingByCode = async (meetingCode) => {
  if (typeof meetingCode !== "string" || !meetingCode.trim()) {
    return null;
  }

  return Meeting.findOne({
    meetingCode: meetingCode.trim().toUpperCase(),
  });
};

// END MEETING
export const endMeetingById = async (meetingId, userId) => {
  return Meeting.findOneAndUpdate(
    {
      _id: meetingId,
      host: userId,
      status: { $ne: "ended" },
    },
    {
      $set: {
        status: "ended",
        endedAt: new Date(),
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );
};
