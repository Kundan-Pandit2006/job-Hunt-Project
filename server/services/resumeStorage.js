const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { config } = require("../config/env");
const { RESUME_EXTENSIONS } = require("../constants");
const cloudinaryProvider = require("./cloudinaryProvider");

function hasResume(resume) {
  return Boolean(resume && (resume.fileName || resume.publicId || resume.url));
}

function localPath(fileName) {
  return path.join(config.uploadDir, path.basename(fileName));
}

function safeLookupName(fileName) {
  return (fileName || "resume").replace(/["\\\r\n]/g, "").slice(0, 160);
}

async function saveResume(file, { originalName } = {}) {
  if (!file || !file.buffer) {
    throw new Error("Uploaded resume data is missing.");
  }

  const sourceName = path.basename(originalName || file.originalname || "resume").slice(0, 160);
  const ext = path.extname(sourceName).toLowerCase();
  const safeExt = RESUME_EXTENSIONS.includes(ext) ? ext : ".bin";
  const randomId = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}`;
  const baseMetadata = {
    originalName: sourceName || "resume",
    mimeType: file.mimetype || "application/octet-stream",
    size: file.size || file.buffer.length,
    uploadedAt: new Date()
  };

  if (config.resumeStorage === "cloudinary") {
    const uploaded = await cloudinaryProvider.uploadResumeBuffer(file.buffer, {
      publicId: `${randomId}${safeExt}`,
      originalName: sourceName,
      mimeType: baseMetadata.mimeType
    });
    return {
      ...baseMetadata,
      storage: "cloudinary",
      fileName: "",
      publicId: uploaded.publicId,
      url: uploaded.url || "",
      resourceType: uploaded.resourceType || "raw"
    };
  }

  if (config.resumeStorage !== "local") {
    throw new Error(`Unsupported RESUME_STORAGE: ${config.resumeStorage}`);
  }

  fs.mkdirSync(config.uploadDir, { recursive: true });
  const fileName = `${randomId}${safeExt}`;
  await fs.promises.writeFile(localPath(fileName), file.buffer);

  return {
    ...baseMetadata,
    storage: "local",
    fileName,
    publicId: "",
    url: "",
    resourceType: ""
  };
}

async function deleteResume(resume) {
  if (!hasResume(resume)) return;
  try {
    if (resume.storage === "cloudinary" || resume.publicId) {
      await cloudinaryProvider.deleteResumeAsset(resume.publicId);
    } else if (resume.fileName) {
      await fs.promises.unlink(localPath(resume.fileName));
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("[resume cleanup]", error.message);
    }
  }
}

async function getResumeBuffer(resume) {
  if (!hasResume(resume)) {
    throw new Error("Resume not found.");
  }
  if (resume.storage === "cloudinary" || resume.publicId) {
    return cloudinaryProvider.fetchResumeBuffer(resume.publicId);
  }
  return fs.promises.readFile(localPath(resume.fileName));
}

module.exports = {
  hasResume,
  saveResume,
  deleteResume,
  getResumeBuffer,
  safeLookupName
};
