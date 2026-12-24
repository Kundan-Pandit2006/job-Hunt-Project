const Report = require("../models/Report");
const Job = require("../models/Job");
const ApiError = require("../utils/ApiError");

async function createReport(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) throw ApiError.notFound("Job not found.");

  const reason = String(req.body.reason || "").trim();

  // Avoid stacking duplicate open reports from the same user for the same job.
  const existing = await Report.findOne({
    reporter: req.user._id,
    job: job._id,
    status: "Open"
  }).lean();

  if (existing) {
    return res.json({
      success: true,
      message: "You already reported this job. Our team will review it soon."
    });
  }

  const report = await Report.create({
    reporter: req.user._id,
    job: job._id,
    reason
  });

  return res.status(201).json({
    success: true,
    message: "Report submitted. Thank you for helping keep JobHunt safe.",
    report: { id: String(report._id), status: report.status, createdAt: report.createdAt }
  });
}

module.exports = { createReport };
