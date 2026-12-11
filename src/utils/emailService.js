const nodemailer = require("nodemailer");

const getEmailConfig = () => {
  const smtpHost = (process.env.SMTP_HOST || "").trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const emailUser = (process.env.EMAIL_USER || "").trim();
  // Gmail app passwords are often copied with spaces; remove all whitespace.
  const emailPass = String(process.env.EMAIL_PASS || "").replace(/\s+/g, "");
  const emailFrom = (process.env.EMAIL_FROM || "Growmify Invoice System").trim();

  return { smtpHost, smtpPort, emailUser, emailPass, emailFrom };
};

let transporter = null;
let transporterKey = "";

const getTransporter = () => {
  const { smtpHost, smtpPort, emailUser, emailPass } = getEmailConfig();
  const key = JSON.stringify({ smtpHost, smtpPort, emailUser, hasPass: !!emailPass });

  if (transporter && transporterKey === key) {
    return transporter;
  }

  if (!emailUser || !emailPass) {
    throw new Error(
      "Email is not configured. Set EMAIL_USER and EMAIL_PASS in backend/.env (use a Gmail App Password)."
    );
  }

  transporter = smtpHost
    ? nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: emailUser,
          pass: emailPass,
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000,
      })
    : nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: emailUser,
          pass: emailPass,
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000,
      });

  transporterKey = key;
  return transporter;
};

const sendEmailInternal = async ({
  to,
  subject,
  message,
  html,
  replyTo,
}) => {
  const { emailUser, emailFrom } = getEmailConfig();
  const activeTransporter = getTransporter();

  const mailOptions = {
    from: `"${emailFrom}" <${emailUser}>`,
    to,
    subject,
    text: message,
  };

  if (html) {
    mailOptions.html = html;
  }

  if (replyTo) {
    mailOptions.replyTo = replyTo;
  }

  const info = await activeTransporter.sendMail(mailOptions);

  console.log("EMAIL ACCEPTED:", {
    to,
    subject,
    messageId: info.messageId,
    response: info.response,
  });

  return info;
};

const sendEmail = async (options) => {
  try {
    await sendEmailInternal(options);
    return true;
  } catch (error) {
    console.error("Email sending failed:", {
      to: options?.to,
      subject: options?.subject,
      message: error.message,
      code: error.code,
      response: error.response,
    });
    return false;
  }
};

const sendEmailOrThrow = async (options) => {
  return await sendEmailInternal(options);
};

const getPublicEmailConfig = () => {
  const { smtpHost, smtpPort, emailUser, emailFrom, emailPass } = getEmailConfig();
  return {
    mode: smtpHost ? "smtp" : "gmail-service",
    smtpHost: smtpHost || "smtp.gmail.com (service: gmail)",
    smtpPort,
    emailUser,
    emailFrom,
    hasPass: !!emailPass,
  };
};

module.exports = sendEmail;
module.exports.sendEmail = sendEmail;
module.exports.sendEmailOrThrow = sendEmailOrThrow;
module.exports.getPublicEmailConfig = getPublicEmailConfig;
