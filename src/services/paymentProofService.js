
const PaymentProof = require("../models/PaymentProof");
const Payment = require("../models/Payment");
const Invoice = require("../models/Invoice");
const User = require("../models/User");

const {
  sendAdminNotification,
  sendCustomerNotification,
} = require("../utils/notificationService");

const {
  notifyAdmin,
  notifyCustomer,
} = require("./inAppNotificationService");

// ==========================================
// SUBMIT PAYMENT PROOF / CASH REQUEST
// ==========================================
const submitPaymentProof = async (proofData, customerId) => {
  const {
    invoiceId,
    amount,
    paymentDate,
    paymentMethod,
    proofFile,
  } = proofData;

  const isCash = paymentMethod === "Cash (Hand-to-Hand)";

  // Required fields validation
  if (
    !invoiceId ||
    !amount ||
    !paymentDate ||
    !paymentMethod ||
    (!isCash && !proofFile)
  ) {
    throw new Error(
      "Please provide all required payment proof details"
    );
  }

  // Amount validation
  if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    throw new Error("Amount must be greater than zero");
  }

  // Find invoice
  const invoice = await Invoice.findById(invoiceId);

  if (!invoice) {
    throw new Error("Invoice not found");
  }

  // Customer ownership validation
  if (invoice.customer.toString() !== customerId.toString()) {
    throw new Error(
      "You cannot submit proof for another customer's invoice"
    );
  }

  // Invoice must be sent
  if (invoice.deliveryStatus !== "Sent") {
    throw new Error(
      "Payment proof can only be submitted for sent invoices"
    );
  }

  // Paid invoice validation
  if (invoice.status === "Paid") {
    throw new Error("This invoice is already fully paid");
  }

  // Prevent duplicate pending proofs
  const existingPendingProof = await PaymentProof.findOne({
    invoice: invoiceId,
    status: "Pending",
  });

  if (existingPendingProof) {
    throw new Error(
      "A payment proof is already pending for this invoice"
    );
  }

  // Calculate remaining balance
  const previousPayments = await Payment.find({
    invoice: invoice._id,
  });

  const totalReceived = previousPayments.reduce(
    (sum, payment) => sum + payment.amountReceived,
    0
  );

  const balance = invoice.totalAmount - totalReceived;

  // Amount cannot exceed remaining balance
  if (Number(amount) > balance) {
    throw new Error(
      `Amount exceeds remaining balance of ${balance}`
    );
  }

  // Create payment proof / cash request
  const proof = await PaymentProof.create({
    invoice: invoiceId,
    customer: customerId,
    amount: Number(amount),
    paymentDate,
    paymentMethod,
    proofFile: proofFile || null,
  });

  // Get customer information
  let customer;

  try {
    customer = await User.findById(customerId);
  } catch (error) {
    console.error("Customer lookup failed:", error.message);
  }

  // Notification content
  const notificationTitle = isCash
    ? `Cash Payment Request - ${invoice.invoiceNumber}`
    : `Payment Proof Submitted - ${invoice.invoiceNumber}`;

  const notificationDescription = isCash
    ? "A customer has submitted a hand-to-hand cash payment request."
    : "A customer has submitted a payment proof.";

  // ==========================================
  // EMAIL NOTIFICATION TO ADMIN
  // ==========================================
  try {
    await sendAdminNotification(
      notificationTitle,
      `
Hello Admin,

${notificationDescription}

Customer: ${customer?.name || "Unknown"}
Customer Email: ${customer?.email || "Unavailable"}

Invoice Number: ${invoice.invoiceNumber}
Payment Amount: PKR ${amount}
Payment Date: ${paymentDate}
Payment Method: ${paymentMethod}

Status: Pending Review

${
  isCash
    ? "Please confirm that the cash has physically been received before approving this request."
    : "Please log in to Growmify to review this payment proof."
}

Regards,
Growmify Invoice System
      `
    );
  } catch (error) {
    console.error(
      "Payment notification email failed:",
      error.message
    );
  }

  // ==========================================
  // IN-APP NOTIFICATION TO ADMIN
  // ==========================================
  await notifyAdmin({
    title: isCash
      ? "New Cash Payment Request"
      : "New Payment Proof",

    message: isCash
      ? `${customer?.name || "A customer"} submitted a hand-to-hand cash payment request of PKR ${Number(
          amount
        ).toLocaleString()} for invoice ${invoice.invoiceNumber}. Please confirm cash receipt.`
      : `${customer?.name || "A customer"} submitted PKR ${Number(
          amount
        ).toLocaleString()} payment proof for invoice ${invoice.invoiceNumber}.`,

    type: "PaymentProof",
    relatedInvoice: invoice._id,
    relatedPaymentProof: proof._id,
  });

  return proof;
};

// ==========================================
// GET ALL PAYMENT PROOFS (ADMIN)
// ==========================================
const getAllPaymentProofs = async () => {
  return await PaymentProof.find()
    .populate("invoice")
    .populate("customer", "name email")
    .sort({ createdAt: -1 })
    .lean();
};

