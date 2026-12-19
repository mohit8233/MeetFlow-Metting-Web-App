import Meeting from "../models/Meeting.js";
import MeetingInvitation from "../models/MeetingInvitation.js";
import User from "../models/User.js";
import { notifyManyUsers } from "./notificationService.js";
import { sendEmail } from "./emailService.js";

const REMINDER_WINDOW_MS = 15 * 60 * 1000; // 15 minutes before start
const POLL_INTERVAL_MS = 60 * 1000; // Check every 60 seconds

let schedulerTimer = null;

const runMeetingReminderCheck = async (io) => {
  try {
    const now = new Date();
    const upcomingThreshold = new Date(now.getTime() + REMINDER_WINDOW_MS);

    // Atomically claim meetings needing reminders so concurrent runs don't duplicate
    while (true) {
      const meeting = await Meeting.findOneAndUpdate(
        {
          status: "scheduled",
          reminderSentAt: null,
          scheduledAt: {
            $gt: now,
            $lte: upcomingThreshold,
          },
        },
        {
          $set: { reminderSentAt: new Date() },
        },
        { new: true }
      ).populate("host", "name email notificationPreferences");

      if (!meeting) break;

      const invitations = await MeetingInvitation.find({
        meeting: meeting._id,
        status: { $in: ["pending", "accepted"] },
      }).select("recipient");

      const recipientIds = [
        meeting.host?._id || meeting.host,
        ...invitations.map((inv) => inv.recipient),
      ]
        .filter(Boolean)
        .map(String);

      const uniqueRecipients = [...new Set(recipientIds)];
      const minutesLeft = Math.max(
        1,
        Math.round((new Date(meeting.scheduledAt).getTime() - now.getTime()) / 60000)
      );

      await notifyManyUsers({
        recipients: uniqueRecipients,
        sender: null,
        type: "meeting_reminder",
        title: "Meeting starting soon",
        message: `"${meeting.title}" starts in ${minutesLeft} minute${minutesLeft === 1 ? "" : "s"}.`,
        relatedMeeting: meeting._id,
        relatedUser: meeting.host?._id || meeting.host,
        link: `/meeting/${meeting._id}`,
        io,
      });

      // Optionally send email reminders if SMTP configured and user opted in
      if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        const users = await User.find({
          _id: { $in: uniqueRecipients },
          status: "active",
        }).select("name email notificationPreferences preferences");

        for (const user of users) {
          if (user.notificationPreferences?.emailNotifications === false) continue;
          if (user.notificationPreferences?.meetingReminders === false) continue;

          const tz = user.preferences?.timezone || meeting.timezone || "UTC";
          const formattedTime = new Date(meeting.scheduledAt).toLocaleString("en-US", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: tz,
          });

          const joinUrl = `${process.env.CLIENT_URL || ""}/meeting/${meeting._id}`;

          sendEmail({
            to: user.email,
            subject: `Reminder: ${meeting.title} starts in ${minutesLeft} min`,
            text: `Hello ${user.name}, your meeting "${meeting.title}" starts at ${formattedTime} (${tz}). Join code: ${meeting.meetingCode}. Link: ${joinUrl}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px;">
                <h2 style="color: #142B55;">MeetFlow Meeting Reminder</h2>
                <p>Hello ${user.name},</p>
                <p>Your scheduled meeting <strong>${meeting.title}</strong> starts in about ${minutesLeft} minutes (${formattedTime}, ${tz}).</p>
                <p><strong>Meeting Code:</strong> ${meeting.meetingCode}</p>
                <a href="${joinUrl}" style="display:inline-block;background:#142B55;color:#fff;padding:12px 22px;text-decoration:none;border-radius:8px;margin-top:12px;">Join Meeting</a>
              </div>
            `,
          }).catch((err) => {
            console.error("Reminder email failed:", err.message);
          });
        }
      }
    }
  } catch (error) {
    console.error("Scheduler reminder check error:", error.message);
  }
};

export const startScheduler = (io) => {
  if (schedulerTimer) return;

  // Run once shortly after startup, then every minute
  setTimeout(() => runMeetingReminderCheck(io), 5000);
  schedulerTimer = setInterval(() => {
    runMeetingReminderCheck(io);
  }, POLL_INTERVAL_MS);
};

export const stopScheduler = () => {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
};
