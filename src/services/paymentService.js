const Payment = require("../models/Payment");
const Invoice = require("../models/Invoice");
const PaymentProof = require("../models/PaymentProof");

const {
  sendCustomerNotification,
} = require("../utils/notificationService");

const {
  notifyCustomer,
} = require("./inAppNotificationService");

// ==========================================
// RECORD PAYMENT (ADMIN)
// ==========================================
const recordPayment = async (paymentData, adminId) => {
  const {
    invoiceId,
    amountReceived,
    paymentDate,
    paymentMethod,
    reference,
  } = paymentData;

  if (
    !invoiceId ||
    !amountReceived ||
    !paymentDate ||
    !paymentMethod
  ) {
    throw new Error(
      "Please provide all required payment details"
    );
  }

  if (Number(amountReceived) <= 0) {
    throw new Error("Payment amount must be greater than zero");
  }

  const invoice = await Invoice.findById(invoiceId);

  if (!invoice) {
    throw new Error("Invoice not found");
  }

  if (invoice.deliveryStatus !== "Sent") {
    throw new Error(
      "Payment can only be recorded for sent invoices"
    );
  }

  const previousPayments = await Payment.find({
    invoice: invoiceId,
  });

  const totalReceived = previousPayments.reduce(
    (sum, payment) => sum + payment.amountReceived,
    0
  );

  const balance = invoice.totalAmount - totalReceived;

  if (Number(amountReceived) > balance) {
    throw new Error(
      `Payment exceeds remaining balance of ${balance}`
    );
  }

  const payment = await Payment.create({
    invoice: invoice._id,
    customer: invoice.customer,
    amountReceived: Number(amountReceived),
    paymentDate,
    paymentMethod,
    reference: reference || "",
    recordedBy: adminId,
  });

  const newTotalReceived =
    totalReceived + Number(amountReceived);

  invoice.status =
    newTotalReceived >= invoice.totalAmount
      ? "Paid"
      : "Partially Paid";

  await invoice.save();

  // ==========================================
  // EMAIL NOTIFICATION
  // ==========================================
  try {
    await sendCustomerNotification(
      invoice.customer,
      `Payment Recorded - Invoice ${invoice.invoiceNumber} | Growmify`,
      `Hello,

A payment has been recorded against your invoice.

Invoice Number: ${invoice.invoiceNumber}
Amount Received: PKR ${Number(amountReceived).toLocaleString("en-PK")}
Payment Date: ${new Date(paymentDate).toLocaleDateString()}
Payment Method: ${paymentMethod}
Reference: ${reference || "N/A"}

Invoice Status: ${invoice.status}
Total Invoice Amount: PKR ${Number(invoice.totalAmount).toLocaleString("en-PK")}

Thank you,
Growmify`
    );
  } catch (error) {
    console.error(
      "Payment email notification failed:",
      error.message
    );
  }

  // ==========================================
  // IN-APP NOTIFICATION
  // ==========================================
  try {
    await notifyCustomer(invoice.customer, {
      title: "Payment Recorded",
      message: `PKR ${Number(
        amountReceived
      ).toLocaleString()} payment has been recorded against invoice ${
        invoice.invoiceNumber
      }. Invoice status: ${invoice.status}.`,
      type: "Payment",
      relatedInvoice: invoice._id,
      relatedPayment: payment._id,
    });
  } catch (error) {
    console.error(
      "Payment in-app notification failed:",
      error.message
    );
  }

  return payment;
};

// ==========================================
// GET INVOICE PAYMENTS (ADMIN)
// ==========================================
const getInvoicePayments = async (invoiceId) => {
  const invoice = await Invoice.findById(invoiceId);

  if (!invoice) {
    throw new Error("Invoice not found");
  }

  return await Payment.find({ invoice: invoiceId })
    .populate("recordedBy", "name email")
    .sort({ paymentDate: -1 });
};

// ==========================================
// GET CUSTOMER INVOICE PAYMENTS
// ==========================================
const getMyInvoicePayments = async (
  invoiceId,
  customerId
) => {
  const invoice = await Invoice.findOne({
    _id: invoiceId,
    customer: customerId,
    deliveryStatus: "Sent",
  });

  if (!invoice) {
    throw new Error("Invoice not found");
  }

  return await Payment.find({
    invoice: invoiceId,
    customer: customerId,
  }).sort({ paymentDate: -1 });
};

// ==========================================
// GET CUSTOMER PAYMENT HISTORY
// ==========================================
const getMyPayments = async (customerId) => {
  const payments = await Payment.find({
    customer: customerId,
  })
    .populate(
      "invoice",
      "invoiceNumber totalAmount billingMonth status"
    )
    .sort({ paymentDate: -1 })
    .lean();

  const proofs = await PaymentProof.find({
    customer: customerId,
  })
    .populate(
      "invoice",
      "invoiceNumber totalAmount billingMonth status"
    )
    .lean();

  const proofMap = new Map(
    proofs
      .filter((proof) => proof.payment)
      .map((proof) => [
        proof.payment.toString(),
        proof.status,
      ])
  );

  const paymentHistory = payments.map((payment) => ({
    ...payment,
    proofStatus:
      proofMap.get(payment._id.toString()) ||
      "Not Submitted",
    paymentStatus: payment.invoice?.status || "Pending",
  }));

  const additionalProofs = proofs
    .filter(
      (proof) =>
        !proof.payment &&
        ["Pending", "Rejected"].includes(proof.status)
    )
    .map((proof) => ({
      _id: `proof-${proof._id}`,
      invoice: proof.invoice,
      amountReceived: proof.amount,
      paymentDate: proof.paymentDate,
      paymentMethod: proof.paymentMethod,
      proofStatus: proof.status,
      paymentStatus: "Not Recorded",
      isProofOnly: true,
    }));

  return [...paymentHistory, ...additionalProofs].sort(
    (a, b) =>
      new Date(b.paymentDate) - new Date(a.paymentDate)
  );
};

// ADMIN: GET ALL PAYMENTS
const getAllPayments = async () => {
  return Payment.find({})
    .select("invoice amountReceived paymentDate paymentMethod reference")
    .sort({ paymentDate: -1 })
    .lean();
};

module.exports = {
  recordPayment,
  getInvoicePayments,
  getMyInvoicePayments,
  getMyPayments,
  getAllPayments,
};