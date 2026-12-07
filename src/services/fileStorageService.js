const path = require("path");
const mongoose = require("mongoose");

const connectDB = require("../config/db");

// Payment proofs are stored in MongoDB GridFS so they survive server
// restarts and serverless deployments (Vercel/Lambda use an ephemeral
// filesystem, so files written to disk there are lost).
const BUCKET_NAME = "paymentProofs";

const getBucket = () => {
  if (!mongoose.connection.db) {
    throw new Error("Database connection is not ready");
  }

  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: BUCKET_NAME,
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

const uploadBuffer = async ({ file, originalName }) => {
  const fileName = buildFileName(originalName || file.originalname);
  const bucket = getBucket();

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

const findPaymentProof = async (fileName) => {
  if (mongoose.connection.readyState !== 1) {
    await connectDB();
  }

  const bucket = getBucket();
  const files = await bucket
    .find({ filename: path.basename(fileName) })
    .sort({ uploadDate: -1 })
    .limit(1)
    .toArray();

  return files[0] || null;
};

const streamPaymentProof = async (fileName, res) => {
  const file = await findPaymentProof(fileName);

  if (!file) {
    return false;
  }

  const bucket = getBucket();

  res.set({
    "Content-Type":
      file.contentType ||
      file.metadata?.contentType ||
      "application/octet-stream",
    "Content-Length": file.length,
    "Content-Disposition": `inline; filename="${encodeURIComponent(
      file.filename
    )}"`,
    "Cache-Control": "private, max-age=3600",
  });

  await new Promise((resolve, reject) => {
    const downloadStream = bucket.openDownloadStream(file._id);

    downloadStream.on("error", reject);
    downloadStream.on("end", resolve);

    downloadStream.pipe(res);
  });

  return true;
};

const deletePaymentProof = async (fileName) => {
  const file = await findPaymentProof(fileName);

  if (!file) return false;

  await getBucket().delete(file._id);

  return true;
};

module.exports = {
  BUCKET_NAME,
  savePaymentProof,
  findPaymentProof,
  streamPaymentProof,
  deletePaymentProof,
};
