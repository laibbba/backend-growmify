const multer = require("multer");
const path = require("path");
const { companyLogosDir, ensureDir } = require("../config/uploadPaths");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      cb(null, ensureDir(companyLogosDir));
    } catch (error) {
      cb(error);
    }
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const uniqueName =
      "company-" +
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      extension;

    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG, PNG and WEBP company logos are allowed"));
  }
};

const uploadCompanyLogo = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
});

module.exports = uploadCompanyLogo;
