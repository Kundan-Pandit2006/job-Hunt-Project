const SavedJob = require("../models/SavedJob");
const Job = require("../models/Job");
const Application = require("../models/Application");
const ApiError = require("../utils/ApiError");
const { getPagination, buildPagination } = require("../utils/pagination");
const { serializeJob } = require("../utils/serializers");

async function getSavedJobs(req, res) {
  const { page, limit, skip } = getPagination(req.query, 6);

  const [saved, total] = await Promise.all([
    SavedJob.find({ user: req.user._id })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("job")
      .lean(),
    SavedJob.countDocuments({ user: req.user._id })
  ]);

  const validEntries = saved.filter((item) => item.job && typeof item.job.title === "string");
  const jobIds = validEntries.map((item) => item.job._id);

  let appliedSet = new Set();
  if (jobIds.length) {
    const applied = await Application.find({
      applicant: req.user._id,
      job: { $in: jobIds }
    })
      .select("job")
      .lean();
    appliedSet = new Set(applied.map((item) => String(item.job)));
  }

  const jobs = validEntries.map((item) =>
    serializeJob(item.job, {
      isSaved: true,
      hasApplied: appliedSet.has(String(item.job._id))
    })
  );

  res.json({
    success: true,
    jobs,
    pagination: buildPagination({ page, limit, total })
  });
}

async function saveJob(req, res) {
  const jobId = req.params.jobId;
  const job = await Job.findById(jobId);
  if (!job) throw ApiError.notFound("Job not found.");

  const existing = await SavedJob.findOne({ user: req.user._id, job: job._id });
  if (existing) {
    return res.json({
      success: true,
      message: "Job is already saved.",
      saved: true,
      jobId: String(job._id)
    });
  }

  try {
    await SavedJob.create({ user: req.user._id, job: job._id });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.json({
        success: true,
        message: "Job is already saved.",
        saved: true,
        jobId: String(job._id)
      });
    }
    throw error;
  }

  return res.status(201).json({
    success: true,
    message: "Job saved successfully.",
    saved: true,
    jobId: String(job._id)
  });
}

async function unsaveJob(req, res) {
  const jobId = req.params.jobId;
  await SavedJob.deleteOne({ user: req.user._id, job: jobId });

  res.json({
    success: true,
    message: "Job removed from saved jobs.",
    saved: false,
    jobId
  });
}

module.exports = { getSavedJobs, saveJob, unsaveJob };
