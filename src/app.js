
const express = require("express");
const cors = require("cors");
const { uploadsRoot } = require("./config/uploadPaths");

const app = express();

app.use(cors());
app.use(express.json());

// Serve payment proof files. New files are stored in MongoDB GridFS;
// the handler falls back to the uploads directory for legacy files.
app.get(
  "/uploads/payment-proofs/:filename",
  require("./controllers/paymentProofController").getPaymentProofFile
);

// Serve company logos. New uploads live in MongoDB GridFS so they survive
// serverless restarts; older files are still served from the uploads folder.
app.get(
  "/uploads/company-logos/:filename",
  require("./controllers/userController").getCompanyLogoFile
);

// Serve uploaded company logo files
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

// Return readable JSON for upload errors (size/type) instead of HTML.
app.use((err, req, res, next) => {
  if (!err) return next();

  if (err.name === "MulterError") {
    return res.status(400).json({
      success: false,
      message:
        err.code === "LIMIT_FILE_SIZE"
          ? "File is too large. Please upload a file smaller than 4 MB."
          : err.message,
    });
  }

  if (
    typeof err.message === "string" &&
    err.message.startsWith("Only JPG")
  ) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  return next(err);
});

// JSON 404 for unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

module.exports = app;
