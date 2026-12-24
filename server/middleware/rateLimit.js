const { rateLimit } = require("express-rate-limit");
const { config } = require("../config/env");

function createLimiter(limit, message) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => config.env === "test",
    message: { success: false, message }
  });
}

const apiLimiter = createLimiter(600, "Too many requests. Please try again later.");
const authLimiter = createLimiter(50, "Too many authentication attempts. Please try again later.");

module.exports = { apiLimiter, authLimiter };
