
const invoiceService = require("../services/invoiceService");
const { logActivity } = require("../services/activityLogService");

// CREATE INVOICE + ACTIVITY LOG
const createInvoice = async (req, res) => {
  try {
    const invoice = await invoiceService.createInvoice(req.body);

    await logActivity({
      user: req.user._id,
      userName: req.user.name,
      userEmail: req.user.email,
      role: req.user.role,
      action: "INVOICE_CREATED",
      module: "Invoice",
      description: `Created invoice ${invoice.invoiceNumber}`,
      targetId: invoice._id,
      targetName: invoice.invoiceNumber,
      status: "Success",
      req,
      metadata: {
        customer: invoice.customer,
        totalAmount: invoice.totalAmount,
        deliveryStatus: invoice.deliveryStatus,
      },
    });

    if (invoice.deliveryStatus === "Sent") {
      const customerId = invoice.customer?._id || invoice.customer || null;
      const customerName = invoice.customer?.name || "Customer";
      const customerEmail = invoice.customer?.email || "";

      const sentMetadata = {
        invoiceNumber: invoice.invoiceNumber,
        customerId,
        customerName,
        totalAmount: invoice.totalAmount,
        performedBy: req.user.name,
        performedByRole: req.user.role,
      };

      await logActivity({
        user: req.user._id,
        userName: req.user.name,
        userEmail: req.user.email,
        role: req.user.role,
        action: "INVOICE_SENT",
        module: "Invoice",
        description: `Sent invoice ${invoice.invoiceNumber} to ${customerName}`,
        targetId: invoice._id,
        targetName: invoice.invoiceNumber,
        status: "Success",
        req,
        metadata: sentMetadata,
      });

      await logActivity({
        user: customerId,
        userName: customerName,
        userEmail: customerEmail,
        role: "Customer",
        action: "INVOICE_SENT",
        module: "Invoice",
        description: `Invoice ${invoice.invoiceNumber} was sent by ${req.user.name}`,
        targetId: invoice._id,
        targetName: invoice.invoiceNumber,
        status: "Success",
        req,
        metadata: sentMetadata,
      });
    }

    res.status(201).json({
      success: true,
      message: "Invoice created successfully",
      emailSent: invoice.$locals?.emailSent,
      data: invoice,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// GET ALL INVOICES (ADMIN)
const getAllInvoices = async (req, res) => {
  try {
    const invoices = await invoiceService.getAllInvoices();

    res.status(200).json({
      success: true,
      data: invoices,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET CUSTOMER INVOICES
const getMyInvoices = async (req, res) => {
  try {
    const invoices = await invoiceService.getMyInvoices(req.user._id);

    res.status(200).json({
      success: true,
      data: invoices,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET INVOICE BY ID
const getInvoiceById = async (req, res) => {
  try {
    const invoice = await invoiceService.getInvoiceById(req.params.id);

    res.status(200).json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: error.message,
    });
  }
};

// LOG INVOICE VIEW
const logInvoiceView = async (req, res) => {
  try {
    const invoice = await invoiceService.getInvoiceById(req.params.id);

    // Customer ownership check
    if (req.user.role === "Customer") {
      const customerId =
        invoice.customer?._id || invoice.customer;

      if (String(customerId) !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to view this invoice.",
        });
      }

      if (invoice.deliveryStatus !== "Sent") {
        return res.status(403).json({
          success: false,
          message: "This invoice is not available for viewing.",
        });
      }
    }

    await logActivity({
      user: req.user._id,
      userName: req.user.name,
      userEmail: req.user.email,
      role: req.user.role,
      action: "INVOICE_VIEW",
      module: "Invoice",
      description: `Viewed invoice ${invoice.invoiceNumber}`,
      targetId: invoice._id,
      targetName: invoice.invoiceNumber,
      status: "Success",
      req,
    });

    res.status(200).json({
      success: true,
      message: "Invoice view activity logged",
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: error.message,
    });
  }
};

// LOG INVOICE PRINT / SAVE AS PDF
const logInvoicePrint = async (req, res) => {
  try {
    const invoice = await invoiceService.getInvoiceById(req.params.id);

    // Customer ownership check
    if (req.user.role === "Customer") {
      const customerId =
        invoice.customer?._id || invoice.customer;

      if (String(customerId) !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to print this invoice.",
        });
      }

      if (invoice.deliveryStatus !== "Sent") {
        return res.status(403).json({
          success: false,
          message: "This invoice is not available for printing.",
        });
      }
    }

    await logActivity({
      user: req.user._id,
      userName: req.user.name,
      userEmail: req.user.email,
      role: req.user.role,
      action: "INVOICE_PRINT",
      module: "Invoice",
      description: `Printed or saved invoice ${invoice.invoiceNumber} as PDF`,
      targetId: invoice._id,
      targetName: invoice.invoiceNumber,
      status: "Success",
      req,
    });

    res.status(200).json({
      success: true,
      message: "Invoice print activity logged",
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: error.message,
    });
  }
};

// UPDATE INVOICE + ACTIVITY LOG
const updateInvoice = async (req, res) => {
  try {
    // Needed to distinguish a real "send" from a normal update.
    const previousInvoice = await invoiceService.getInvoiceById(
      req.params.id
    );

    const invoice = await invoiceService.updateInvoice(
      req.params.id,
      req.body
    );

    const isNewlySent =
      previousInvoice.deliveryStatus !== "Sent" &&
      invoice.deliveryStatus === "Sent";

    const isRedundantSend =
      previousInvoice.deliveryStatus === "Sent" &&
      req.body.deliveryStatus === "Sent";

    const hasOtherChanges = Object.keys(req.body).some(
      (field) => field !== "deliveryStatus"
    );

    if (isNewlySent) {
      const customerId =
        invoice.customer?._id || invoice.customer || null;
      const customerName =
        invoice.customer?.name || previousInvoice.customer?.name || "Customer";
      const customerEmail =
        invoice.customer?.email || previousInvoice.customer?.email || "";

      const metadata = {
        invoiceNumber: invoice.invoiceNumber,
        customerId,
        customerName,
        totalAmount: invoice.totalAmount,
        performedBy: req.user.name,
        performedByRole: req.user.role,
      };

      // Admin activity log
      await logActivity({
        user: req.user._id,
        userName: req.user.name,
        userEmail: req.user.email,
        role: req.user.role,
        action: "INVOICE_SENT",
        module: "Invoice",
        description: `Sent invoice ${invoice.invoiceNumber} to ${customerName}`,
        targetId: invoice._id,
        targetName: invoice.invoiceNumber,
        status: "Success",
        req,
        metadata,
      });

      // Customer activity log (Admin can monitor invoice events)
      await logActivity({
        user: customerId,
        userName: customerName,
        userEmail: customerEmail,
        role: "Customer",
        action: "INVOICE_SENT",
        module: "Invoice",
        description: `Invoice ${invoice.invoiceNumber} was sent by ${req.user.name}`,
        targetId: invoice._id,
        targetName: invoice.invoiceNumber,
        status: "Success",
        req,
        metadata,
      });
    } else if (!(isRedundantSend && !hasOtherChanges)) {
      // Do not create a duplicate "sent" entry when an already-sent
      // invoice is sent again with no other changes.
      await logActivity({
        user: req.user._id,
        userName: req.user.name,
        userEmail: req.user.email,
        role: req.user.role,
        action: "INVOICE_UPDATED",
        module: "Invoice",
        description: `Updated invoice ${invoice.invoiceNumber}`,
        targetId: invoice._id,
        targetName: invoice.invoiceNumber,
        status: "Success",
        req,
        metadata: {
          totalAmount: invoice.totalAmount,
          deliveryStatus: invoice.deliveryStatus,
        },
      });
    }

    res.status(200).json({
      success: true,
      message: "Invoice updated successfully",
      emailSent: invoice.$locals?.emailSent,
      data: invoice,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// DELETE INVOICE + ACTIVITY LOG
const deleteInvoice = async (req, res) => {
  try {
    const invoice = await invoiceService.getInvoiceById(req.params.id);

    await invoiceService.deleteInvoice(req.params.id);

    await logActivity({
      user: req.user._id,
      userName: req.user.name,
      userEmail: req.user.email,
      role: req.user.role,
      action: "INVOICE_DELETED",
      module: "Invoice",
      description: `Deleted invoice ${invoice.invoiceNumber}`,
      targetId: invoice._id,
      targetName: invoice.invoiceNumber,
      status: "Success",
      req,
      metadata: {
        totalAmount: invoice.totalAmount,
        customer: invoice.customer,
      },
    });

    res.status(200).json({
      success: true,
      message: "Invoice deleted successfully",
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createInvoice,
  getAllInvoices,
  getInvoiceById,
  getMyInvoices,
  logInvoiceView,
  logInvoicePrint,
  updateInvoice,
  deleteInvoice,
};
