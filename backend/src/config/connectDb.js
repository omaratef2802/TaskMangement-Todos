const mongoose = require("mongoose");

let connectionPromise;

async function connectDb() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (mongoose.connection.readyState === 2 && connectionPromise) {
    return connectionPromise;
  }

  const connection = process.env.MONGODB_URI ||
    (process.env.VERCEL
      ? null
      : "mongodb://127.0.0.1:27017/todos");

  if (!connection) {
    throw new Error("MONGODB_URI must be configured in Vercel");
  }

  connectionPromise = mongoose.connect(connection)
    .then(() => {
      console.log("Successfully connected to MongoDB");
      return mongoose.connection;
    })
    .catch((error) => {
      connectionPromise = null;
      throw error;
    });

  return connectionPromise;
}

module.exports = connectDb;
