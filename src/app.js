
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json());

// Serve uploaded payment proof files
app.use(
  "/uploads",
  express.static(path.join(__dirname, "../uploads"))
);

// Auth Routes
app.use("/api/auth", require("./routes/authRoutes"));

// Invoice Routes
app.use("/api/invoices", require("./routes/invoiceRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/email", require("./routes/emailRoutes"));

// Payment Routes
app.use("/api/payments", require("./routes/paymentRoutes"));

// Payment Proof Routes
app.use("/api/payment-proofs", require("./routes/paymentProofRoutes"));

// Notification Routes
app.use("/api/notifications", require("./routes/notificationRoutes"));

// Activity Log Routes
app.use("/api/activity-logs", require("./routes/activityLogRoutes"));

// Test Route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Invoice Management Backend is running!",
  });
});

module.exports = app;
