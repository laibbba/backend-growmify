
  const User = require("../models/User");
  const bcrypt = require("bcryptjs");
  const authService = require("../services/authService");
  const { logActivity } = require("../services/activityLogService");
  const {
    saveCompanyLogo,
    streamCompanyLogo,
    deleteCompanyLogo: deleteStoredCompanyLogo,
  } = require("../services/fileStorageService");
  const fs = require("fs");
  const path = require("path");
  const { companyLogosDir } = require("../config/uploadPaths");

  // STORE COMPANY LOGO IN MONGODB GRIDFS
  const storeCompanyLogo = async (file) => {
    const storedName = await saveCompanyLogo(file);

    return storedName
      ? `/api/users/company-logo/${storedName}`
      : "";
  };

  // COMPANY LOGO FILE CLEANUP (GRIDFS + LEGACY DISK)
  const deleteCompanyLogo = (logoPath) => {
    if (!logoPath) return;

    const filename = path.basename(logoPath);
    const fullPath = path.join(companyLogosDir, filename);

    if (
      fullPath.startsWith(companyLogosDir + path.sep) &&
      fs.existsSync(fullPath)
    ) {
      try {
        fs.unlinkSync(fullPath);
      } catch (error) {
        console.error(
          "Company logo disk cleanup failed:",
          error.message
        );
      }
    }

    deleteStoredCompanyLogo(filename).catch((error) => {
      console.error(
        "Company logo storage cleanup failed:",
        error.message
      );
    });
  };

  // GET ALL CUSTOMERS
  const getAllCustomers = async (req, res) => {
    try {
      const customers = await User.find({
        role: "Customer",
        isDeleted: { $ne: true },
      })
        .select("name email address city phone companyLogo")
        .sort({ name: 1 });

      res.status(200).json({
        success: true,
        data: customers,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  // CREATE CUSTOMER
  const createCustomer = async (req, res) => {
    let uploadedLogoPath = "";

    try {
      const {
        name,
        email,
        password,
        address,
        city,
        phone,
      } = req.body;

      if (!name || !email || !password) {
        return res.status(400).json({
          success: false,
          message: "Name, email and password are required",
        });
      }

      const normalizedEmail = email.toLowerCase().trim();

      const existingUser = await User.findOne({
        email: normalizedEmail,
      });

      if (existingUser && !existingUser.isDeleted) {
        return res.status(400).json({
          success: false,
          message: "Email is already registered",
        });
      }

      if (existingUser && existingUser.isDeleted) {
        if (existingUser.role !== "Customer") {
          return res.status(400).json({
            success: false,
            message: "Email is already registered",
          });
        }

        const oldLogo = existingUser.companyLogo;

        if (req.file) {
          uploadedLogoPath = await storeCompanyLogo(req.file);
        }

        existingUser.name = name;
        existingUser.password = await bcrypt.hash(password, 10);
        existingUser.address = address || "";
        existingUser.city = city || "";
        existingUser.phone = phone || "";
        existingUser.isDeleted = false;
        existingUser.deletedAt = null;
        existingUser.resetPasswordToken = undefined;
        existingUser.resetPasswordExpires = undefined;

        if (uploadedLogoPath) {
          existingUser.companyLogo = uploadedLogoPath;
        }

        await existingUser.save();

        if (
          uploadedLogoPath &&
          oldLogo &&
          oldLogo !== uploadedLogoPath
        ) {
          deleteCompanyLogo(oldLogo);
        }

        await logActivity({
          user: req.user,
          action: "CUSTOMER_RESTORED",
          module: "Customer",
          description: `Restored customer ${existingUser.name}`,
          targetId: existingUser._id,
          targetName: existingUser.name,
          status: "Success",
          req,
        });

        const restoredCustomer = existingUser.toObject();
        delete restoredCustomer.password;

        return res.status(200).json({
          success: true,
          message: "Customer restored successfully",
          data: restoredCustomer,
        });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      if (req.file) {
        uploadedLogoPath = await storeCompanyLogo(req.file);
      }

      const customer = await User.create({
        name,
        email: normalizedEmail,
        password: hashedPassword,
        address,
        city,
        phone,
        companyLogo: uploadedLogoPath,
        role: "Customer",
      });

      await logActivity({
        user: req.user,
        action: "CUSTOMER_CREATED",
        module: "Customer",
        description: `Created customer ${customer.name}`,
        targetId: customer._id,
        targetName: customer.name,
        status: "Success",
        req,
      });

      const customerResponse = customer.toObject();
      delete customerResponse.password;

      res.status(201).json({
        success: true,
        message: "Customer created successfully",
        data: customerResponse,
      });
    } catch (error) {
      if (uploadedLogoPath) {
        deleteCompanyLogo(uploadedLogoPath);
      }

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  // UPDATE CUSTOMER (ADMIN)
  // CUSTOMER EMAIL CANNOT BE CHANGED AFTER ACCOUNT CREATION
  const updateCustomer = async (req, res) => {
    let uploadedLogoPath = "";

    try {
      const {
        name,
        address,
        city,
        phone,
      } = req.body;

      if (!name || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Customer name is required",
        });
      }

      const customer = await User.findOne({
        _id: req.params.id,
        role: "Customer",
        isDeleted: { $ne: true },
      });

      if (!customer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }

      const oldLogo = customer.companyLogo;

      // Update allowed customer fields only.
      // Email is intentionally not updated.
      customer.name = name.trim();
      customer.address = address || "";
      customer.city = city || "";
      customer.phone = phone || "";

      if (req.file) {
        uploadedLogoPath = await storeCompanyLogo(req.file);
        customer.companyLogo = uploadedLogoPath;
      }

      await customer.save();

      if (
        uploadedLogoPath &&
        oldLogo &&
        oldLogo !== uploadedLogoPath
      ) {
        deleteCompanyLogo(oldLogo);
      }

      await logActivity({
        user: req.user,
        action: "CUSTOMER_UPDATED",
        module: "Customer",
        description: `Updated customer ${customer.name}`,
        targetId: customer._id,
        targetName: customer.name,
        status: "Success",
        req,
      });

      const customerResponse = customer.toObject();
      delete customerResponse.password;

      res.status(200).json({
        success: true,
        message: "Customer updated successfully",
        data: customerResponse,
      });
    } catch (error) {
      if (uploadedLogoPath) {
        deleteCompanyLogo(uploadedLogoPath);
      }

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  // DELETE CUSTOMER (SOFT DELETE - ADMIN)
  const deleteCustomer = async (req, res) => {
    try {
      const customer = await User.findOne({
        _id: req.params.id,
        role: "Customer",
        isDeleted: { $ne: true },
      });

      if (!customer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }

      customer.isDeleted = true;
      customer.deletedAt = new Date();

      await customer.save();

      await logActivity({
        user: req.user,
        action: "CUSTOMER_DELETED",
        module: "Customer",
        description: `Deleted customer ${customer.name}`,
        targetId: customer._id,
        targetName: customer.name,
        status: "Success",
        req,
      });

      return res.status(200).json({
        success: true,
        message: "Customer deleted successfully",
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  // GET MY PROFILE
  const getMyProfile = async (req, res) => {
    try {
      const user = await User.findById(req.user._id).select("-password");

      if (!user || user.isDeleted) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      res.status(200).json({
        success: true,
        data: user,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  // UPDATE MY PROFILE
  // CUSTOMER EMAIL CANNOT BE CHANGED FROM PROFILE
  // ADMIN EMAIL REMAINS EDITABLE
  const updateMyProfile = async (req, res) => {
    try {
      const { name, email, phone, address, city } = req.body;

      if (!name || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Name is required",
        });
      }

      const user = await User.findOne({
        _id: req.user._id,
        isDeleted: { $ne: true },
      });

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      // Only Admin can update their own email.
      if (user.role === "Admin") {
        if (!email) {
          return res.status(400).json({
            success: false,
            message: "Email is required",
          });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const existingUser = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: user._id },
        });

        if (existingUser) {
          return res.status(400).json({
            success: false,
            message: "Email is already registered",
          });
        }

        user.email = normalizedEmail;
      }

      // Customer email is intentionally left unchanged.
      user.name = name.trim();
      user.phone = phone || "";
      user.address = address || "";
      user.city = city || "";

      await user.save();

      await logActivity({
        user,
        action: "PROFILE_UPDATED",
        module: "System",
        description: `${user.role} updated their profile`,
        targetId: user._id,
        targetName: user.name,
        status: "Success",
        req,
      });

      res.status(200).json({
        success: true,
        message: "Profile updated successfully",
        data: {
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          address: user.address,
          city: user.city,
          role: user.role,
          companyLogo: user.companyLogo,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  // CHANGE PASSWORD (ADMIN + CUSTOMER)
  const changePassword = async (req, res) => {
    try {
      const { currentPassword, newPassword, confirmPassword } = req.body;

      if (!currentPassword || !newPassword || !confirmPassword) {
        return res.status(400).json({
          success: false,
          message: "All password fields are required",
        });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: "New password must be at least 6 characters long",
        });
      }

      if (newPassword !== confirmPassword) {
        return res.status(400).json({
          success: false,
          message: "New password and confirm password do not match",
        });
      }

      const user = await User.findById(req.user._id);

      if (!user || user.isDeleted) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const isPasswordCorrect = await bcrypt.compare(
        currentPassword,
        user.password
      );

      if (!isPasswordCorrect) {
        await logActivity({
          user,
          action: "PASSWORD_CHANGE_FAILED",
          module: "Password",
          description: `${user.role} failed to change password due to incorrect current password`,
          targetId: user._id,
          targetName: user.name,
          status: "Failed",
          req,
        });

        return res.status(400).json({
          success: false,
          message: "Current password is incorrect",
        });
      }

      const isSamePassword = await bcrypt.compare(
        newPassword,
        user.password
      );

      if (isSamePassword) {
        return res.status(400).json({
          success: false,
          message: "New password must be different from current password",
        });
      }

      user.password = await bcrypt.hash(newPassword, 10);
      await user.save();

      await logActivity({
        user,
        action: "PASSWORD_CHANGED",
        module: "Password",
        description: `${user.role} changed their password`,
        targetId: user._id,
        targetName: user.name,
        status: "Success",
        req,
      });

      return res.status(200).json({
        success: true,
        message: "Password changed successfully",
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  // ADMIN SENDS CUSTOMER PASSWORD RESET LINK
  const sendCustomerPasswordReset = async (req, res) => {
    try {
      const customer = await User.findOne({
        _id: req.params.id,
        role: "Customer",
        isDeleted: { $ne: true },
      });

      if (!customer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }

      await authService.forgotPassword(customer.email);

      await logActivity({
        user: req.user,
        action: "CUSTOMER_PASSWORD_RESET_SENT",
        module: "Password",
        description: `Sent password reset link to ${customer.name}`,
        targetId: customer._id,
        targetName: customer.name,
        status: "Success",
        req,
      });

      return res.status(200).json({
        success: true,
        message: "Password reset link has been sent to the customer's email.",
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message || "Unable to send password reset email",
      });
    }
  };

  // ADMIN DIRECTLY SETS CUSTOMER PASSWORD
  const setCustomerPassword = async (req, res) => {
    try {
      const { newPassword, confirmPassword } = req.body;

      if (!newPassword || !confirmPassword) {
        return res.status(400).json({
          success: false,
          message: "Both password fields are required",
        });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: "Password must be at least 6 characters long",
        });
      }

      if (newPassword !== confirmPassword) {
        return res.status(400).json({
          success: false,
          message: "Passwords do not match",
        });
      }

      const customer = await User.findOne({
        _id: req.params.id,
        role: "Customer",
        isDeleted: { $ne: true },
      });

      if (!customer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }

      customer.password = await bcrypt.hash(newPassword, 10);

      customer.resetPasswordToken = undefined;
      customer.resetPasswordExpires = undefined;

      await customer.save();

      await logActivity({
        user: req.user,
        action: "CUSTOMER_PASSWORD_SET",
        module: "Password",
        description: `Admin manually changed password for ${customer.name}`,
        targetId: customer._id,
        targetName: customer.name,
        status: "Success",
        req,
      });

      return res.status(200).json({
        success: true,
        message: "Customer password updated successfully",
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  // GET CUSTOMER LOGO BY EMAIL
  const getCustomerLogoByEmail = async (req, res) => {
    try {
      const email = req.query.email?.trim().toLowerCase();

      if (!email) {
        return res.json({
          success: true,
          companyLogo: "",
        });
      }

      const customer = await User.findOne({
        email,
        role: "Customer",
        isDeleted: { $ne: true },
      }).select("companyLogo");

      return res.json({
        success: true,
        companyLogo: customer?.companyLogo || "",
      });
    } catch (error) {
      console.error("Customer logo lookup error:", error);

      return res.status(500).json({
        success: false,
        companyLogo: "",
        message: "Unable to load company logo",
      });
    }
  };

  // SERVE COMPANY LOGO FILE (GRIDFS + LEGACY DISK FALLBACK)
  const getCompanyLogoFile = async (req, res) => {
    try {
      const rawFileName = req.params.filename || "";

      if (rawFileName.includes("/") || rawFileName.includes("\\")) {
        return res.status(400).json({
          success: false,
          message: "Invalid file name",
        });
      }

      const fileName = path.basename(rawFileName);

      const servedFromDb = await streamCompanyLogo(fileName, res);

      if (servedFromDb) return;

      const legacyPath = path.join(companyLogosDir, fileName);

      if (fs.existsSync(legacyPath)) {
        return res.sendFile(legacyPath);
      }

      return res.status(404).json({
        success: false,
        message: "Company logo not found",
      });
    } catch (error) {
      if (res.headersSent) {
        res.destroy();
        return;
      }

      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

module.exports = {
  getAllCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getMyProfile,
  updateMyProfile,
  changePassword,
  getCustomerLogoByEmail,
  getCompanyLogoFile,
  sendCustomerPasswordReset,
  setCustomerPassword,
};