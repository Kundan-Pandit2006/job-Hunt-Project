const express = require("express");
const jobController = require("../controllers/jobController");
const applicationController = require("../controllers/applicationController");
const reportController = require("../controllers/reportController");
const { protect, optionalAuth, authorize } = require("../middleware/auth");
const {
  createJobValidators,
  updateJobValidators,
  applyValidators,
  jobIdParamOnlyValidators
} = require("../validators/jobValidators");
const { reportCreateValidators } = require("../validators/adminValidators");
const { ROLES } = require("../constants");

const router = express.Router();

// Public discovery
router.get("/", optionalAuth, jobController.listJobs);

// Applicant recommendations (must be declared before "/:id")
router.get(
  "/recommended",
  protect,
  authorize(ROLES.APPLICANT),
  jobController.getRecommendedJobs
);

// Employer's own postings (must be declared before "/:id")
router.get(
  "/employer/me",
  protect,
  authorize(ROLES.EMPLOYER),
  jobController.getEmployerJobs
);

router.get("/:id", optionalAuth, jobIdParamOnlyValidators, jobController.getJob);

// Employer CRUD
router.post("/", protect, authorize(ROLES.EMPLOYER), createJobValidators, jobController.createJob);
router.put(
  "/:id",
  protect,
  authorize(ROLES.EMPLOYER),
  jobIdParamOnlyValidators,
  updateJobValidators,
  jobController.updateJob
);
router.patch(
  "/:id",
  protect,
  authorize(ROLES.EMPLOYER),
  jobIdParamOnlyValidators,
  updateJobValidators,
  jobController.updateJob
);
router.delete(
  "/:id",
  protect,
  authorize(ROLES.EMPLOYER),
  jobIdParamOnlyValidators,
  jobController.deleteJob
);

// Applicant apply
router.post(
  "/:id/apply",
  protect,
  authorize(ROLES.APPLICANT),
  applyValidators,
  applicationController.applyToJob
);

// Any signed-in job seeker or employer can report a suspicious job posting.
router.post(
  "/:id/report",
  protect,
  authorize(ROLES.APPLICANT, ROLES.EMPLOYER),
  reportCreateValidators,
  reportController.createReport
);

module.exports = router;
