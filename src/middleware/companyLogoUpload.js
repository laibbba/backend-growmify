const multer = require("multer");

// Keep the uploaded logo in memory and persist it to MongoDB GridFS in
// the controller. Disk storage is not reliable on serverless deployments
// (Vercel/Lambda use an ephemeral filesystem that is wiped on restart).
const storage = multer.memoryStorage();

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

// Vercel rejects request bodies larger than 4.5 MB before they reach the
// function, so keep the server-side limit below that for a readable error.
const MAX_FILE_SIZE = 4 * 1024 * 1024;

const uploadCompanyLogo = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
});

uploadCompanyLogo.MAX_FILE_SIZE = MAX_FILE_SIZE;

module.exports = uploadCompanyLogo;
