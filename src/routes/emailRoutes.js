const express = require("express");
const router = express.Router();

const { sendEmailOrThrow, getPublicEmailConfig } = require("../utils/emailService");
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

router.get("/status", protect, authorizeRoles("Admin"), async (req, res) => {
  const config = getPublicEmailConfig();
  const ready = !!config.emailUser && config.hasPass;

  return res.status(200).json({
    success: true,
    ready,
    config: {
      ...config,
      emailPass: config.hasPass ? "configured" : "missing",
    },
    hint: ready
      ? "If emails still fail with Gmail, use a Google App Password (not your normal Gmail password) and make sure 2-Step Verification is enabled."
      : "Set EMAIL_USER and EMAIL_PASS in backend/.env. For Gmail, EMAIL_PASS must be an App Password.",
  });
});

router.post("/test", protect, authorizeRoles("Admin"), async (req, res) => {
  try {
    const to = String(req.body?.to || process.env.EMAIL_USER || "").trim();
    if (!to) {
      return res.status(400).json({
        success: false,
        message: "No recipient email available. Provide 'to' or set EMAIL_USER.",
      });
    }

    const info = await sendEmailOrThrow({
      to,
      subject: "Growmify - Test Notification",
      message: `
Hello!

This is a test email from Growmify Invoice Management System.

Email notifications are working successfully!

This is only a testing email.

Regards,
Growmify Invoice System
      `.trim(),
    });

    return res.status(200).json({
      success: true,
      message: `Test email sent successfully to ${to}.`,
      messageId: info?.messageId,
      response: info?.response,
    });
  } catch (error) {
    const config = getPublicEmailConfig();
    console.error("Email test route failed:", {
      message: error.message,
      code: error.code,
      response: error.response,
    });

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send test email.",
      code: error.code,
      smtpResponse: error.response,
      config: {
        ...config,
        emailPass: config.hasPass ? "configured" : "missing",
      },
      hint:
        "For Gmail, EMAIL_PASS must be a 16-character App Password (Google Account > Security > 2-Step Verification > App passwords). Normal Gmail passwords usually fail with 535/EAUTH.",
    });
  }
});

module.exports = router;
