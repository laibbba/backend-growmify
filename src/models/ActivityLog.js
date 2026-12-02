const mongoose = require("mongoose");

const activityLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    userName: {
      type: String,
      default: "Unknown",
    },

    userEmail: {
      type: String,
      default: "",
    },

    role: {
      type: String,
      enum: ["Admin", "Customer", "Unknown"],
      default: "Unknown",
    },

    action: {
      type: String,
      required: true,
    },

    module: {
      type: String,
      enum: [
        "Authentication",
        "Password",
        "Invoice",
        "Payment",
        "Customer",
        "System",
      ],
      required: true,
    },

    description: {
      type: String,
      required: true,
    },

    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    targetName: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: ["Success", "Failed"],
      default: "Success",
    },

    ipAddress: {
      type: String,
      default: "",
    },

    userAgent: {
      type: String,
      default: "",
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("ActivityLog", activityLogSchema);