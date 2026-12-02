const express = require("express");
const router = express.Router();

const notificationController = require("../controllers/notificationController");
const authMiddleware = require("../middleware/authMiddleware");

// All routes require login
router.get(
  "/",
  authMiddleware,
  notificationController.getMyNotifications
);

router.patch(
  "/:id/read",
  authMiddleware,
  notificationController.markAsRead
);

router.patch(
  "/read-all",
  authMiddleware,
  notificationController.markAllAsRead
);

router.delete(
  "/:id",
  authMiddleware,
  notificationController.deleteNotification
);

module.exports = router;