
const express = require("express");

const {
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
} = require("../controllers/userController");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const uploadCompanyLogo = require("../middleware/companyLogoUpload");

const router = express.Router();

// GET ALL CUSTOMERS (ADMIN)
router.get(
  "/customers",
  protect,
  allowRoles("Admin"),
  getAllCustomers
);

// CREATE CUSTOMER (ADMIN) - LOGO UPLOAD
router.post(
  "/customers",
  protect,
  allowRoles("Admin"),
  uploadCompanyLogo.single("companyLogo"),
  createCustomer
);

// UPDATE CUSTOMER (ADMIN) - LOGO UPLOAD
router.put(
  "/customers/:id",
  protect,
  allowRoles("Admin"),
  uploadCompanyLogo.single("companyLogo"),
  updateCustomer
);

// DELETE CUSTOMER (ADMIN) - SOFT DELETE
router.delete(
  "/customers/:id",
  protect,
  allowRoles("Admin"),
  deleteCustomer
);

// GET CUSTOMER LOGO BY EMAIL
router.get("/customer-logo", getCustomerLogoByEmail);

// SERVE COMPANY LOGO FILE (PUBLIC - shown on the sign-in screen too).
// New uploads live in MongoDB GridFS; legacy files fall back to disk.
router.get("/company-logo/:filename", getCompanyLogoFile);

// GET MY PROFILE
router.get(
  "/profile",
  protect,
  getMyProfile
);

// UPDATE MY PROFILE
router.put(
  "/profile",
  protect,
  updateMyProfile
);

// CHANGE PASSWORD (ADMIN + CUSTOMER)
router.put(
  "/change-password",
  protect,
  changePassword
);

// SEND CUSTOMER PASSWORD RESET LINK (ADMIN ONLY)
router.post(
  "/customers/:id/send-reset-link",
  protect,
  allowRoles("Admin"),
  sendCustomerPasswordReset
);

// SET CUSTOMER PASSWORD (ADMIN ONLY)
router.put(
  "/customers/:id/set-password",
  protect,
  allowRoles("Admin"),
  setCustomerPassword
);

module.exports = router;
