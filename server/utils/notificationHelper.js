import { createNotification } from "../services/notificationService.js";

const createAndSendNotification = async ({
  io,
  recipient,
  sender = null,
  type = "system",
  title,
  message,
  relatedMeeting = null,
  relatedUser = null,
  link = "",
}) => {
  try {
    return await createNotification({
      io,
      recipient,
      sender,
      type,
      title,
      message,
      relatedMeeting,
      relatedUser,
      link,
    });
  } catch (error) {
    console.error("Notification creation error:", error.message);
    return null;
  }
};

export default createAndSendNotification;
