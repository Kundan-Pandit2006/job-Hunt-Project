const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { config } = require("../config/env");
const { ROLE_VALUES, ROLES } = require("../constants");

const resumeSchema = new mongoose.Schema(
  {
    storage: { type: String, enum: ["local", "cloudinary"], default: "local" },
    fileName: { type: String, default: "" },
    publicId: { type: String, default: "" },
    url: { type: String, default: "" },
    resourceType: { type: String, default: "" },
    originalName: { type: String, required: true },
    mimeType: { type: String, default: "application/octet-stream" },
    size: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required."],
      trim: true,
      minlength: [2, "Name must be at least 2 characters long."],
      maxlength: [80, "Name cannot exceed 80 characters."]
    },
    email: {
      type: String,
      required: [true, "Email is required."],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [120, "Email cannot exceed 120 characters."]
    },
    password: {
      type: String,
      required: [true, "Password is required."],
      select: false
    },
    role: {
      type: String,
      enum: ROLE_VALUES,
      required: true
    },
    title: { type: String, default: "", trim: true, maxlength: 100 },
    location: { type: String, default: "", trim: true, maxlength: 100 },
    phone: { type: String, default: "", trim: true, maxlength: 30 },
    website: { type: String, default: "", trim: true, maxlength: 200 },
    bio: { type: String, default: "", trim: true, maxlength: 2000 },
    companyName: { type: String, default: "", trim: true, maxlength: 120 },
    experience: { type: String, default: "", trim: true, maxlength: 60 },
    skills: { type: [String], default: [] },
    resume: { type: resumeSchema, default: null },
    // Accounts created before email verification existed (or created by tools)
    // default to verified; public registration explicitly sets this to false.
    emailVerified: { type: Boolean, default: true },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    // Blocked accounts cannot log in or use existing tokens.
    blocked: { type: Boolean, default: false },
    // Incremented on logout so previously issued JWTs are rejected server-side.
    tokenVersion: { type: Number, default: 0, select: false }
  },
  { timestamps: true }
);

userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ role: 1, blocked: 1 });
userSchema.index({ emailVerificationTokenHash: 1 });
userSchema.index({ passwordResetTokenHash: 1 });
userSchema.index({ createdAt: -1 });

userSchema.pre("save", async function hashPassword() {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, config.bcryptRounds);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.defaultTitle = function defaultTitle() {
  return this.role === ROLES.EMPLOYER ? "Hiring Manager" : "Job Seeker";
};

module.exports = mongoose.model("User", userSchema);
