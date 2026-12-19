import crypto from "crypto";

const generateMeetingCode = () => {
  return crypto.randomBytes(5).toString("hex").toUpperCase();
};

export default generateMeetingCode;