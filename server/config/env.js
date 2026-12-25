const path = require("path");
const dotenv = require("dotenv");

const ROOT_DIR = path.join(__dirname, "..", "..");

dotenv.config({ path: path.join(ROOT_DIR, ".env"), quiet: true });

const config = {
  env: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientOrigins: (process.env.CLIENT_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  uploadDir: process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.join(ROOT_DIR, "uploads", "resumes"),
  maxResumeSizeMb: Number(process.env.MAX_RESUME_SIZE_MB) || 5,
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
  // Optional: only set this when local/network DNS resolution needs an override.
  // Leave unset in production (Render uses the platform DNS).
  dnsServers: (process.env.DNS_SERVERS || "")
    .split(",")
    .map((server) => server.trim())
    .filter(Boolean),
  rootDir: ROOT_DIR,
  publicDir: path.join(ROOT_DIR, "public")
};

function assertConfig() {
  const missing = [];
  if (!config.mongoUri) missing.push("MONGODB_URI");
  if (!config.jwtSecret) missing.push("JWT_SECRET");

  if (missing.length) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. ` +
        "Copy .env.example to .env and fill in the values."
    );
  }

  if (config.env === "production" && config.jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long in production.");
  }
}

module.exports = { config, assertConfig };
