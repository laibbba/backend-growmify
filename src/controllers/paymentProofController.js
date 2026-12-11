const path = require("path");
const fs = require("fs");

const paymentProofService = require("../services/paymentProofService");
const { logActivity } = require("../services/activityLogService");
const Invoice = require("../models/Invoice");
const {
  savePaymentProof,
  streamPaymentProof,
  deletePaymentProof,
} = require("../services/fileStorageService");
const { paymentProofsDir } = require("../config/uploadPaths");

const submitPaymentProof = async (req, res) => {
  let storedFileName = null;

  try {
    const paymentMethod = req.body.paymentMethod;

    const isCash =
      paymentMethod === "Cash (Hand-to-Hand)";

    if (!isCash && !req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a payment proof file",
      });
    }

    // Persist the uploaded file in MongoDB GridFS so it remains
    // available after restarts / in serverless deployments.
    if (req.file) {
      storedFileName = await savePaymentProof(req.file);
    }

    const proofData = {
      ...req.body,
      proofFile: storedFileName || null,
    };

    const proof = await paymentProofService.submitPaymentProof(
      proofData,
      req.user._id
    );

    const invoiceId = proof.invoice?._id || proof.invoice || req.body.invoice;
    let invoiceNumber = proof.invoice?.invoiceNumber || "";
    if (!invoiceNumber && invoiceId) {
      const inv = await Invoice.findById(invoiceId)
        .select("invoiceNumber")
        .lean();
      invoiceNumber = inv?.invoiceNumber || "";
    }

    await logActivity({
      user: req.user._id,
      userName: req.user.name,
      userEmail: req.user.email,
      role: "Customer",
      action: "PAYMENT_SUBMITTED",
      module: "Payment",
      description: `Submitted payment of ${proof.amount} via ${proof.paymentMethod}${
        invoiceNumber ? ` for invoice ${invoiceNumber}` : ""
      }`,
      targetId: proof._id,
      targetName: invoiceNumber || String(proof._id),
      status: "Success",
      req,
      metadata: {
        invoiceId,
        invoiceNumber,
        amount: proof.amount,
        paymentMethod: proof.paymentMethod,
      },
    });

    res.status(201).json({
      success: true,
      message: isCash
        ? "Cash payment request submitted successfully"
        : "Payment proof submitted successfully",
      data: proof,
    });
  } catch (error) {
    // Do not leave an orphaned file if the proof record was not saved.
    if (storedFileName) {
      try {
        await deletePaymentProof(storedFileName);
      } catch (cleanupError) {
        console.error(
          "Failed to remove orphaned payment proof file:",
          cleanupError.message
        );
      }
    }

    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

const getAllPaymentProofs = async (req, res) => {
  try {
    const proofs = await paymentProofService.getAllPaymentProofs();

    res.status(200).json({
      success: true,
      data: proofs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const getMyPaymentProofs = async (req, res) => {
  try {
    const proofs = await paymentProofService.getMyPaymentProofs(
      req.user._id
    );

    res.status(200).json({
      success: true,
      data: proofs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const reviewPaymentProof = async (req, res) => {
  try {
    const proof = await paymentProofService.reviewPaymentProof(
      req.params.id,
      req.body,
      req.user._id
    );

    res.status(200).json({
      success: true,
      message: "Payment proof reviewed successfully",
      data: proof,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

const deletePaymentProofRecord = async (req, res) => {
  try {
    const deleted = await paymentProofService.deletePaymentProofRecord(
      req.params.id
    );

    await logActivity({
      user: req.user._id,
      userName: req.user.name,
      userEmail: req.user.email,
      role: req.user.role,
      action: "PAYMENT_PROOF_DELETED",
      module: "Payment",
      description: `Deleted payment proof ${req.params.id}`,
      targetId: deleted?._id || req.params.id,
      targetName: String(req.params.id),
      status: "Success",
      req,
    });

    res.status(200).json({
      success: true,
      message: "Payment proof deleted successfully",
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Serve a payment proof file.
// New files live in GridFS; legacy files uploaded before the switch are
// still served from the uploads directory when available.
const getPaymentProofFile = async (req, res) => {
  try {
    const rawFileName = req.params.filename || "";

    if (rawFileName.includes("/") || rawFileName.includes("\\")) {
      return res.status(400).json({
        success: false,
        message: "Invalid file name",
      });
    }

    const fileName = path.basename(rawFileName);

    const servedFromDb = await streamPaymentProof(fileName, res);

    if (servedFromDb) return;

    const legacyPath = path.join(paymentProofsDir, fileName);

    if (fs.existsSync(legacyPath)) {
      return res.sendFile(legacyPath);
    }

    return res.status(404).json({
      success: false,
      message: "Payment proof file not found",
    });
  } catch (error) {
    if (res.headersSent) {
      res.destroy();
      return;
    }

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  submitPaymentProof,
  getAllPaymentProofs,
  reviewPaymentProof,
  deletePaymentProofRecord,
  getMyPaymentProofs,
  getPaymentProofFile,
};
