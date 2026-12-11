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

const { buildSimpleEmail, formatDate, formatAmount } = require("../utils/emailTemplates");
const { deletePaymentProof: deleteStoredPaymentProofFile } = require("./fileStorageService");

const formatMethod = (method) => method || "N/A";

const recalculateInvoiceStatus = async (invoiceId) => {
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) return null;

  const payments = await Payment.find({ invoice: invoiceId }).select("amountReceived");
  const totalReceived = payments.reduce((sum, p) => sum + Number(p.amountReceived || 0), 0);

  invoice.status = totalReceived <= 0
    ? "Pending"
    : totalReceived >= Number(invoice.totalAmount || 0)
      ? "Paid"
      : "Partially Paid";

  await invoice.save();
  return invoice;
};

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

  if (
    !invoiceId ||
    !amount ||
    !paymentDate ||
    !paymentMethod ||
    (!isCash && !proofFile)
  ) {
    throw new Error("Please provide all required payment proof details");
  }

  if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    throw new Error("Amount must be greater than zero");
  }

  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) {
    throw new Error("Invoice not found");
  }

  if (invoice.customer.toString() !== customerId.toString()) {
    throw new Error("You cannot submit proof for another customer's invoice");
  }

  if (invoice.deliveryStatus !== "Sent") {
    throw new Error("Payment proof can only be submitted for sent invoices");
  }

  if (invoice.status === "Paid") {
    throw new Error("This invoice is already fully paid");
  }

  const existingPendingProof = await PaymentProof.findOne({
    invoice: invoiceId,
    status: "Pending",
  });

  if (existingPendingProof) {
    throw new Error("A payment proof is already pending for this invoice");
  }

  const previousPayments = await Payment.find({ invoice: invoice._id });
  const totalReceived = previousPayments.reduce(
    (sum, payment) => sum + payment.amountReceived,
    0
  );
  const balance = invoice.totalAmount - totalReceived;

  if (Number(amount) > balance) {
    throw new Error(`Amount exceeds remaining balance of ${balance}`);
  }

  const proof = await PaymentProof.create({
    invoice: invoiceId,
    customer: customerId,
    amount: Number(amount),
    paymentDate,
    paymentMethod,
    proofFile: proofFile || null,
  });

  let customer;
  try {
    customer = await User.findById(customerId).select("name email");
  } catch (error) {
    console.error("Customer lookup failed:", error.message);
  }

  const subject = isCash
    ? `Cash Payment Request - ${invoice.invoiceNumber} | Growmify`
    : `Payment Proof Submitted - ${invoice.invoiceNumber} | Growmify`;

  const { text, html } = buildSimpleEmail({
    title: isCash ? "Cash Payment Request" : "Payment Proof Submitted",
    greeting: "Hello Admin",
    introLines: [
      isCash
        ? "A customer has submitted a hand-to-hand cash payment request."
        : "A customer has submitted a payment proof.",
    ],
    fields: [
      { label: "Customer", value: customer?.name || "Unknown" },
      { label: "Customer Email", value: customer?.email || "Unavailable" },
      { label: "Invoice Number", value: invoice.invoiceNumber },
      { label: "Payment Amount", value: formatAmount(amount) },
      { label: "Payment Date", value: formatDate(paymentDate) },
      { label: "Payment Method", value: formatMethod(paymentMethod) },
      { label: "Status", value: "Pending Review" },
    ],
    outroLines: [
      isCash
        ? "Please confirm that the cash has physically been received before approving this request."
        : "Please log in to Growmify to review this payment proof.",
    ],
  });

  try {
    await sendAdminNotification(subject, text, html);
  } catch (error) {
    console.error("Payment notification email failed:", error.message);
  }

  await notifyAdmin({
    title: isCash ? "New Cash Payment Request" : "New Payment Proof",
    message: isCash
      ? `${customer?.name || "A customer"} submitted a hand-to-hand cash payment request of ${formatAmount(
          amount
        )} for invoice ${invoice.invoiceNumber}. Please confirm cash receipt.`
      : `${customer?.name || "A customer"} submitted ${formatAmount(
          amount
        )} payment proof for invoice ${invoice.invoiceNumber}.`,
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
const reviewPaymentProof = async (proofId, reviewData, adminId) => {
  const { status, reviewNote } = reviewData;

  if (!["Approved", "Rejected"].includes(status)) {
    throw new Error("Status must be Approved or Rejected");
  }

  const proof = await PaymentProof.findById(proofId);
  if (!proof) {
    throw new Error("Payment proof not found");
  }

  if (proof.status !== "Pending") {
    throw new Error("This payment proof has already been reviewed");
  }

  const invoice = await Invoice.findById(proof.invoice);
  if (!invoice) {
    throw new Error("Invoice not found");
  }

  const isCash = proof.paymentMethod === "Cash (Hand-to-Hand)";
  const paymentLabel = isCash ? "Cash Payment" : "Payment Proof";

  let approvedPayment = null;

  if (status === "Approved") {
    const previousPayments = await Payment.find({ invoice: invoice._id });
    const totalReceived = previousPayments.reduce(
      (sum, payment) => sum + payment.amountReceived,
      0
    );
    const balance = invoice.totalAmount - totalReceived;

    if (proof.amount > balance) {
      throw new Error("Payment proof amount exceeds remaining balance");
    }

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
    proof.payment = payment._id;

    const newTotal = totalReceived + proof.amount;
    invoice.status = newTotal >= invoice.totalAmount ? "Paid" : "Partially Paid";
    await invoice.save();
  }

  proof.status = status;
  proof.reviewedBy = adminId;
  proof.reviewNote = reviewNote || "";
  await proof.save();

  try {
    const subject = `${paymentLabel} ${status} - Invoice ${invoice.invoiceNumber} | Growmify`;

    const { text, html } = buildSimpleEmail({
      title: `${paymentLabel} ${status}`,
      greeting: "Hello Customer",
      introLines: [`Your submitted ${paymentLabel.toLowerCase()} has been reviewed.`],
      fields: [
        { label: "Invoice Number", value: invoice.invoiceNumber },
        { label: "Submitted Amount", value: formatAmount(proof.amount) },
        { label: "Payment Date", value: formatDate(proof.paymentDate) },
        { label: "Payment Method", value: formatMethod(proof.paymentMethod) },
        { label: "Review Status", value: status },
        { label: "Invoice Status", value: invoice.status || "Pending" },
        { label: "Admin Note", value: proof.reviewNote || "No additional note provided." },
      ],
      outroLines: [
        status === "Approved"
          ? "Your payment has been recorded successfully."
          : "Your request was rejected. Please review the admin note and contact the admin if you need clarification.",
      ],
    });

    await sendCustomerNotification(proof.customer, subject, text, html);
  } catch (error) {
    console.error("Payment review email notification failed:", error.message);
  }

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
          ? `Your payment of ${formatAmount(proof.amount)} for invoice ${
              invoice.invoiceNumber
            } has been approved. Invoice status: ${invoice.status}.`
          : `Your ${paymentLabel.toLowerCase()} of ${formatAmount(proof.amount)} for invoice ${
              invoice.invoiceNumber
            } was rejected. Reason: ${proof.reviewNote || "No reason provided."}`,
      type: "PaymentProof",
      relatedInvoice: invoice._id,
      relatedPayment: approvedPayment ? approvedPayment._id : null,
      relatedPaymentProof: proof._id,
    });
  } catch (error) {
    console.error("Customer in-app notification failed:", error.message);
  }

  return proof;
};

