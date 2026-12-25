const path = require("path");
const dotenv = require("dotenv");

const ROOT_DIR = path.join(__dirname, "..", "..");

dotenv.config({ path: path.join(ROOT_DIR, ".env"), quiet: true });

const env = process.env.NODE_ENV || "development";
const port = Number(process.env.PORT) || 5000;

function defaultEmailProvider() {
  if (process.env.EMAIL_PROVIDER) return process.env.EMAIL_PROVIDER;
  if (env === "production") return "resend";
  if (env === "test") return "memory";
  return process.env.RESEND_API_KEY ? "resend" : "console";
}

const config = {
  env,
  port,
  mongoUri: process.env.MONGODB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientOrigins: (process.env.CLIENT_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  appBaseUrl: (process.env.APP_BASE_URL || `http://localhost:${port}`).replace(/\/+$/, ""),
  emailProvider: String(defaultEmailProvider()).toLowerCase(),
  resendApiKey: process.env.RESEND_API_KEY || "",
  emailFrom: process.env.EMAIL_FROM || "",
  emailVerificationTtlMinutes: Number(process.env.EMAIL_VERIFICATION_TTL_MINUTES) || 1440,
  passwordResetTtlMinutes: Number(process.env.PASSWORD_RESET_TTL_MINUTES) || 60,
  resumeStorage: String(
    process.env.RESUME_STORAGE || (env === "production" ? "cloudinary" : "local")
  ).toLowerCase(),
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || "",
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || "",
  cloudinaryFolder: process.env.CLOUDINARY_FOLDER || "jobhunt/resumes",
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

  if (config.env === "production") {
    if (config.jwtSecret && config.jwtSecret.length < 32) {
      throw new Error("JWT_SECRET must be at least 32 characters long in production.");
    }
    if (!["resend", "console"].includes(config.emailProvider)) {
      throw new Error("EMAIL_PROVIDER must be 'resend' or 'console' in production.");
    }
    if (config.emailProvider === "resend") {
      if (!config.resendApiKey) missing.push("RESEND_API_KEY");
      if (!config.emailFrom) missing.push("EMAIL_FROM");
    }
    if (config.emailProvider === "console") {
      console.warn(
        "[config] EMAIL_PROVIDER=console is enabled in production. Emails are only printed to logs; use Resend for a public deployment."
      );
    }
    if (!process.env.APP_BASE_URL) missing.push("APP_BASE_URL");
  }

  if (!["local", "cloudinary"].includes(config.resumeStorage)) {
    throw new Error("RESUME_STORAGE must be 'local' or 'cloudinary'.");
  }
  if (config.resumeStorage === "cloudinary") {
    if (!config.cloudinaryCloudName) missing.push("CLOUDINARY_CLOUD_NAME");
    if (!config.cloudinaryApiKey) missing.push("CLOUDINARY_API_KEY");
    if (!config.cloudinaryApiSecret) missing.push("CLOUDINARY_API_SECRET");
  }

  if (missing.length) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. ` +
        "Copy .env.example to .env and fill in the values."
    );
  }
}

module.exports = { config, assertConfig };
