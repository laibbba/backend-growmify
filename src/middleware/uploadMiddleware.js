const multer = require("multer");

// Keep the uploaded file in memory and persist it to MongoDB GridFS in
// the controller. Disk storage is not reliable on serverless deployments
// (the filesystem is temporary and is wiped after a restart).
const storage = multer.memoryStorage();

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

// Vercel rejects request bodies larger than 4.5 MB before they reach this
// function (FUNCTION_PAYLOAD_TOO_LARGE). Keep the server-side limit below
// that so oversized uploads get a readable JSON error instead of a
// platform-level 413. The frontend compresses images before uploading.
const MAX_FILE_SIZE = 4 * 1024 * 1024;

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
});

upload.MAX_FILE_SIZE = MAX_FILE_SIZE;

module.exports = upload;
