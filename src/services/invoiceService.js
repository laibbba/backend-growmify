
const Invoice = require("../models/Invoice");
const User = require("../models/User");

const {
  sendCustomerNotification,
} = require("../utils/notificationService");

const {
  buildInvoiceEmail,
  formatDate,
  formatBillingMonth,
  formatAmount,
} = require("../utils/emailTemplates");

const {
  notifyCustomer,
} = require("./inAppNotificationService");

const CUSTOMER_FIELDS = "name email address city phone";

// ==========================================
// CREATE INVOICE
// ==========================================
const createInvoice = async (invoiceData) => {
  const {
    invoiceNumber,
    customer,
    billingMonth,
    invoiceDate,
    dueDate,
    rentAmount,
    totalAmount,
    items = [],
  } = invoiceData;

  if (
    !invoiceNumber ||
    !customer ||
    !billingMonth ||
    !invoiceDate ||
    !dueDate ||
    rentAmount === undefined ||
    totalAmount === undefined
  ) {
    throw new Error("Please provide all required invoice details");
  }

  if (!Array.isArray(items)) {
    throw new Error("Invoice items must be an array");
  }

  const customerExists = await User.findOne({
    _id: customer,
    role: "Customer",
  });

  if (!customerExists) {
    throw new Error("Customer not found");
  }

  const existingInvoice = await Invoice.findOne({
    invoiceNumber,
  });

  if (existingInvoice) {
    throw new Error("Invoice number already exists");
  }

  return await Invoice.create({
    invoiceNumber,
    customer,
    billingMonth,
    invoiceDate,
    dueDate,
    rentAmount,
    totalAmount,
    items,
    status: "Pending",
    deliveryStatus: "Draft",
  });
};

// ==========================================
// GET ALL INVOICES
// ==========================================
const getAllInvoices = async () => {
  return await Invoice.find()
    .populate("customer", CUSTOMER_FIELDS)
    .sort({ createdAt: -1 });
};

// ==========================================
// GET CUSTOMER INVOICES
// ==========================================
const getMyInvoices = async (customerId) => {
  return await Invoice.find({
    customer: customerId,
    deliveryStatus: "Sent",
  })
    .populate("customer", CUSTOMER_FIELDS)
    .sort({ createdAt: -1 });
};

// ==========================================
// GET INVOICE BY ID
// ==========================================
const getInvoiceById = async (id) => {
  const invoice = await Invoice.findById(id)
    .populate("customer", CUSTOMER_FIELDS);

  if (!invoice) {
    throw new Error("Invoice not found");
  }

  return invoice;
};

// ==========================================
// UPDATE INVOICE
// ==========================================
const updateInvoice = async (id, updateData) => {
  const allowedFields = [
    "invoiceNumber",
    "customer",
    "billingMonth",
    "invoiceDate",
    "dueDate",
    "rentAmount",
    "totalAmount",
    "items",
    "status",
    "deliveryStatus",
  ];

  const updates = {};

  allowedFields.forEach((field) => {
    if (updateData[field] !== undefined) {
      updates[field] = updateData[field];
    }
  });

  if (
    updates.items !== undefined &&
    !Array.isArray(updates.items)
  ) {
    throw new Error("Invoice items must be an array");
  }

  // Get old invoice before updating
  const oldInvoice = await Invoice.findById(id);

  if (!oldInvoice) {
    throw new Error("Invoice not found");
  }

  // Update invoice
  const invoice = await Invoice.findByIdAndUpdate(
    id,
    updates,
    {
      new: true,
      runValidators: true,
    }
  ).populate("customer", CUSTOMER_FIELDS);

  if (!invoice) {
    throw new Error("Invoice not found");
  }

  // ==========================================
  // NOTIFICATIONS FOR SENT INVOICES
  // ==========================================
  if (invoice.deliveryStatus === "Sent") {
    const isNewlySent =
      oldInvoice.deliveryStatus !== "Sent";

    const hasDetailsChanged = Object.keys(updates).some(
      (field) => {
        if (field === "deliveryStatus") return false;

        return (
          JSON.stringify(oldInvoice[field]) !==
          JSON.stringify(updates[field])
        );
      }
    );

    if (isNewlySent || hasDetailsChanged) {
      const { subject, text, html } = buildInvoiceEmail({
        invoice,
        isNewlySent,
      });

      // EMAIL NOTIFICATION
      try {
        await sendCustomerNotification(
          invoice.customer._id,
          subject,
          text,
          html
        );
      } catch (error) {
        console.error(
          "Invoice email notification failed:",
          error.message
        );
      }

      // IN-APP NOTIFICATION
      try {
        await notifyCustomer(invoice.customer._id, {
          title: isNewlySent
            ? "New Invoice Received"
            : "Invoice Updated",

          message: isNewlySent
            ? `Invoice ${invoice.invoiceNumber} for ${formatBillingMonth(
                invoice.billingMonth
              )} has been sent. Total amount: ${formatAmount(
                invoice.totalAmount
              )}. Due date: ${formatDate(invoice.dueDate)}.`
            : `Invoice ${invoice.invoiceNumber} has been updated. Total amount: ${formatAmount(
                invoice.totalAmount
              )}. Due date: ${formatDate(invoice.dueDate)}.`,

          type: "Invoice",
          relatedInvoice: invoice._id,
        });
      } catch (error) {
        console.error(
          "Invoice in-app notification failed:",
          error.message
        );
      }
    }
  }

  return invoice;
};

// ==========================================
// DELETE INVOICE
// ==========================================
const deleteInvoice = async (id) => {
  const invoice = await Invoice.findByIdAndDelete(id);

  if (!invoice) {
    throw new Error("Invoice not found");
  }

  return invoice;
};

module.exports = {
  createInvoice,
  getAllInvoices,
  getInvoiceById,
  getMyInvoices,
  updateInvoice,
  deleteInvoice,
};
