const express = require("express");

const {
  recordPayment,
  getInvoicePayments,
  getMyInvoicePayments,
  getMyPayments,
  getAllPayments,
} = require("../controllers/paymentController");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.post("/", protect, allowRoles("Admin"), recordPayment);

router.get("/", protect, allowRoles("Admin"), getAllPayments);

router.get(
  "/invoice/:invoiceId",
  protect,
  allowRoles("Admin"),
  getInvoicePayments
);

// Customer views payments of their own invoice
router.get(
  "/my/:invoiceId",
  protect,
  allowRoles("Customer"),
  getMyInvoicePayments
);
// Customer views all their payments
router.get(
  "/my",
  protect,
  allowRoles("Customer"),
  getMyPayments
);
module.exports = router;