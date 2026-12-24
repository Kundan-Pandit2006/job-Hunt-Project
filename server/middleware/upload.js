const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { config } = require("../config/env");
const { RESUME_EXTENSIONS, RESUME_MIME_TYPES } = require("../constants");
const ApiError = require("../utils/ApiError");

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination(req, file, callback) {
    fs.mkdir(config.uploadDir, { recursive: true }, (error) => {
      callback(error, config.uploadDir);
    });
  },
  filename(req, file, callback) {
    // Never trust the client supplied file name; generate a random one and
    // keep only an allow-listed extension.
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = RESUME_EXTENSIONS.includes(ext) ? ext : ".bin";
    callback(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${safeExt}`);
  }
});

function fileFilter(req, file, callback) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  const mime = (file.mimetype || "").toLowerCase();

  if (!RESUME_EXTENSIONS.includes(ext)) {
    return callback(ApiError.badRequest("Only PDF, DOC, and DOCX files are allowed."));
  }
  if (mime && !RESUME_MIME_TYPES.includes(mime)) {
    return callback(ApiError.badRequest("Only PDF, DOC, and DOCX files are allowed."));
  }
  return callback(null, true);
}

const uploadResume = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: config.maxResumeSizeMb * 1024 * 1024,
    files: 1
  }
}).single("resume");

module.exports = { uploadResume };
