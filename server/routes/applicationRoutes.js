const express = require("express");
const applicationController = require("../controllers/applicationController");
const { protect, authorize } = require("../middleware/auth");
const { updateApplicationStatusValidators } = require("../validators/jobValidators");
const { ROLES } = require("../constants");

const router = express.Router();

router.get("/me", protect, authorize(ROLES.APPLICANT), applicationController.getMyApplications);
router.get(
  "/employer",
  protect,
  authorize(ROLES.EMPLOYER),
  applicationController.getEmployerApplications
);
router.patch(
  "/:id/status",
  protect,
  authorize(ROLES.EMPLOYER),
  updateApplicationStatusValidators,
  applicationController.updateApplicationStatus
);

module.exports = router;
