
const express = require("express");
const cors = require("cors");
const { uploadsRoot } = require("./config/uploadPaths");

const app = express();

app.use(cors());
app.use(express.json());

// Serve uploaded payment proof files
app.use("/uploads", express.static(uploadsRoot));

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

// Health / status routes
const healthCheck = (req, res) => {
  res.status(200).json({
    success: true,
    status: "ok",
    message: "API is running",
    timestamp: new Date().toISOString(),
  });
};

app.get("/", healthCheck);
app.get("/api", healthCheck);
app.get("/api/health", healthCheck);

// JSON 404 for unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

module.exports = app;
