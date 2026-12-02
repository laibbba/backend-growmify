
const ActivityLog = require("../models/ActivityLog");

const logActivity = async ({
  user = null,
  userName = "Unknown",
  userEmail = "",
  role = "Unknown",
  action,
  module,
  description,
  targetId = null,
  targetName = "",
  status = "Success",
  req = null,
  metadata = {},
}) => {
  try {
    // Extract user details automatically
    const actualUser = user || req?.user || null;

    const finalUserName =
      userName !== "Unknown"
        ? userName
        : actualUser?.name || "Unknown";

    const finalUserEmail =
      userEmail || actualUser?.email || "";

    const userRole = role !== "Unknown"
      ? role
      : actualUser?.role || "Unknown";

    const finalRole =
      userRole.toLowerCase() === "admin"
        ? "Admin"
        : userRole.toLowerCase() === "customer"
        ? "Customer"
        : "Unknown";

    const ipAddress = req
      ? req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
        req.socket?.remoteAddress ||
        ""
      : "";

    const userAgent = req?.headers?.["user-agent"] || "";

    await ActivityLog.create({
      user: actualUser?._id || actualUser || null,
      userName: finalUserName,
      userEmail: finalUserEmail,
      role: finalRole,
      action,
      module,
      description,
      targetId,
      targetName,
      status,
      ipAddress,
      userAgent,
      metadata,
    });
  } catch (error) {
    console.error("Activity log error:", error.message);
  }
};

module.exports = { logActivity };
