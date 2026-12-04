const os = require("os");
const path = require("path");
const fs = require("fs");

// Vercel/AWS Lambda only allow writes inside the temporary directory.
const isServerless = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);

const uploadsRoot = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : isServerless
    ? path.join(os.tmpdir(), "invoice-uploads")
    : path.resolve(__dirname, "../../uploads");

const companyLogosDir = path.join(uploadsRoot, "company-logos");
const paymentProofsDir = path.join(uploadsRoot, "payment-proofs");

const ensureDir = (directory) => {
  fs.mkdirSync(directory, { recursive: true });
  return directory;
};

module.exports = {
  uploadsRoot,
  companyLogosDir,
  paymentProofsDir,
  ensureDir,
};
