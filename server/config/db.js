const mongoose = require("mongoose");
const { config } = require("./env");

async function connectDB(uri) {
  const targetUri = uri || config.mongoUri;

  if (!targetUri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  mongoose.set("strictQuery", true);

  await mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: 10000
  });

  console.log(
    `MongoDB Connected: ${mongoose.connection.name}`
  );

  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
