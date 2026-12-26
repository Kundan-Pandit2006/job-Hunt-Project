const jwt = require("jsonwebtoken");
const { config } = require("../config/env");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");

const OPTIONAL_AUTH_FIELDS = "role emailVerified blocked";

function extractBearerToken(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

async function userFromToken(token, fields) {
  if (!token) return null;

  let decoded;
  try {
    decoded = jwt.verify(token, config.jwtSecret);
  } catch (error) {
    return null;
  }

  if (!decoded || typeof decoded !== "object" || !decoded.sub) return null;

  const user = await User.findById(decoded.sub).select(
    fields ? `${fields} +tokenVersion` : "+tokenVersion"
  );
  if (!user) return null;

  // Tokens issued before the user's last logout carry an older token version.
  if ((user.tokenVersion || 0) !== (decoded.tv || 0)) return null;

  return user;
}

async function protect(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(ApiError.unauthorized("Please log in to continue."));
    }

    const user = await userFromToken(token);
    if (!user) {
      return next(ApiError.unauthorized("Your session has expired. Please log in again."));
    }

    if (user.blocked) {
      return next(ApiError.forbidden("Your account has been blocked. Please contact support."));
    }

    if (user.emailVerified === false) {
      return next(
        ApiError.forbidden(
          "Please verify your email address to continue.",
          "EMAIL_NOT_VERIFIED"
        )
      );
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Attaches req.user when a valid token is present, but never rejects the request.
 * Useful for public endpoints that enrich responses for logged-in users.
 */
async function optionalAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (token) {
      const user = await userFromToken(token, OPTIONAL_AUTH_FIELDS);
      if (user && !user.blocked && user.emailVerified !== false) req.user = user;
    }
  } catch (error) {
    // Ignore optional auth failures and continue as a guest.
  }
  return next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized("Please log in to continue."));
    }
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden("You do not have permission to perform this action."));
    }
    return next();
  };
}

module.exports = { protect, optionalAuth, authorize };
