const app = require("../src/app");
const connectDB = require("../src/config/db");

module.exports = async (req, res) => {
  // Make sure a database connection exists for serverless invocations.
  // The connection is cached by connectDB, so this is cheap after the
  // first request on a warm instance. The health route still works even
  // if the database is temporarily unavailable.
  if (process.env.MONGO_URI) {
    try {
      await connectDB();
    } catch (error) {
      console.error("MongoDB connection error:", error.message);
    }
  }

  return app(req, res);
};

// Allow enough time for a 4 MB upload to be written to MongoDB GridFS.
module.exports.config = { maxDuration: 60 };
