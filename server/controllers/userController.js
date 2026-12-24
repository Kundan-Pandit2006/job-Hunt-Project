const fs = require("fs");
const path = require("path");
const User = require("../models/User");
const Application = require("../models/Application");
const ApiError = require("../utils/ApiError");
const { config } = require("../config/env");
const { serializeUser } = require("../utils/serializers");
const { parseSkills } = require("../utils/skills");
const { ROLES } = require("../constants");

function resolveResumePath(fileName) {
  return path.join(config.uploadDir, path.basename(fileName));
}

async function removeFileQuietly(fileName) {
  if (!fileName) return;
  try {
    await fs.promises.unlink(resolveResumePath(fileName));
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("[resume cleanup]", error.message);
    }
  }
}

async function updateMe(req, res) {
  const body = req.body;
  const updates = {};

  for (const field of ["name", "title", "location", "phone", "website", "bio"]) {
    if (body[field] !== undefined && body[field] !== null) {
      updates[field] = String(body[field]).trim();
    }
  }

  if (req.user.role === ROLES.EMPLOYER) {
    if (body.companyName !== undefined && body.companyName !== null) {
      updates.companyName = String(body.companyName).trim();
    }
  } else {
    if (body.experience !== undefined && body.experience !== null) {
      updates.experience = String(body.experience).trim();
    }
    if (body.skills !== undefined && body.skills !== null) {
      updates.skills = parseSkills(body.skills);
    }
  }

  if (body.email !== undefined && body.email !== null) {
    const email = String(body.email).trim().toLowerCase();
    if (email !== req.user.email) {
      const existing = await User.findOne({ email, _id: { $ne: req.user._id } }).lean();
      if (existing) {
        throw ApiError.conflict("An account with this email already exists.");
      }
    }
    updates.email = email;
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  );

  res.json({
    success: true,
    message: "Profile updated successfully.",
    user: serializeUser(user)
  });
}

async function uploadResume(req, res) {
  if (!req.file) {
    throw ApiError.badRequest("Please choose a resume file to upload.");
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    await removeFileQuietly(req.file.filename);
    throw ApiError.notFound("User not found.");
  }

  const previousFile = user.resume?.fileName;

  user.resume = {
    fileName: req.file.filename,
    originalName: path.basename(req.file.originalname || "resume").slice(0, 160),
    mimeType: req.file.mimetype || "application/octet-stream",
    size: req.file.size,
    uploadedAt: new Date()
  };

  try {
    await user.save();
  } catch (error) {
    await removeFileQuietly(req.file.filename);
    throw error;
  }

  if (previousFile && previousFile !== req.file.filename) {
    await removeFileQuietly(previousFile);
  }

  res.status(201).json({
    success: true,
    message: "Resume uploaded successfully.",
    user: serializeUser(user)
  });
}

async function deleteResume(req, res) {
  const user = await User.findById(req.user._id);
  if (!user) throw ApiError.notFound("User not found.");

  if (!user.resume || !user.resume.fileName) {
    throw ApiError.badRequest("No resume is currently uploaded.");
  }

  const previousFile = user.resume.fileName;
  user.resume = null;
  await user.save();
  await removeFileQuietly(previousFile);

  res.json({
    success: true,
    message: "Resume removed successfully.",
    user: serializeUser(user)
  });
}

async function canEmployerViewApplicant(employerId, applicantId) {
  const application = await Application.exists({
    employer: employerId,
    applicant: applicantId
  });
  return Boolean(application);
}

async function getUserProfile(req, res) {
  const target = await User.findById(req.params.id);
  if (!target) throw ApiError.notFound("User not found.");

  const isSelf = String(target._id) === String(req.user._id);
  if (!isSelf) {
    if (req.user.role !== ROLES.EMPLOYER || target.role !== ROLES.APPLICANT) {
      throw ApiError.forbidden("You do not have permission to view this profile.");
    }
    const allowed = await canEmployerViewApplicant(req.user._id, target._id);
    if (!allowed) {
      throw ApiError.forbidden("You can only view profiles of applicants who applied to your jobs.");
    }
  }

  res.json({ success: true, user: serializeUser(target) });
}

async function getResume(req, res) {
  const target = await User.findById(req.params.id);
  if (!target) throw ApiError.notFound("User not found.");

  const isSelf = String(target._id) === String(req.user._id);
  if (!isSelf) {
    if (req.user.role !== ROLES.EMPLOYER || target.role !== ROLES.APPLICANT) {
      throw ApiError.forbidden("You do not have permission to access this resume.");
    }
    const allowed = await canEmployerViewApplicant(req.user._id, target._id);
    if (!allowed) {
      throw ApiError.forbidden("You can only access resumes of applicants who applied to your jobs.");
    }
  }

  if (!target.resume || !target.resume.fileName) {
    throw ApiError.notFound("This candidate has not uploaded a resume.");
  }

  const filePath = resolveResumePath(target.resume.fileName);
  if (!fs.existsSync(filePath)) {
    throw ApiError.notFound("The resume file is no longer available.");
  }

  const originalName = (target.resume.originalName || "resume").replace(/["\r\n]/g, "");
  res.setHeader("Content-Type", target.resume.mimeType || "application/octet-stream");
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${originalName}"; filename*=UTF-8''${encodeURIComponent(originalName)}`
  );
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  return res.sendFile(filePath);
}

module.exports = {
  updateMe,
  uploadResume,
  deleteResume,
  getUserProfile,
  getResume
};
