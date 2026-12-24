const express = require("express");
const savedJobController = require("../controllers/savedJobController");
const { protect, authorize } = require("../middleware/auth");
const { jobIdParamValidators } = require("../validators/jobValidators");
const { ROLES } = require("../constants");

const router = express.Router();

router.use(protect, authorize(ROLES.APPLICANT));

router.get("/", savedJobController.getSavedJobs);
router.post("/:jobId", jobIdParamValidators, savedJobController.saveJob);
router.delete("/:jobId", jobIdParamValidators, savedJobController.unsaveJob);

module.exports = router;
