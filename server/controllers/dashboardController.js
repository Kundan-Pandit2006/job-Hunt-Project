const Application = require("../models/Application");
const Job = require("../models/Job");
const SavedJob = require("../models/SavedJob");
const { APPLICATION_STATUSES } = require("../constants");
const { serializeApplication } = require("../utils/serializers");
const { openJobClause } = require("./jobController");

function emptyStatusCounts() {
  return Object.fromEntries(APPLICATION_STATUSES.map((status) => [status, 0]));
}

async function getApplicantDashboard(req, res) {
  const applicantId = req.user._id;

  const [statusAgg, savedJobs, openJobs, recentDocs] = await Promise.all([
    Application.aggregate([
      { $match: { applicant: applicantId } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]),
    SavedJob.countDocuments({ user: applicantId }),
    Job.countDocuments(openJobClause()),
    Application.find({ applicant: applicantId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(3)
      .populate("job")
      .lean()
  ]);

  const byStatus = emptyStatusCounts();
  for (const item of statusAgg) {
    if (byStatus[item._id] !== undefined) byStatus[item._id] = item.count;
  }

  const totalApplications = Object.values(byStatus).reduce((sum, count) => sum + count, 0);
  const recentApplications = recentDocs
    .filter((item) => item.job && typeof item.job.title === "string")
    .map((item) => serializeApplication(item, { job: item.job }));

  res.json({
    success: true,
    stats: {
      totalApplications,
      byStatus,
      underReview: byStatus["Under Review"],
      shortlisted: byStatus.Shortlisted,
      interviews: byStatus["Interview Scheduled"],
      hired: byStatus.Hired,
      selected: byStatus.Selected + byStatus.Hired,
      rejected: byStatus.Rejected,
      savedJobs,
      openJobs
    },
    recentApplications
  });
}

async function getEmployerDashboard(req, res) {
  const employerId = req.user._id;
  const now = new Date();

  const [totalJobs, openJobs, closedJobs, expiredJobs, statusAgg, recentDocs] = await Promise.all([
    Job.countDocuments({ employer: employerId }),
    Job.countDocuments({
      $and: [
        { employer: employerId },
        { status: "Open" },
        { $or: [{ deadline: { $gt: now } }, { deadline: null }] }
      ]
    }),
    Job.countDocuments({ employer: employerId, status: "Closed" }),
    Job.countDocuments({
      employer: employerId,
      status: "Open",
      deadline: { $lte: now }
    }),
    Application.aggregate([
      { $match: { employer: employerId } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]),
    Application.find({ employer: employerId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(4)
      .populate("job")
      .populate("applicant")
      .lean()
  ]);

  const byStatus = emptyStatusCounts();
  for (const item of statusAgg) {
    if (byStatus[item._id] !== undefined) byStatus[item._id] = item.count;
  }

  const totalApplications = Object.values(byStatus).reduce((sum, count) => sum + count, 0);
  const recentApplications = recentDocs
    .filter(
      (item) =>
        item.job &&
        typeof item.job.title === "string" &&
        item.applicant &&
        typeof item.applicant.email === "string"
    )
    .map((item) => serializeApplication(item, { job: item.job, applicant: item.applicant }));

  res.json({
    success: true,
    stats: {
      totalJobs,
      openJobs,
      closedJobs,
      expiredJobs,
      totalApplications,
      interviews: byStatus["Interview Scheduled"],
      shortlisted: byStatus.Shortlisted,
      hired: byStatus.Hired,
      selected: byStatus.Selected + byStatus.Hired,
      underReview: byStatus["Under Review"],
      rejected: byStatus.Rejected,
      byStatus
    },
    recentApplications
  });
}

module.exports = { getApplicantDashboard, getEmployerDashboard };
