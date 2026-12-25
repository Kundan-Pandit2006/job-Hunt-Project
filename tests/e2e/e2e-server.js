/**
 * Dedicated server used by the Playwright E2E suite.
 *
 * It starts an in-memory MongoDB instance, seeds the demo data and serves the
 * real Express app on E2E_PORT (default 5077), so tests never touch the
 * developer's local database or uploads.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const PORT = Number(process.env.E2E_PORT) || 5077;
const cachedBinaries = [
  path.join(os.homedir(), ".cache", "mongodb-binaries", "mongod-x64-win32-7.0.14.exe"),
  path.join(os.homedir(), ".cache", "mongodb-binaries", "mongod-x64-debian-7.0.14"),
  path.join(os.homedir(), ".cache", "mongodb-binaries", "mongod-x64-ubuntu-7.0.14")
];
const cachedBinary = cachedBinaries.find((candidate) => fs.existsSync(candidate));

process.env.NODE_ENV = "test";
process.env.PORT = String(PORT);
process.env.JWT_SECRET = "e2e-secret-for-jobhunt-playwright-tests-0123456789";
process.env.BCRYPT_ROUNDS = "4";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/jobhunt-e2e-placeholder";
process.env.APP_BASE_URL = `http://127.0.0.1:${PORT}`;
process.env.EMAIL_PROVIDER = "memory";
process.env.RESUME_STORAGE = "local";
process.env.MONGOMS_VERSION = "7.0.14";

// Test-only seed fixtures (the seed script itself has no default credentials).
process.env.SEED_EMPLOYER_NAME = "Priya Sharma";
process.env.SEED_EMPLOYER_EMAIL = "employer@jobhunt.com";
process.env.SEED_EMPLOYER_PASSWORD = "e2e-employer-pass";
process.env.SEED_APPLICANT_NAME = "Rohit Kumar";
process.env.SEED_APPLICANT_EMAIL = "applicant@jobhunt.com";
process.env.SEED_APPLICANT_PASSWORD = "e2e-applicant-pass";
process.env.SEED_ADMIN_NAME = "Platform Admin";
process.env.SEED_ADMIN_EMAIL = "admin@jobhunt.com";
process.env.SEED_ADMIN_PASSWORD = "e2e-admin-pass";
if (cachedBinary) {
  process.env.MONGOMS_SYSTEM_BINARY = cachedBinary;
}

const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "jobhunt-e2e-uploads-"));
process.env.UPLOAD_DIR = uploadDir;

const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const app = require("../../server/app");
const { connectDB } = require("../../server/config/db");
const { seedDemoData } = require("../../server/seed");

let mongo;
let server;

async function shutdown(signal) {
  console.log(`\n${signal || "shutdown"} received. Stopping E2E server...`);
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  } catch (error) {
    console.error("Error during E2E server shutdown:", error.message);
  } finally {
    fs.rmSync(uploadDir, { recursive: true, force: true });
    process.exit(0);
  }
}

async function start() {
  mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri());
  await seedDemoData({ log: (message) => console.log(`[seed] ${message}`) });

  server = app.listen(PORT, "127.0.0.1", () => {
    console.log(`E2E server ready at http://127.0.0.1:${PORT}`);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start().catch(async (error) => {
  console.error("Failed to start E2E server:", error);
  try {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  } catch (cleanupError) {
    // ignore
  }
  fs.rmSync(uploadDir, { recursive: true, force: true });
  process.exit(1);
});
