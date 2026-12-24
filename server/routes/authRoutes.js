const express = require("express");
const authController = require("../controllers/authController");
const { protect } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimit");
const { registerValidators, loginValidators } = require("../validators/authValidators");

const router = express.Router();

router.post("/register", authLimiter, registerValidators, authController.register);
router.post("/login", authLimiter, loginValidators, authController.login);
router.get("/me", protect, authController.getMe);
router.post("/logout", protect, authController.logout);

module.exports = router;
