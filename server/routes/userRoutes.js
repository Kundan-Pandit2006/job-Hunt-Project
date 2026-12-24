const express = require("express");
const authController = require("../controllers/authController");
const userController = require("../controllers/userController");
const { protect, authorize } = require("../middleware/auth");
const { uploadResume } = require("../middleware/upload");
const { updateProfileValidators, userIdValidators } = require("../validators/userValidators");
const { ROLES } = require("../constants");

const router = express.Router();

router.get("/me", protect, authController.getMe);
router.put("/me", protect, updateProfileValidators, userController.updateMe);
router.patch("/me", protect, updateProfileValidators, userController.updateMe);

router.post(
  "/me/resume",
  protect,
  authorize(ROLES.APPLICANT),
  uploadResume,
  userController.uploadResume
);
router.delete(
  "/me/resume",
  protect,
  authorize(ROLES.APPLICANT),
  userController.deleteResume
);

router.get("/:id", protect, userIdValidators, userController.getUserProfile);
router.get("/:id/resume", protect, userIdValidators, userController.getResume);

module.exports = router;
