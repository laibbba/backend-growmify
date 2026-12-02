
const express = require("express");

const {
  createInvoice,
  getAllInvoices,
  getInvoiceById,
  getMyInvoices,
  logInvoiceView,
  logInvoicePrint,
  updateInvoice,
  deleteInvoice,
} = require("../controllers/invoiceController");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// Admin only
router.post("/", protect, allowRoles("Admin"), createInvoice);
router.get("/", protect, allowRoles("Admin"), getAllInvoices);

// Admin invoice view activity log
router.post("/:id/view", protect, allowRoles("Admin"), logInvoiceView);

// Invoice print / Save as PDF activity log (Admin + Customer)
router.post(
  "/:id/print",
  protect,
  allowRoles("Admin", "Customer"),
  logInvoicePrint
);

router.put("/:id", protect, allowRoles("Admin"), updateInvoice);
router.delete("/:id", protect, allowRoles("Admin"), deleteInvoice);

// Customer can view their own sent invoices
router.get("/my", protect, allowRoles("Customer"), getMyInvoices);

// Customer invoice view activity log
router.post(
  "/:id/view-customer",
  protect,
  allowRoles("Customer"),
  logInvoiceView
);

// Admin can view invoice details
router.get("/:id", protect, allowRoles("Admin"), getInvoiceById);

module.exports = router;
