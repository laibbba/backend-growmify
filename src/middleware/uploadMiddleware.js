const multer = require("multer");
const path = require("path");
const { paymentProofsDir, ensureDir } = require("../config/uploadPaths");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      cb(null, ensureDir(paymentProofsDir));
    } catch (error) {
      cb(error);
    }
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const baseName = path
      .basename(file.originalname, extension)
      .replace(/\s+/g, "-");

    const uniqueName = Date.now() + "-" + baseName + extension;
    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG, PNG, WEBP and PDF files are allowed"));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
});

module.exports = upload;
