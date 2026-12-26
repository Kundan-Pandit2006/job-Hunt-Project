const Application = require("../models/Application");
const Job = require("../models/Job");
const SavedJob = require("../models/SavedJob");
const { serializeApplication } = require("../utils/serializers");
const {
  statusCountsFromAggregation,
  totalStatusCount
} = require("../utils/statusCounts");
const { openJobClause } = require("./jobController");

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

  const byStatus = statusCountsFromAggregation(statusAgg);
  const totalApplications = totalStatusCount(byStatus);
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

  const [jobStatsAgg, statusAgg, recentDocs] = await Promise.all([
    Job.aggregate([
      { $match: { employer: employerId } },
      {
        $group: {
          _id: null,
          totalJobs: { $sum: 1 },
          openJobs: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$status", "Open"] },
                    {
                      $or: [
                        { $gt: ["$deadline", now] },
                        { $eq: [{ $ifNull: ["$deadline", null] }, null] }
                      ]
                    }
                  ]
                },
                1,
                0
              ]
            }
          },
          closedJobs: { $sum: { $cond: [{ $eq: ["$status", "Closed"] }, 1, 0] } },
          expiredJobs: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$status", "Open"] },
                    { $ne: [{ $ifNull: ["$deadline", null] }, null] },
                    { $lte: ["$deadline", now] }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      }
    ]),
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

  const jobStats = jobStatsAgg[0] || {
    totalJobs: 0,
    openJobs: 0,
    closedJobs: 0,
    expiredJobs: 0
  };
  const { totalJobs, openJobs, closedJobs, expiredJobs } = jobStats;
  const byStatus = statusCountsFromAggregation(statusAgg);
  const totalApplications = totalStatusCount(byStatus);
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