// ==========================================
// REVIEW PAYMENT PROOF / CASH REQUEST
// ==========================================
const reviewPaymentProof = async (
  proofId,
  reviewData,
  adminId
) => {
  const { status, reviewNote } = reviewData;

  if (!["Approved", "Rejected"].includes(status)) {
    throw new Error("Status must be Approved or Rejected");
  }

  const proof = await PaymentProof.findById(proofId);

  if (!proof) {
    throw new Error("Payment proof not found");
  }

  if (proof.status !== "Pending") {
    throw new Error(
      "This payment proof has already been reviewed"
    );
  }

  const invoice = await Invoice.findById(proof.invoice);

  if (!invoice) {
    throw new Error("Invoice not found");
  }

  const isCash = proof.paymentMethod === "Cash (Hand-to-Hand)";
  const paymentLabel = isCash ? "Cash Payment" : "Payment Proof";

  // Store payment reference for notification
  let approvedPayment = null;

  // ==========================================
  // APPROVAL PROCESS
  // ==========================================
  if (status === "Approved") {
    const previousPayments = await Payment.find({
      invoice: invoice._id,
    });

    const totalReceived = previousPayments.reduce(
      (sum, payment) => sum + payment.amountReceived,
      0
    );

    const balance = invoice.totalAmount - totalReceived;

    if (proof.amount > balance) {
      throw new Error(
        "Payment proof amount exceeds remaining balance"
      );
    }

    // Actual payment is created only after Admin approval
    const payment = await Payment.create({
      invoice: invoice._id,
      customer: proof.customer,
      amountReceived: proof.amount,
      paymentDate: proof.paymentDate,
      paymentMethod: proof.paymentMethod,
      reference: "",
      recordedBy: adminId,
    });

    approvedPayment = payment;

    // Link approved proof with its payment
    proof.payment = payment._id;

    const newTotal = totalReceived + proof.amount;

    invoice.status =
      newTotal >= invoice.totalAmount
        ? "Paid"
        : "Partially Paid";

    await invoice.save();
  }

  // ==========================================
  // UPDATE PROOF REVIEW DETAILS
  // ==========================================
  proof.status = status;
  proof.reviewedBy = adminId;
  proof.reviewNote = reviewNote || "";

  await proof.save();

  // ==========================================
  // EMAIL NOTIFICATION TO CUSTOMER
  // ==========================================
  try {
    const subject =
      `${paymentLabel} ${status} - Invoice ${invoice.invoiceNumber}`;

    const message = `
Hello Customer,

Your submitted ${paymentLabel.toLowerCase()} has been reviewed.

Invoice Number: ${invoice.invoiceNumber}
Submitted Amount: PKR ${proof.amount}
Payment Date: ${proof.paymentDate}
Payment Method: ${proof.paymentMethod}

Review Status: ${status}
Invoice Status: ${invoice.status}

Admin Note:
${proof.reviewNote || "No additional note provided."}

${
  status === "Approved"
    ? "Your payment has been recorded successfully."
    : "Your request was rejected. Please review the admin note and contact the admin if you need clarification."
}

Regards,
Growmify Invoice System
    `;

    await sendCustomerNotification(
      proof.customer,
      subject,
      message
    );
  } catch (error) {
    console.error(
      "Payment review email notification failed:",
      error.message
    );
  }

  // ==========================================
  // IN-APP NOTIFICATION TO CUSTOMER
  // ==========================================
  try {
    await notifyCustomer(proof.customer, {
      title:
        status === "Approved"
          ? isCash
            ? "Cash Payment Confirmed"
            : "Payment Proof Approved"
          : isCash
            ? "Cash Payment Request Rejected"
            : "Payment Proof Rejected",

      message:
        status === "Approved"
          ? `Your payment of PKR ${Number(
              proof.amount
            ).toLocaleString()} for invoice ${
              invoice.invoiceNumber
            } has been approved. Invoice status: ${invoice.status}.`
          : `Your ${paymentLabel.toLowerCase()} of PKR ${Number(
              proof.amount
            ).toLocaleString()} for invoice ${
              invoice.invoiceNumber
            } was rejected. Reason: ${
              proof.reviewNote || "No reason provided."
            }`,

      type: "PaymentProof",
      relatedInvoice: invoice._id,
      relatedPayment: approvedPayment
        ? approvedPayment._id
        : null,
      relatedPaymentProof: proof._id,
    });
  } catch (error) {
    console.error(
      "Customer in-app notification failed:",
      error.message
    );
  }

  return proof;
};

// ==========================================
// GET MY PAYMENT PROOFS (CUSTOMER)
// ==========================================
const getMyPaymentProofs = async (customerId) => {
  return await PaymentProof.find({
    customer: customerId,
  })
    .populate("invoice", "invoiceNumber")
    .sort({ createdAt: -1 })
    .lean();
};

module.exports = {
  submitPaymentProof,
  getAllPaymentProofs,
  reviewPaymentProof,
  getMyPaymentProofs,
};
