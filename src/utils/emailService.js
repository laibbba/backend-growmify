
const nodemailer = require("nodemailer");

const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    })
  : nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

const sendEmail = async ({
  to,
  subject,
  message,
  html,
  replyTo,
}) => {
  try {
    const mailOptions = {
      from: process.env.SMTP_HOST
        ? `"${process.env.EMAIL_FROM}" <${process.env.EMAIL_USER}>`
        : process.env.EMAIL_USER,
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

    const info = await transporter.sendMail(mailOptions);

    console.log("EMAIL ACCEPTED:", info.messageId);
    console.log(`Email sent successfully to: ${to}`);

    return true;
  } catch (error) {
    console.error("Email sending failed:", error.message);
    return false;
  }
};

module.exports = sendEmail;
