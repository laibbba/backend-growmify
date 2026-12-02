
const paymentProofService = require("../services/paymentProofService");

const submitPaymentProof = async (req, res) => {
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

    const proofData = {
      ...req.body,
      proofFile: req.file?.filename || null,
    };

    const proof = await paymentProofService.submitPaymentProof(
      proofData,
      req.user._id
    );

    res.status(201).json({
      success: true,
      message: isCash
        ? "Cash payment request submitted successfully"
        : "Payment proof submitted successfully",
      data: proof,
    });
  } catch (error) {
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

module.exports = {
  submitPaymentProof,
  getAllPaymentProofs,
  reviewPaymentProof,
  getMyPaymentProofs,
};
