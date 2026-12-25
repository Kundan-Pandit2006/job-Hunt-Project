const express = require("express");
const authController = require("../controllers/authController");
const { protect } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimit");
const {
  registerValidators,
  loginValidators,
  verifyEmailValidators,
  resendVerificationValidators,
  forgotPasswordValidators,
  resetPasswordValidators
} = require("../validators/authValidators");

const router = express.Router();

router.post("/register", authLimiter, registerValidators, authController.register);
router.post("/login", authLimiter, loginValidators, authController.login);
router.post("/verify-email", authLimiter, verifyEmailValidators, authController.verifyEmail);
router.post(
  "/resend-verification",
  authLimiter,
  resendVerificationValidators,
  authController.resendVerification
);
router.post("/forgot-password", authLimiter, forgotPasswordValidators, authController.forgotPassword);
router.post("/reset-password", authLimiter, resetPasswordValidators, authController.resetPassword);
router.get("/me", protect, authController.getMe);
router.post("/logout", protect, authController.logout);

module.exports = router;
