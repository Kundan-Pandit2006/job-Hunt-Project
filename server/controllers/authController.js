const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { signToken } = require("../utils/token");
const { serializeUser } = require("../utils/serializers");
const { ROLES } = require("../constants");

async function register(req, res) {
  const { name, email, password } = req.body;
  const role = req.body.role || ROLES.APPLICANT;

  const existing = await User.findOne({ email });
  if (existing) {
    throw ApiError.conflict("An account with this email already exists.");
  }

  const user = await User.create({
    name,
    email,
    password,
    role,
    title: role === ROLES.EMPLOYER ? "Hiring Manager" : "Job Seeker",
    companyName: role === ROLES.EMPLOYER ? name : ""
  });

  const token = signToken(user);

  res.status(201).json({
    success: true,
    message: "Account created successfully.",
    token,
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

  const token = signToken(user);

  res.json({
    success: true,
    message: "Logged in successfully.",
    token,
    user: serializeUser(user)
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

module.exports = { register, login, getMe, logout };
