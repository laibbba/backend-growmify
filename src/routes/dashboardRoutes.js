
const express = require("express");

const {
  getDashboardSummary,
} = require("../controllers/dashboardController");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get(
  "/",
  protect,
  allowRoles("Admin"),
  getDashboardSummary
);

module.exports = router;
