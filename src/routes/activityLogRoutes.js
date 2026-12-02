
const express = require("express");

const {
  getAdminActivityLogs,
  getCustomerActivityLogs,
} = require("../controllers/activityLogController");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// BOTH ACTIVITY LOG PAGES: ADMIN ONLY

// Admin's own activity logs
router.get(
  "/admin",
  protect,
  allowRoles("Admin"),
  getAdminActivityLogs
);

// Customer activity logs (Admin can monitor)
router.get(
  "/customers",
  protect,
  allowRoles("Admin"),
  getCustomerActivityLogs
);

module.exports = router;
