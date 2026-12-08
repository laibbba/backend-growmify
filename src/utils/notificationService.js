
const sendEmail = require("./emailService");
const User = require("../models/User");

const getAdminEmail = async () => {
  const admin = await User.findOne({ role: "Admin" });

  return admin?.email || process.env.EMAIL_USER;
};

const sendCustomerNotification = async (
  customerId,
  subject,
  message,
  html
) => {
  try {
    const customer = await User.findById(customerId);

    if (!customer?.email) {
      console.log("Customer email not found");
      return false;
    }

    return await sendEmail({
      to: customer.email,
      subject,
      message,
      html,
    });
  } catch (error) {
    console.error("Customer notification error:", error.message);
    return false;
  }
};

const sendAdminNotification = async (
  subject,
  message,
  html
) => {
  try {
    const adminEmail = await getAdminEmail();

    if (!adminEmail) {
      console.log("Admin email not found");
      return false;
    }

    return await sendEmail({
      to: adminEmail,
      subject,
      message,
      html,
    });
  } catch (error) {
    console.error("Admin notification error:", error.message);
    return false;
  }
};

module.exports = {
  sendCustomerNotification,
  sendAdminNotification,
};
