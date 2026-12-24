const express = require("express");
const adminController = require("../controllers/adminController");
const { protect, authorize } = require("../middleware/auth");
const { ROLES } = require("../constants");
const {
  adminUserIdValidators,
  adminJobIdValidators,
  adminReportIdValidators,
  blockUserValidators,
  moderateJobValidators,
  reportUpdateValidators
} = require("../validators/adminValidators");

const router = express.Router();

// Every admin endpoint requires a valid, non-blocked admin session.
router.use(protect, authorize(ROLES.ADMIN));

router.get("/overview", adminController.getOverview);

router.get("/users", adminController.listUsers);
router.patch("/users/:id/block", blockUserValidators, adminController.blockUser);
router.delete("/users/:id", adminUserIdValidators, adminController.deleteUser);

router.get("/jobs", adminController.listJobs);
router.patch("/jobs/:id", moderateJobValidators, adminController.moderateJob);
router.delete("/jobs/:id", adminJobIdValidators, adminController.deleteJob);

router.get("/applications", adminController.listApplications);

router.get("/reports", adminController.listReports);
router.patch("/reports/:id", reportUpdateValidators, adminController.updateReport);

router.get("/newsletter", adminController.listNewsletter);
router.get("/audit-logs", adminController.listAuditLogs);

module.exports = router;