// ==========================================
// DELETE PAYMENT PROOF (ADMIN)
// ==========================================
const deletePaymentProofRecord = async (proofId) => {
  const proof = await PaymentProof.findById(proofId);
  if (!proof) {
    throw new Error("Payment proof not found");
  }

  const invoiceId = proof.invoice;
  const linkedPaymentId = proof.payment;
  const proofFile = proof.proofFile;

  // If this proof was approved, remove the linked payment record too,
  // then recalculate invoice status so totals stay consistent.
  if (linkedPaymentId) {
    await Payment.findByIdAndDelete(linkedPaymentId);
  }

  await PaymentProof.findByIdAndDelete(proofId);

  if (linkedPaymentId && invoiceId) {
    await recalculateInvoiceStatus(invoiceId);
  }

  if (proofFile) {
    try {
      await deleteStoredPaymentProofFile(proofFile);
    } catch (error) {
      console.error("Failed to delete stored proof file:", error.message);
    }
  }

  return { _id: proofId };
};

// ==========================================
// GET MY PAYMENT PROOFS (CUSTOMER)
// ==========================================
const getMyPaymentProofs = async (customerId) => {
  return await PaymentProof.find({ customer: customerId })
    .populate("invoice", "invoiceNumber")
    .sort({ createdAt: -1 })
    .lean();
};

module.exports = {
  submitPaymentProof,
  getAllPaymentProofs,
  reviewPaymentProof,
  deletePaymentProofRecord,
  getMyPaymentProofs,
};
