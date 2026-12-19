
import nodemailer from "nodemailer";

const createTransporter = () => {
  const requiredEnv = ["EMAIL_USER", "EMAIL_PASS"];

  const missingEnv = requiredEnv.filter(
    (key) => !process.env[key]
  );

  if (missingEnv.length > 0) {
    throw new Error(
      `Missing email configuration: ${missingEnv.join(", ")}`
    );
  }

  return nodemailer.createTransport({
  host: process.env.EMAIL_HOST || "smtp.gmail.com",
  port: Number(process.env.EMAIL_PORT || 587),
  secure: process.env.EMAIL_SECURE === "true",
  requireTLS: true,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS.replace(/\s/g, ""),
  },
  tls: {
    rejectUnauthorized: true,
  },
});
};

export const verifyEmailConnection = async () => {
  try {
    const transporter = createTransporter();

    await transporter.verify();

    console.log("Email SMTP connection successful");

    return true;
  } catch (error) {
    console.error("Email SMTP Error:", error.message);
    throw error;
  }
};

export const sendEmail = async ({
  to,
  subject,
  html,
  text,
}) => {
  try {
    const transporter = createTransporter();

    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to,
      subject,
      text,
      html,
    });

    console.log("========== EMAIL DELIVERY REPORT ==========");
    console.log("Message ID:", info.messageId);
    console.log("Accepted:", info.accepted);
    console.log("Rejected:", info.rejected);
    console.log("SMTP Response:", info.response);
    console.log("============================================");

    if (!info.accepted || info.accepted.length === 0) {
      throw new Error("Email recipient was not accepted by SMTP server");
    }

    return info;
  } catch (error) {
    console.error("Email sending failed:", error.message);
    throw error;
  }
};


export const sendVerificationEmail = async ({
  to,
  name,
  verificationUrl,
}) => {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px;">
      <h2 style="color: #6d28d9;">Welcome to MeetFlow!</h2>

      <p>Hello ${name},</p>

      <p>
        Thank you for creating your MeetFlow account.
        Please verify your email address to activate your account.
      </p>

      <a
        href="${verificationUrl}"
        style="
          display: inline-block;
          background: #6d28d9;
          color: white;
          padding: 12px 24px;
          text-decoration: none;
          border-radius: 8px;
        "
      >
        Verify Email
      </a>

      <p>This verification link expires in 15 minutes.</p>

      <p>If you did not create this account, you can ignore this email.</p>

      <p>Thanks,<br/>MeetFlow Team</p>
    </div>
  `;

  return sendEmail({
    to,
    subject: "Verify your MeetFlow email address",
    html,
    text: `Hello ${name}, verify your MeetFlow email: ${verificationUrl}`,
  });
};
export const sendPasswordResetEmail = async ({
  to,
  name,
  resetUrl,
}) => {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px;">
      <h2 style="color: #6d28d9;">MeetFlow Password Reset</h2>
      <p>Hello ${name},</p>
      <p>We received a request to reset your MeetFlow password.</p>
      <a href="${resetUrl}" style="display:inline-block;background:#6d28d9;color:white;padding:12px 24px;text-decoration:none;border-radius:8px;">
        Reset Password
      </a>
      <p>This link expires in 15 minutes.</p>
      <p>If you did not request this, ignore this email.</p>
      <p>MeetFlow Team</p>
    </div>
  `;

  return sendEmail({
    to,
    subject: "Reset your MeetFlow password",
    html,
    text: `Hello ${name}, reset your MeetFlow password: ${resetUrl}`,
  });
};