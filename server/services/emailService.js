
const getEmailConfig = () => {
  const { EMAIL_API_URL, EMAIL_API_SECRET } = process.env;

  if (!EMAIL_API_URL || !EMAIL_API_SECRET) {
    throw new Error(
      "Missing EMAIL_API_URL or EMAIL_API_SECRET environment variable"
    );
  }

  if (!EMAIL_API_URL.startsWith("https://script.google.com/")) {
    throw new Error("Invalid Google Apps Script Web App URL");
  }

  return {
    url: EMAIL_API_URL,
    secret: EMAIL_API_SECRET,
  };
};

export const verifyEmailConnection = async () => {
  try {
    getEmailConfig();

    console.log("MeetFlow Email API configuration successful");

    return true;
  } catch (error) {
    console.error("Email API configuration error:", error.message);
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
    if (!to || !subject || (!html && !text)) {
      throw new Error("Missing required email fields");
    }

    const config = getEmailConfig();

    const response = await fetch(config.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        secret: config.secret,
        to,
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(30000),
    });

    const responseText = await response.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error(
        "Invalid response received from Google Email API"
      );
    }

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || `Email API failed with status ${response.status}`
      );
    }

    console.log("========== EMAIL DELIVERY REPORT ==========");
    console.log("Recipient:", to);
    console.log("Subject:", subject);
    console.log("Google Email API:", "Success");
    console.log("============================================");

    return {
      success: true,
      accepted: [to],
    };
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
  const safeName = String(name || "User");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px;">
      <h2 style="color: #142B55;">Welcome to MeetFlow!</h2>

      <p>Hello ${safeName},</p>

      <p>
        Thank you for creating your MeetFlow account.
        Please verify your email address to activate your account.
      </p>

      <a
        href="${verificationUrl}"
        style="
          display: inline-block;
          background: #142B55;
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
    text: `Hello ${safeName}, verify your MeetFlow email: ${verificationUrl}`,
  });
};

export const sendPasswordResetEmail = async ({
  to,
  name,
  resetUrl,
}) => {
  const safeName = String(name || "User");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px;">
      <h2 style="color: #142B55;">MeetFlow Password Reset</h2>

      <p>Hello ${safeName},</p>

      <p>We received a request to reset your MeetFlow password.</p>

      <a
        href="${resetUrl}"
        style="
          display: inline-block;
          background: #142B55;
          color: white;
          padding: 12px 24px;
          text-decoration: none;
          border-radius: 8px;
        "
      >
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
    text: `Hello ${safeName}, reset your MeetFlow password: ${resetUrl}`,
  });
};
