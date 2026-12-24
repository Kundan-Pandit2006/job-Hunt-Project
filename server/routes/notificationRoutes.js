const express = require("express");
const { param } = require("express-validator");
const notificationController = require("../controllers/notificationController");
const { protect } = require("../middleware/auth");
const { validate } = require("../middleware/validate");

const router = express.Router();

router.use(protect);

router.get("/", notificationController.getNotifications);
router.patch("/read-all", notificationController.markAllNotificationsRead);
router.patch(
  "/:id/read",
  [param("id").isMongoId().withMessage("Invalid notification identifier."), validate],
  notificationController.markNotificationRead
);

module.exports = router;
