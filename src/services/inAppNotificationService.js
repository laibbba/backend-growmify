
const Notification = require("../models/Notification");
const User = require("../models/User");
const admin = require("../config/firebaseAdmin");

// Send Firebase push notification
const sendPushNotification = async (userId, notificationData) => {
  try {
    const user = await User.findById(userId).select("firebaseTokens");

    if (!user || !user.firebaseTokens || user.firebaseTokens.length === 0) {
      return;
    }

    const tokens = [...new Set(user.firebaseTokens)];

    const response = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: {
        title: notificationData.title || "Growmify Invoice System",
        body: notificationData.message || "You have a new notification.",
      },
      data: {
        type: String(notificationData.type || "General"),
        relatedInvoice: String(notificationData.relatedInvoice || ""),
        relatedPayment: String(notificationData.relatedPayment || ""),
        relatedPaymentProof: String(
          notificationData.relatedPaymentProof || ""
        ),
      },
    });

    // Remove expired or invalid Firebase tokens
    const invalidTokens = [];

    response.responses.forEach((result, index) => {
      if (
        !result.success &&
        (
          result.error?.code === "messaging/registration-token-not-registered" ||
          result.error?.code === "messaging/invalid-registration-token"
        )
      ) {
        invalidTokens.push(tokens[index]);
      }
    });

    if (invalidTokens.length > 0) {
      await User.updateOne(
        { _id: userId },
        { $pull: { firebaseTokens: { $in: invalidTokens } } }
      );
    }

    console.log(
      `Firebase notifications sent: ${response.successCount}, failed: ${response.failureCount}`
    );

  } catch (error) {
    console.error("Firebase push notification failed:", error.message);
  }
};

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

    // Send Firebase push notification separately
    await sendPushNotification(recipient, {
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
