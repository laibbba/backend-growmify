const express = require("express");

const {
  login,
  forgotPassword,
  resetPassword,
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");
const { logActivity } = require("../services/activityLogService");

const router = express.Router();

router.post("/login", login);

router.post("/forgot-password", forgotPassword);

router.post("/reset-password/:token", resetPassword);

// LOGOUT ACTIVITY
router.post("/logout", protect, async (req, res) => {
  try {
    await logActivity({
      user: req.user._id,
      userName: req.user.name,
      userEmail: req.user.email,
      role: req.user.role,
      action: "LOGOUT",
      module: "Authentication",
      description: "User logged out successfully",
      status: "Success",
      req,
    });

    res.status(200).json({
      success: true,
      message: "Logout logged successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;