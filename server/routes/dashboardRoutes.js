const express = require("express");
const dashboardController = require("../controllers/dashboardController");
const { protect, authorize } = require("../middleware/auth");
const { ROLES } = require("../constants");

const router = express.Router();

router.get(
  "/applicant",
  protect,
  authorize(ROLES.APPLICANT),
  dashboardController.getApplicantDashboard
);
router.get(
  "/employer",
  protect,
  authorize(ROLES.EMPLOYER),
  dashboardController.getEmployerDashboard
);

module.exports = router;
