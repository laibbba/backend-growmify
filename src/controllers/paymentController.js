  const paymentService = require("../services/paymentService");

  const recordPayment = async (req, res) => {
    try {
      const payment = await paymentService.recordPayment(
        req.body,
        req.user._id
      );

      res.status(201).json({
        success: true,
        message: "Payment recorded successfully",
        data: payment,
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message,
      });
    }
  };

  const getInvoicePayments = async (req, res) => {
    try {
      const payments = await paymentService.getInvoicePayments(
        req.params.invoiceId
      );

      res.status(200).json({
        success: true,
        data: payments,
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message,
      });
    }
  };
  const getMyInvoicePayments = async (req, res) => {
    try {
      const payments = await paymentService.getMyInvoicePayments(
        req.params.invoiceId,
        req.user._id
      );

      res.status(200).json({
        success: true,
        data: payments,
      });
    } catch (error) {
      res.status(404).json({
        success: false,
        message: error.message,
      });
    }
  };
  const getMyPayments = async (req, res) => {
    try {
      console.log("Logged-in Customer ID:", req.user._id);

      const payments = await paymentService.getMyPayments(
        req.user._id
      );

      console.log("Payments Found:", payments.length);

      res.status(200).json({
        success: true,
        data: payments,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };
  const getAllPayments = async (req, res) => {
    try {
      const payments = await paymentService.getAllPayments();
      res.status(200).json({
        success: true,
        data: payments,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  module.exports = {
    recordPayment,
    getInvoicePayments,
    getMyInvoicePayments,
    getMyPayments,
    getAllPayments,
  };