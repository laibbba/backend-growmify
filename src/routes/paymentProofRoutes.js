
const express = require("express");

const {
  submitPaymentProof,
  getAllPaymentProofs,
  reviewPaymentProof,
  getMyPaymentProofs,
} = require("../controllers/paymentProofController");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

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

module.exports = router;
