const bcrypt = require("bcryptjs");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { config } = require("../config/env");
const { signToken } = require("../utils/token");
const { serializeUser } = require("../utils/serializers");
const { ROLES } = require("../constants");
const { generateToken, hashToken, expiryFromMinutes } = require("../utils/secureTokens");
const { sendVerificationEmail, sendPasswordResetEmail } = require("../services/authEmails");

async function register(req, res) {
  const { name, email, password } = req.body;
  const role = req.body.role || ROLES.APPLICANT;

  const existing = await User.findOne({ email });
  if (existing) {
    throw ApiError.conflict("An account with this email already exists.");
  }

  const verification = generateToken();

  const user = await User.create({
    name,
    email,
    password,
    role,
    title: role === ROLES.EMPLOYER ? "Hiring Manager" : "Job Seeker",
    companyName: role === ROLES.EMPLOYER ? name : "",
    emailVerified: false,
    emailVerificationTokenHash: verification.hash,
    emailVerificationExpiresAt: expiryFromMinutes(config.emailVerificationTtlMinutes)
  });

  const emailSent = await sendVerificationEmail(user, verification.token);

  res.status(201).json({
    success: true,
    message: emailSent
      ? "Account created. Please check your email to verify your account."
      : "Account created, but we could not send the verification email. Please request a new verification email.",
    requiresVerification: true,
    emailSent,
    user: serializeUser(user)
  });
}

async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+password +tokenVersion");
  if (!user) {
    throw ApiError.unauthorized("Invalid email or password.");
  }

  const matches = await user.comparePassword(password);
  if (!matches) {
    throw ApiError.unauthorized("Invalid email or password.");
  }

  if (user.blocked) {
    throw ApiError.forbidden("Your account has been blocked. Please contact support.");
  }

  if (user.emailVerified === false) {
    throw ApiError.forbidden(
      "Please verify your email address before logging in.",
      "EMAIL_NOT_VERIFIED"
    );
  }

  const token = signToken(user);

  res.json({
    success: true,
    message: "Logged in successfully.",
    token,
    user: serializeUser(user)
  });
}

async function verifyEmail(req, res) {
  const tokenHash = hashToken(req.body.token);
  const user = await User.findOneAndUpdate(
    {
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() }
    },
    {
      $set: { emailVerified: true },
      $unset: { emailVerificationTokenHash: "", emailVerificationExpiresAt: "" }
    },
    { returnDocument: "after", runValidators: true }
  );

  if (!user) {
    throw ApiError.badRequest("This verification link is invalid or has expired.");
  }

  res.json({
    success: true,
    message: "Email verified successfully. You can now log in."
  });
}

async function resendVerification(req, res) {
  const email = String(req.body.email || "").trim().toLowerCase();
  const message =
    "If an account with that email exists and is not verified, a new verification email has been sent.";

  const user = await User.findOne({ email });
  if (user && !user.blocked && user.emailVerified === false) {
    const verification = generateToken();
    user.emailVerificationTokenHash = verification.hash;
    user.emailVerificationExpiresAt = expiryFromMinutes(config.emailVerificationTtlMinutes);
    await user.save();
    await sendVerificationEmail(user, verification.token);
  }

  res.json({ success: true, message });
}

async function forgotPassword(req, res) {
  const email = String(req.body.email || "").trim().toLowerCase();
  const message = "If an account with that email exists, a password reset link has been sent.";

  const user = await User.findOne({ email });
  if (user && !user.blocked) {
    const reset = generateToken();
    user.passwordResetTokenHash = reset.hash;
    user.passwordResetExpiresAt = expiryFromMinutes(config.passwordResetTtlMinutes);
    await user.save();
    await sendPasswordResetEmail(user, reset.token);
  }

  res.json({ success: true, message });
}

async function resetPassword(req, res) {
  const tokenHash = hashToken(req.body.token);
  const passwordHash = await bcrypt.hash(req.body.password, config.bcryptRounds);

  // Atomically claim the single-use token, hash the new password, and
  // invalidate existing sessions by incrementing tokenVersion.
  const user = await User.findOneAndUpdate(
    {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() }
    },
    {
      $set: { password: passwordHash, emailVerified: true },
      $unset: {
        passwordResetTokenHash: "",
        passwordResetExpiresAt: "",
        emailVerificationTokenHash: "",
        emailVerificationExpiresAt: ""
      },
      $inc: { tokenVersion: 1 }
    },
    { returnDocument: "after" }
  );

  if (!user) {
    throw ApiError.badRequest("This password reset link is invalid or has expired.");
  }

  res.json({
    success: true,
    message: "Password reset successfully. Please log in with your new password."
  });
}

async function getMe(req, res) {
  res.json({ success: true, user: serializeUser(req.user) });
}

async function logout(req, res) {
  // Bump the token version so every previously issued token for this user is
  // rejected, even if it has not expired yet.
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });

  res.json({ success: true, message: "Logged out successfully." });
}

module.exports = {
  register,
  login,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  getMe,
  logout
};
