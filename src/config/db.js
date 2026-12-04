const mongoose = require("mongoose");

// Cache the connection promise so serverless invocations (Vercel) reuse it
// instead of opening a new connection on every request.
let connectionPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(process.env.MONGO_URI)
      .then((connection) => {
        console.log("MongoDB Connected Successfully");
        return connection;
      })
      .catch((error) => {
        connectionPromise = null;
        console.error("MongoDB Connection Failed:", error.message);
        throw error;
      });
  }

  return connectionPromise;
};

module.exports = connectDB;