const express = require("express");

const {
  submitPaymentProof,
  getAllPaymentProofs,
  reviewPaymentProof,
  deletePaymentProofRecord,
  getMyPaymentProofs,
  getPaymentProofFile,
} = require("../controllers/paymentProofController");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

// Public file access (opened in a new browser tab / embedded as an image).
// Requires no auth header, same as the previous static /uploads route.
router.get("/file/:filename", getPaymentProofFile);

// Customer submits payment proof with actual file
router.post(
  "/",
  protect,
  allowRoles("Customer"),
  upload.single("proofFile"),
  submitPaymentProof
);
router.get(
  "/my",
  protect,
  allowRoles("Customer"),
  getMyPaymentProofs
);

// Admin views all payment proofs
router.get("/", protect, allowRoles("Admin"), getAllPaymentProofs);

// Admin approves or rejects payment proof
router.patch(
  "/:id/review",
  protect,
  allowRoles("Admin"),
  reviewPaymentProof
);

// Admin deletes a payment proof (and linked recorded payment, if any)
router.delete(
  "/:id",
  protect,
  allowRoles("Admin"),
  deletePaymentProofRecord
);

module.exports = router;
