const mongoose = require("mongoose");

let connectionPromise;

async function connectDb() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  if (!connectionPromise) {
    const connection = process.env.MONGODB_URI;
    if (!connection && process.env.VERCEL === "1") {
      throw new Error("MONGODB_URI must be configured in Vercel project settings");
    }
    const uri = connection || "mongodb://127.0.0.1:27017/todos";
    connectionPromise = mongoose.connect(uri)
      .then(() => {
        console.log("Successfully connected to MongoDB");
        return mongoose.connection;
      })
      .finally(() => {
        connectionPromise = null;
      });
  }

  return connectionPromise;
}

module.exports = connectDb;
