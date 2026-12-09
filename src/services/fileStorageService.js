const path = require("path");
const mongoose = require("mongoose");

const connectDB = require("../config/db");

// Payment proofs are stored in MongoDB GridFS so they survive server
// restarts and serverless deployments (Vercel/Lambda use an ephemeral
// filesystem, so files written to disk there are lost).
const BUCKET_NAME = "paymentProofs";
const COMPANY_LOGO_BUCKET = "companyLogos";

const getBucket = (bucketName = BUCKET_NAME) => {
  if (!mongoose.connection.db) {
    throw new Error("Database connection is not ready");
  }

  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName,
  });
};

const buildFileName = (originalName = "proof") => {
  const extension = path.extname(originalName).toLowerCase();
  const baseName = path
    .basename(originalName, path.extname(originalName))
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60) || "proof";

  const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;

  return `${unique}-${baseName}${extension}`;
};

const uploadBuffer = async ({
  file,
  originalName,
  bucketName = BUCKET_NAME,
}) => {
  const fileName = buildFileName(originalName || file.originalname);
  const bucket = getBucket(bucketName);

  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(fileName, {
      contentType: file.mimetype || "application/octet-stream",
      metadata: {
        originalName: originalName || file.originalname || fileName,
        contentType: file.mimetype || "application/octet-stream",
      },
    });

    uploadStream.on("finish", () => resolve(fileName));
    uploadStream.on("error", reject);

    uploadStream.end(file.buffer);
  });
};

const savePaymentProof = async (file) => {
  if (!file || !file.buffer) {
    return null;
  }

  if (mongoose.connection.readyState !== 1) {
    await connectDB();
  }

  return uploadBuffer({ file });
};

const saveCompanyLogo = async (file) => {
  if (!file || !file.buffer) {
    return null;
  }

  if (mongoose.connection.readyState !== 1) {
    await connectDB();
  }

  return uploadBuffer({ file, bucketName: COMPANY_LOGO_BUCKET });
};

const findStoredFile = async (fileName, bucketName) => {
  if (mongoose.connection.readyState !== 1) {
    await connectDB();
  }

  const bucket = getBucket(bucketName);
  const files = await bucket
    .find({ filename: path.basename(fileName) })
    .sort({ uploadDate: -1 })
    .limit(1)
    .toArray();

  return files[0] || null;
};

const streamStoredFile = async (fileName, res, bucketName) => {
  const file = await findStoredFile(fileName, bucketName);

  if (!file) {
    return false;
  }

  const bucket = getBucket(bucketName);

  res.set({
    "Content-Type":
      file.contentType ||
      file.metadata?.contentType ||
      "application/octet-stream",
    "Content-Length": file.length,
    "Content-Disposition": `inline; filename="${encodeURIComponent(
      file.filename
    )}"`,
    "Cache-Control": "public, max-age=3600",
  });

  await new Promise((resolve, reject) => {
    const downloadStream = bucket.openDownloadStream(file._id);

    downloadStream.on("error", reject);
    downloadStream.on("end", resolve);

    downloadStream.pipe(res);
  });

  return true;
};

const deleteStoredFile = async (fileName, bucketName) => {
  const file = await findStoredFile(fileName, bucketName);

  if (!file) return false;

  await getBucket(bucketName).delete(file._id);

  return true;
};

const findPaymentProof = async (fileName) =>
  findStoredFile(fileName, BUCKET_NAME);

const streamPaymentProof = async (fileName, res) =>
  streamStoredFile(fileName, res, BUCKET_NAME);

const deletePaymentProof = async (fileName) =>
  deleteStoredFile(fileName, BUCKET_NAME);

const findCompanyLogo = async (fileName) =>
  findStoredFile(fileName, COMPANY_LOGO_BUCKET);

const streamCompanyLogo = async (fileName, res) =>
  streamStoredFile(fileName, res, COMPANY_LOGO_BUCKET);

const deleteCompanyLogo = async (fileName) =>
  deleteStoredFile(fileName, COMPANY_LOGO_BUCKET);

module.exports = {
  BUCKET_NAME,
  COMPANY_LOGO_BUCKET,
  savePaymentProof,
  findPaymentProof,
  streamPaymentProof,
  deletePaymentProof,
  saveCompanyLogo,
  findCompanyLogo,
  streamCompanyLogo,
  deleteCompanyLogo,
};
