
const Notification = require("../models/Notification");
const User = require("../models/User");

// Create notification for a specific user
const createNotification = async ({
  recipient,
  title,
  message,
  type = "General",
  relatedInvoice = null,
  relatedPayment = null,
  relatedPaymentProof = null,
}) => {
  try {
    if (!recipient) return null;

    // Save notification in MongoDB
    const notification = await Notification.create({
      recipient,
      title,
      message,
      type,
      relatedInvoice,
      relatedPayment,
      relatedPaymentProof,
    });

    return notification;
  } catch (error) {
    console.error("Notification creation failed:", error.message);
    return null;
  }
};

// Notify Admin
const notifyAdmin = async (notificationData) => {
  try {
    const adminUser = await User.findOne({ role: "Admin" });

    if (!adminUser) {
      console.log("Admin not found for notification");
      return null;
    }

    return await createNotification({
      recipient: adminUser._id,
      ...notificationData,
    });
  } catch (error) {
    console.error("Admin notification failed:", error.message);
    return null;
  }
};

// Notify Customer
const notifyCustomer = async (customerId, notificationData) => {
  return await createNotification({
    recipient: customerId,
    ...notificationData,
  });
};

module.exports = {
  createNotification,
  notifyAdmin,
  notifyCustomer,
};
