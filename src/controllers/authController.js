
const authService = require("../services/authService");
const { logActivity } = require("../services/activityLogService");

// SIGNUP
const signup = async (req, res) => {
  try {
    const user = await authService.signup(req.body);

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: user,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// LOGIN
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await authService.login(email, password);

    await logActivity({
      user: result.user?._id || result._id || null,
      userName: result.user?.name || result.name || email,
      userEmail: result.user?.email || result.email || email,
      role: result.user?.role || result.role || "Unknown",
      action: "LOGIN",
      module: "Authentication",
      description: "User logged in successfully",
      status: "Success",
      req,
    });

    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  } catch (error) {
    await logActivity({
      userEmail: req.body.email || "",
      userName: req.body.email || "Unknown",
      role: "Unknown",
      action: "LOGIN_FAILED",
      module: "Authentication",
      description: "Failed login attempt",
      status: "Failed",
      req,
    });

    res.status(401).json({
      success: false,
      message: error.message,
    });
  }
};

// FORGOT PASSWORD
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    await authService.forgotPassword(email);

    await logActivity({
      userEmail: email,
      userName: email,
      action: "FORGOT_PASSWORD_REQUEST",
      module: "Password",
      description: "Password reset requested",
      status: "Success",
      req,
    });

    res.status(200).json({
      success: true,
      message:
        "If an account exists with this email, a password reset link has been sent.",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// RESET PASSWORD
const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { newPassword } = req.body;

    await authService.resetPassword(token, newPassword);

    await logActivity({
      action: "PASSWORD_RESET",
      module: "Password",
      description: "Password reset completed successfully",
      status: "Success",
      req,
    });

    res.status(200).json({
      success: true,
      message: "Password reset successfully. You can now log in.",
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  signup,
  login,
  forgotPassword,
  resetPassword,
};
