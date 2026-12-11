
const Invoice = require("../models/Invoice");
const Payment = require("../models/Payment");
const PaymentProof = require("../models/PaymentProof");
const User = require("../models/User");

const getDashboardSummary = async () => {
  const [
    invoices,
    paymentTotals,
    recentPayments,
    pendingPaymentProofs,
    rejectedPaymentProofs,
    recentCustomers,
  ] = await Promise.all([
    Invoice.find()
      .populate("customer", "name email")
      .sort({ createdAt: -1 }),

    Payment.aggregate([
      {
        $group: {
          _id: "$invoice",
          total: { $sum: "$amountReceived" },
        },
      },
    ]),

    // Actual recorded payments only
    Payment.find()
      .populate("invoice", "invoiceNumber billingMonth")
      .populate("customer", "name email")
      .sort({ paymentDate: -1 })
      .limit(5)
      .lean(),

    // Pending payment proof requests
    PaymentProof.find({ status: "Pending" })
      .populate("invoice", "invoiceNumber billingMonth")
      .populate("customer", "name email")
      .sort({ createdAt: -1 })
      .limit(5),

    // Rejected payment proof requests
    PaymentProof.find({ status: "Rejected" })
      .populate("invoice", "invoiceNumber billingMonth")
      .populate("customer", "name email")
      .sort({ createdAt: -1 })
      .limit(5),

    // Recently registered customers
    User.find({ role: "Customer", isDeleted: { $ne: true } })
      .select("name email phone city createdAt")
      .sort({ createdAt: -1 })
      .limit(5),
  ]);

  const paymentMap = new Map(
    paymentTotals.map((payment) => [
      payment._id.toString(),
      payment.total,
    ])
  );

  // Calculate from the same invoice set so totals stay consistent
  // (ignores orphaned payments and clamps overpayments to billed amount).
  const { totalReceived, outstandingAmount } = invoices.reduce(
    (acc, invoice) => {
      const billed = Number(invoice.totalAmount || 0);
      const paid = Number(paymentMap.get(invoice._id.toString()) || 0);
      acc.totalReceived += Math.min(paid, billed);
      acc.outstandingAmount += Math.max(billed - paid, 0);
      return acc;
    },
    { totalReceived: 0, outstandingAmount: 0 }
  );

  const recentInvoiceIds = recentPayments
    .map((p) => p.invoice?._id || p.invoice)
    .filter(Boolean);

  const relatedProofs = recentInvoiceIds.length
    ? await PaymentProof.find({ invoice: { $in: recentInvoiceIds } })
        .select("invoice customer status createdAt")
        .sort({ createdAt: -1 })
        .lean()
    : [];

  const recentPaymentsWithProofStatus = recentPayments.map((payment) => {
    const invId = String(payment.invoice?._id || payment.invoice || "");
    const custId = String(payment.customer?._id || payment.customer || "");

    const matchingProof = relatedProofs.find(
      (proof) =>
        String(proof.invoice) === invId &&
        (!custId || String(proof.customer) === custId)
    );

    return {
      ...payment,
      proofStatus: matchingProof ? matchingProof.status : "Not Submitted",
    };
  });

  return {
    totalInvoices: invoices.length,

    paidInvoices: invoices.filter(
      (invoice) => invoice.status === "Paid"
    ).length,

    pendingInvoices: invoices.filter(
      (invoice) => invoice.status === "Pending"
    ).length,

    partiallyPaidInvoices: invoices.filter(
      (invoice) => invoice.status === "Partially Paid"
    ).length,

    totalReceived,
    outstandingAmount,

    recentInvoices: invoices.slice(0, 3),

    recentPayments: recentPaymentsWithProofStatus,
    pendingPaymentProofs,
    rejectedPaymentProofs,
    recentCustomers,
  };
};

module.exports = { getDashboardSummary };
  