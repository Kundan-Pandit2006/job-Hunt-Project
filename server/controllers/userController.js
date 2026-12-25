const User = require("../models/User");
const Application = require("../models/Application");
const ApiError = require("../utils/ApiError");
const { config } = require("../config/env");
const { serializeUser } = require("../utils/serializers");
const { parseSkills } = require("../utils/skills");
const { ROLES } = require("../constants");
const { generateToken, expiryFromMinutes } = require("../utils/secureTokens");
const { sendVerificationEmail } = require("../services/authEmails");
const resumeStorage = require("../services/resumeStorage");

function resumeSnapshot(resume) {
  if (!resume) return null;
  return typeof resume.toObject === "function" ? resume.toObject() : { ...resume };
}

async function updateMe(req, res) {
  const body = req.body;
  const updates = {};
  let pendingVerificationToken = null;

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
      const verification = generateToken();
      pendingVerificationToken = verification.token;
      updates.emailVerified = false;
      updates.emailVerificationTokenHash = verification.hash;
      updates.emailVerificationExpiresAt = expiryFromMinutes(config.emailVerificationTtlMinutes);
    }
    updates.email = email;
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  );

  let message = "Profile updated successfully.";
  if (pendingVerificationToken) {
    const emailSent = await sendVerificationEmail(user, pendingVerificationToken);
    message = emailSent
      ? "Profile updated. Please check your new email address to verify it."
      : "Profile updated, but we could not send a verification email to the new address. Please request a new one.";
  }

  res.json({
    success: true,
    message,
    user: serializeUser(user)
  });
}

async function uploadResume(req, res) {
  if (!req.file) {
    throw ApiError.badRequest("Please choose a resume file to upload.");
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    throw ApiError.notFound("User not found.");
  }

  const previousResume = resumeStorage.hasResume(user.resume) ? resumeSnapshot(user.resume) : null;

  let resumeMetadata;
  try {
    resumeMetadata = await resumeStorage.saveResume(req.file, {
      originalName: req.file.originalname
    });
  } catch (error) {
    console.error("[resume upload]", error.message);
    throw ApiError.badRequest("Resume could not be stored. Please try again.");
  }

  user.resume = resumeMetadata;

  try {
    await user.save();
  } catch (error) {
    await resumeStorage.deleteResume(resumeMetadata);
    throw error;
  }

  if (previousResume) {
    await resumeStorage.deleteResume(previousResume);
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

  if (!resumeStorage.hasResume(user.resume)) {
    throw ApiError.badRequest("No resume is currently uploaded.");
  }

  const previousResume = resumeSnapshot(user.resume);
  user.resume = null;
  await user.save();
  await resumeStorage.deleteResume(previousResume);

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

  if (!resumeStorage.hasResume(target.resume)) {
    throw ApiError.notFound("This candidate has not uploaded a resume.");
  }

  let buffer;
  try {
    buffer = await resumeStorage.getResumeBuffer(target.resume);
  } catch (error) {
    if (error.code === "ENOENT" || error.status === 404) {
      throw ApiError.notFound("The resume file is no longer available.");
    }
    console.error("[resume download]", error.message);
    throw new Error("Unable to retrieve the resume file.");
  }

  const originalName = resumeStorage.safeLookupName(target.resume.originalName || "resume");
  res.setHeader("Content-Type", target.resume.mimeType || "application/octet-stream");
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${originalName}"; filename*=UTF-8''${encodeURIComponent(originalName)}`
  );
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  return res.send(buffer);
}

module.exports = {
  updateMe,
  uploadResume,
  deleteResume,
  getUserProfile,
  getResume
};
