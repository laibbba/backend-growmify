const express = require("express");
const router = express.Router();

const sendEmail = require("../utils/emailService");

router.post("/test", async (req, res) => {
  try {
    const email = process.env.EMAIL_USER;

    const result = await sendEmail({
      to: email,
      subject: "Growmify - Test Notification",
      message: `
Hello!

This is a test email from Growmify Invoice Management System.

Email notifications are working successfully!

This is only a testing email.

Regards,
Growmify Invoice System
      `,
    });

    if (result) {
      return res.status(200).json({
        success: true,
        message: "Test email sent successfully!",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to send test email.",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;