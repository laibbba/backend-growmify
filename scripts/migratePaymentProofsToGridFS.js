/**
 * One-time (idempotent) migration: copy existing payment proof files from
 * the local uploads directory into MongoDB GridFS.
 *
 * Why: payment proofs used to be stored on disk, which is ephemeral on
 * Vercel/Lambda. Files already on disk are kept in place (nothing is
 * deleted) but are also uploaded to GridFS so they keep working in
 * deployed environments.
 *
 * Usage (from the backend directory):
 *   node scripts/migratePaymentProofsToGridFS.js
 */
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const connectDB = require("../src/config/db");
const PaymentProof = require("../src/models/PaymentProof");
const { paymentProofsDir } = require("../src/config/uploadPaths");

const BUCKET_NAME = "paymentProofs";

const MIME_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

const uploadFile = (bucket, fileName, buffer, contentType) =>
  new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(fileName, {
      contentType,
      metadata: {
        originalName: fileName,
        contentType,
        migratedFromDisk: true,
      },
    });

    uploadStream.on("finish", resolve);
    uploadStream.on("error", reject);

    uploadStream.end(buffer);
  });

(async () => {
  try {
    await connectDB();

    if (!fs.existsSync(paymentProofsDir)) {
      console.log(`No uploads directory found at ${paymentProofsDir}`);
      await mongoose.disconnect();
      return;
    }

    const bucket = new mongoose.mongo.GridFSBucket(
      mongoose.connection.db,
      { bucketName: BUCKET_NAME }
    );

    const entries = fs
      .readdirSync(paymentProofsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile());

    // Only copy files that existing payment proof records actually point
    // to. Unrelated files in the directory are left alone.
    const referencedFiles = new Set(
      (await PaymentProof.distinct("proofFile"))
        .filter(Boolean)
        .map((value) => path.basename(String(value)))
    );

    let uploaded = 0;
    let skipped = 0;

    for (const entry of entries) {
      const fileName = entry.name;
      const filePath = path.join(paymentProofsDir, fileName);

      if (!referencedFiles.has(fileName)) {
        skipped += 1;
        continue;
      }

      const existing = await bucket
        .find({ filename: fileName })
        .limit(1)
        .toArray();

      if (existing.length > 0) {
        skipped += 1;
        continue;
      }

      const buffer = fs.readFileSync(filePath);
      const contentType =
        MIME_TYPES[path.extname(fileName).toLowerCase()] ||
        "application/octet-stream";

      await uploadFile(bucket, fileName, buffer, contentType);

      uploaded += 1;
      console.log(`Uploaded ${fileName} (${contentType}, ${buffer.length} bytes)`);
    }

    console.log(
      `\nMigration complete: ${uploaded} uploaded, ${skipped} already present.`
    );
    console.log("Existing disk files were left untouched.");

    await mongoose.disconnect();
  } catch (error) {
    console.error("Migration failed:", error.message);
    process.exit(1);
  }
})();
