const User = require("../models/User");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const generateToken = require("../utils/generateToken");
const sendEmail = require("../utils/emailService");
const { buildSimpleEmail } = require("../utils/emailTemplates");

// SIGNUP
const signup = async (userData) => {
  const { name, email, password } = userData;

  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    throw new Error("Email is already registered");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email: normalizedEmail,
    password: hashedPassword,
    role: "Customer",
  });

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    token: generateToken(user._id, user.role),
  };
};

// LOGIN
const login = async (email, password) => {
  const user = await User.findOne({
    email: email.trim().toLowerCase(),
  });

  if (!user || user.isDeleted) {
    throw new Error("Invalid email or password");
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    user.password
  );

  if (!isPasswordValid) {
    throw new Error("Invalid email or password");
  }

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    token: generateToken(user._id, user.role),
  };
};

// FORGOT PASSWORD
const forgotPassword = async (email) => {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({
    email: normalizedEmail,
    isDeleted: false,
  });

  // Do not reveal whether an email exists
  if (!user) {
    return true;
  }

  const resetToken = crypto.randomBytes(32).toString("hex");

  const hashedToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;

  await user.save();

  const frontendUrl =
    process.env.FRONTEND_URL || "http://localhost:5173";

  const resetLink =
    `${frontendUrl}/reset-password/${resetToken}`;

  const { text, html } = buildSimpleEmail({
    title: "Password Reset Request",
    greeting: `Hello ${user.name || "Customer"}`,
    introLines: [
      "We received a request to reset your password.",
      "Use the link below to set a new password.",
    ],
    fields: [
      { label: "Account Email", value: user.email },
      { label: "Link Expires", value: "In 15 minutes" },
    ],
    outroLines: [
      "If you did not request this reset, you can ignore this email.",
    ],
    actionLabel: "Reset Password",
    actionUrl: resetLink,
  });

  const emailSent = await sendEmail({
    to: user.email,
    subject: "Password Reset Request | Growmify",
    message: text,
    html,
  });

  if (!emailSent) {
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();

    throw new Error(
      "Unable to send password reset email. Please try again."
    );
  }

  return true;
};

// RESET PASSWORD
const resetPassword = async (token, newPassword) => {
  if (!newPassword || newPassword.length < 6) {
    throw new Error("Password must be at least 6 characters long");
  }

  const hashedToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: Date.now() },
    isDeleted: false,
  });

  if (!user) {
    throw new Error("Reset link is invalid or has expired");
  }

  user.password = await bcrypt.hash(newPassword, 10);

  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;

  await user.save();

  return true;
};

module.exports = {
  signup,
  login,
  forgotPassword,
  resetPassword,
};
