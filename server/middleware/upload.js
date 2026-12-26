const path = require("path");
const multer = require("multer");
const { config } = require("../config/env");
const { RESUME_EXTENSIONS, RESUME_MIME_TYPES } = require("../constants");
const ApiError = require("../utils/ApiError");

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

// Keep the upload in memory and hand it to the storage service, which writes
// to local disk in development or Cloudinary in production.
const uploadResume = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: config.maxResumeSizeMb * 1024 * 1024,
    files: 1
  }
}).single("resume");

module.exports = { uploadResume };
