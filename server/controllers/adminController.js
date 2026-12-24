const fs = require("fs");
const path = require("path");
const User = require("../models/User");
const Job = require("../models/Job");
const Application = require("../models/Application");
const SavedJob = require("../models/SavedJob");
const Notification = require("../models/Notification");
const NewsletterSubscriber = require("../models/NewsletterSubscriber");
const Report = require("../models/Report");
const AuditLog = require("../models/AuditLog");
const ApiError = require("../utils/ApiError");
const { config } = require("../config/env");
const { getPagination, buildPagination, escapeRegex } = require("../utils/pagination");
const {
  serializeUser,
  serializeJob,
  serializeApplication,
  serializeReport,
  serializeAuditLog
} = require("../utils/serializers");
const { APPLICATION_STATUSES, REPORT_STATUSES, ROLE_VALUES } = require("../constants");

const DAY_MS = 24 * 60 * 60 * 1000;

function toRegex(value) {
  return { $regex: escapeRegex(value), $options: "i" };
}

function textQuery(value) {
  return typeof value === "string" ? value.trim() : "";
}

function buildClauses(clauses) {
  if (!clauses.length) return {};
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}

function startOfUtcDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function lastSevenDays(now) {
  const todayStart = startOfUtcDay(now);
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const day = new Date(todayStart.getTime() - i * DAY_MS);
    days.push({
      key: day.toISOString().slice(0, 10),
      label: day.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      count: 0
    });
  }
  return days;
}

async function logAudit(req, action, targetType, targetId, description) {
  try {
    await AuditLog.create({
      actor: req.user._id,
      action,
      targetType,
      targetId: targetId || null,
      description
    });
  } catch (error) {
    console.error("[audit log]", error.message);
  }
}

async function removeResumeQuietly(fileName) {
  if (!fileName) return;
  try {
    await fs.promises.unlink(path.join(config.uploadDir, path.basename(fileName)));
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("[admin resume cleanup]", error.message);
    }
  }
}

/* ---------------- Overview ---------------- */

async function getOverview(req, res) {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const chartStart = startOfUtcDay(new Date(now.getTime() - 6 * DAY_MS));

  const [
    totalUsers,
    applicantCount,
    employerCount,
    adminCount,
    blockedUsers,
    newUsersWeek,
    totalJobs,
    openJobs,
    closedJobs,
    expiredJobs,
    flaggedJobs,
    featuredJobs,
    applicationStatusAgg,
    newsletterSubscribers,
    openReports,
    jobsByCategoryAgg,
    signupsAgg,
    applicationsAgg,
    recentUsers,
    recentJobs,
    recentApplicationDocs
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: "applicant" }),
    User.countDocuments({ role: "employer" }),
    User.countDocuments({ role: "admin" }),
    User.countDocuments({ blocked: true }),
    User.countDocuments({ createdAt: { $gte: weekAgo } }),
    Job.countDocuments({}),
    Job.countDocuments({ status: "Open", deadline: { $gt: now }, flagged: { $ne: true } }),
    Job.countDocuments({ status: "Closed" }),
    Job.countDocuments({ status: "Open", deadline: { $lte: now } }),
    Job.countDocuments({ flagged: true }),
    Job.countDocuments({ featured: true }),
    Application.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    NewsletterSubscriber.countDocuments({}),
    Report.countDocuments({ status: "Open" }),
    Job.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }]),
    User.aggregate([
      { $match: { createdAt: { $gte: chartStart } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } }
    ]),
    Application.aggregate([
      { $match: { createdAt: { $gte: chartStart } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } }
    ]),
    User.find({}).sort({ createdAt: -1, _id: -1 }).limit(4).lean(),
    Job.find({}).sort({ createdAt: -1, _id: -1 }).limit(4).populate("employer", "name email companyName").lean(),
    Application.find({})
      .sort({ createdAt: -1, _id: -1 })
      .limit(4)
      .populate("job")
      .populate("applicant")
      .lean()
  ]);

  const byStatus = Object.fromEntries(APPLICATION_STATUSES.map((status) => [status, 0]));
  for (const item of applicationStatusAgg) {
    if (byStatus[item._id] !== undefined) byStatus[item._id] = item.count;
  }
  const totalApplications = Object.values(byStatus).reduce((sum, count) => sum + count, 0);

  const signups = lastSevenDays(now);
  const signupMap = new Map(signups.map((day) => [day.key, day]));
  for (const item of signupsAgg) {
    const bucket = signupMap.get(item._id);
    if (bucket) bucket.count = item.count;
  }

  const applications = lastSevenDays(now);
  const applicationMap = new Map(applications.map((day) => [day.key, day]));
  for (const item of applicationsAgg) {
    const bucket = applicationMap.get(item._id);
    if (bucket) bucket.count = item.count;
  }

  const recentApplications = recentApplicationDocs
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
      totalUsers,
      applicants: applicantCount,
      employers: employerCount,
      admins: adminCount,
      blockedUsers,
      newUsersWeek,
      totalJobs,
      openJobs,
      closedJobs,
      expiredJobs,
      flaggedJobs,
      featuredJobs,
      totalApplications,
      interviews: byStatus["Interview Scheduled"],
      hired: byStatus.Hired,
      underReview: byStatus["Under Review"],
      rejected: byStatus.Rejected,
      byStatus,
      newsletterSubscribers,
      openReports
    },
    charts: {
      signups,
      applications,
      jobsByCategory: jobsByCategoryAgg.map((item) => ({
        category: item._id || "Other",
        count: item.count
      })),
      applicationsByStatus: APPLICATION_STATUSES.map((status) => ({
        status,
        count: byStatus[status]
      }))
    },
    recentActivity: {
      users: recentUsers.map(serializeUser),
      jobs: recentJobs.map((job) => {
        const serialized = serializeJob(job);
        serialized.employer = job.employer && job.employer.email
          ? {
              id: String(job.employer._id),
              name: job.employer.name || "",
              email: job.employer.email || "",
              companyName: job.employer.companyName || ""
            }
          : null;
        return serialized;
      }),
      applications: recentApplications
    }
  });
}

/* ---------------- Users ---------------- */

async function listUsers(req, res) {
  const { page, limit, skip } = getPagination(req.query, 10);
  const clauses = [];

  const role = textQuery(req.query.role).toLowerCase();
  if (role && ROLE_VALUES.includes(role)) clauses.push({ role });

  const status = textQuery(req.query.status).toLowerCase();
  if (status === "active") clauses.push({ blocked: { $ne: true } });
  if (status === "blocked") clauses.push({ blocked: true });

  const q = textQuery(req.query.q);
  if (q) {
    const regex = toRegex(q);
    clauses.push({
      $or: ["name", "email", "companyName", "title", "location"].map((field) => ({
        [field]: regex
      }))
    });
  }

  const match = buildClauses(clauses);
  let sort = { createdAt: -1, _id: -1 };
  if (req.query.sort === "oldest") sort = { createdAt: 1, _id: 1 };
  if (req.query.sort === "name") sort = { name: 1, _id: 1 };

  const [docs, total] = await Promise.all([
    User.find(match).sort(sort).skip(skip).limit(limit).lean(),
    User.countDocuments(match)
  ]);

  const ids = docs.map((doc) => doc._id);
  const [applicationCounts, jobCounts] = ids.length
    ? await Promise.all([
        Application.aggregate([
          { $match: { applicant: { $in: ids } } },
          { $group: { _id: "$applicant", count: { $sum: 1 } } }
        ]),
        Job.aggregate([
          { $match: { employer: { $in: ids } } },
          { $group: { _id: "$employer", count: { $sum: 1 } } }
        ])
      ])
    : [[], []];

  const applicationMap = new Map(applicationCounts.map((item) => [String(item._id), item.count]));
  const jobMap = new Map(jobCounts.map((item) => [String(item._id), item.count]));

  const users = docs.map((doc) => ({
    ...serializeUser(doc),
    applicationCount: applicationMap.get(String(doc._id)) || 0,
    jobCount: jobMap.get(String(doc._id)) || 0
  }));

  res.json({
    success: true,
    users,
    pagination: buildPagination({ page, limit, total })
  });
}

async function blockUser(req, res) {
  const target = await User.findById(req.params.id);
  if (!target) throw ApiError.notFound("User not found.");

  if (String(target._id) === String(req.user._id)) {
    throw ApiError.badRequest("You cannot block your own admin account.");
  }
  if (target.role === "admin") {
    throw ApiError.badRequest("Admin accounts cannot be blocked.");
  }

  const blocked = Boolean(req.body.blocked);
  if (target.blocked !== blocked) {
    target.blocked = blocked;
    await target.save();
    await logAudit(
      req,
      blocked ? "user.blocked" : "user.unblocked",
      "user",
      target._id,
      `${blocked ? "Blocked" : "Unblocked"} ${target.email}`
    );
  }

  res.json({
    success: true,
    message: blocked ? "User blocked successfully." : "User unblocked successfully.",
    user: serializeUser(target)
  });
}

async function deleteUser(req, res) {
  const target = await User.findById(req.params.id);
  if (!target) throw ApiError.notFound("User not found.");

  if (String(target._id) === String(req.user._id)) {
    throw ApiError.badRequest("You cannot delete your own admin account.");
  }
  if (target.role === "admin") {
    throw ApiError.badRequest("Admin accounts cannot be deleted.");
  }

  const ownedJobs = await Job.find({ employer: target._id }).select("_id title companyName").lean();
  const ownedJobIds = ownedJobs.map((job) => job._id);

  const jobApplications = ownedJobIds.length
    ? await Application.find({ job: { $in: ownedJobIds } }).select("applicant").lean()
    : [];
  const applicantUserApplications = await Application.find({ applicant: target._id })
    .select("_id applicant")
    .lean();
  const allApplicationIds = [
    ...jobApplications.map((item) => item._id),
    ...applicantUserApplications.map((item) => item._id)
  ];

  const deleteOps = [
    Application.deleteMany({
      $or: [{ applicant: target._id }, { employer: target._id }, { job: { $in: ownedJobIds } }]
    }),
    SavedJob.deleteMany({ $or: [{ user: target._id }, { job: { $in: ownedJobIds } }] }),
    Notification.deleteMany({
      $or: [
        { recipient: target._id },
        { job: { $in: ownedJobIds } },
        ...(allApplicationIds.length ? [{ application: { $in: allApplicationIds } }] : [])
      ]
    }),
    Job.deleteMany({ employer: target._id }),
    Report.deleteMany({ $or: [{ reporter: target._id }, { job: { $in: ownedJobIds } }] })
  ];

  await Promise.all(deleteOps);

  // Notify applicants whose jobs were removed with the employer account.
  const uniqueJobApplicants = [
    ...new Set(jobApplications.map((item) => String(item.applicant)))
  ].filter((id) => id !== String(target._id));
  if (uniqueJobApplicants.length) {
    try {
      await Notification.insertMany(
        uniqueJobApplicants.map((applicantId) => ({
          recipient: applicantId,
          type: "job_removed",
          title: "Job posting removed",
          message: "A job you applied to is no longer available.",
          job: null,
          application: null
        }))
      );
    } catch (error) {
      console.error("[admin delete notifications]", error.message);
    }
  }

  if (target.resume && target.resume.fileName) {
    await removeResumeQuietly(target.resume.fileName);
  }

  await User.deleteOne({ _id: target._id });

  await logAudit(
    req,
    "user.deleted",
    "user",
    target._id,
    `Deleted ${target.role} account ${target.email} (${ownedJobs.length} jobs removed)`
  );

  res.json({
    success: true,
    message: "User and related data deleted successfully."
  });
}

/* ---------------- Jobs ---------------- */

async function listJobs(req, res) {
  const { page, limit, skip } = getPagination(req.query, 10);
  const now = new Date();
  const clauses = [];

  const statusFilter = textQuery(req.query.status).toLowerCase();
  if (statusFilter === "open") {
    clauses.push({ status: "Open" }, { deadline: { $gt: now } }, { flagged: { $ne: true } });
  } else if (statusFilter === "closed") {
    clauses.push({ status: "Closed" });
  } else if (statusFilter === "expired") {
    clauses.push({ status: "Open" }, { deadline: { $lte: now } });
  } else if (statusFilter === "flagged") {
    clauses.push({ flagged: true });
  } else if (statusFilter === "featured") {
    clauses.push({ featured: true });
  }
  // "all" (default) includes every job regardless of status/flag.

  const category = textQuery(req.query.category);
  if (category) clauses.push({ category });

  const employerId = textQuery(req.query.employer);
  if (employerId && /^[a-fA-F0-9]{24}$/.test(employerId)) {
    clauses.push({ employer: employerId });
  }

  const q = textQuery(req.query.q);
  if (q) {
    const regex = toRegex(q);
    clauses.push({
      $or: ["title", "companyName", "location", "category", "type"].map((field) => ({
        [field]: regex
      }))
    });
  }

  const match = buildClauses(clauses);
  const sort = req.query.sort === "oldest" ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };

  const [docs, total] = await Promise.all([
    Job.find(match)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate("employer", "name email companyName")
      .lean(),
    Job.countDocuments(match)
  ]);

  const counts = new Map();
  if (docs.length) {
    const aggregated = await Application.aggregate([
      { $match: { job: { $in: docs.map((doc) => doc._id) } } },
      { $group: { _id: "$job", count: { $sum: 1 } } }
    ]);
    for (const item of aggregated) counts.set(String(item._id), item.count);
  }

  const jobs = docs.map((doc) => {
    const serialized = serializeJob(doc, { applicantsCount: counts.get(String(doc._id)) || 0 });
    serialized.flaggedReason = doc.flaggedReason || "";
    serialized.employer = doc.employer && doc.employer.email
      ? {
          id: String(doc.employer._id),
          name: doc.employer.name || "",
          email: doc.employer.email || "",
          companyName: doc.employer.companyName || ""
        }
      : null;
    return serialized;
  });

  res.json({
    success: true,
    jobs,
    pagination: buildPagination({ page, limit, total })
  });
}

async function moderateJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) throw ApiError.notFound("Job not found.");

  const changes = [];
  if (req.body.flagged !== undefined) {
    const flagged = Boolean(req.body.flagged);
    if (job.flagged !== flagged) {
      job.flagged = flagged;
      if (!flagged) job.flaggedReason = "";
      changes.push(flagged ? "flagged" : "unflagged");
    }
  }
  if (req.body.featured !== undefined) {
    const featured = Boolean(req.body.featured);
    if (job.featured !== featured) {
      job.featured = featured;
      changes.push(featured ? "featured" : "unfeatured");
    }
  }

  if (changes.length) {
    await job.save();
    for (const change of changes) {
      await logAudit(req, `job.${change}`, "job", job._id, `${change} job "${job.title}"`);
    }
  }

  res.json({
    success: true,
    message: changes.length ? "Job updated successfully." : "No changes were applied.",
    job: serializeJob(job)
  });
}

async function deleteJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) throw ApiError.notFound("Job not found.");

  const applications = await Application.find({ job: job._id }).select("applicant").lean();

  await Promise.all([
    Job.deleteOne({ _id: job._id }),
    Application.deleteMany({ job: job._id }),
    SavedJob.deleteMany({ job: job._id }),
    Notification.deleteMany({ job: job._id }),
    Report.deleteMany({ job: job._id })
  ]);

  const uniqueApplicants = [...new Set(applications.map((item) => String(item.applicant)))];
  if (uniqueApplicants.length) {
    try {
      await Notification.insertMany(
        uniqueApplicants.map((applicantId) => ({
          recipient: applicantId,
          type: "job_removed",
          title: "Job posting removed",
          message: `The job "${job.title}" at ${job.companyName} is no longer available.`,
          job: null,
          application: null
        }))
      );
    } catch (error) {
      console.error("[admin job delete notification]", error.message);
    }
  }

  await logAudit(req, "job.deleted", "job", job._id, `Deleted job "${job.title}"`);

  res.json({ success: true, message: "Job deleted successfully." });
}

/* ---------------- Applications ---------------- */

async function listApplications(req, res) {
  const { page, limit, skip } = getPagination(req.query, 10);
  const clauses = [];

  const status = textQuery(req.query.status);
  if (status && APPLICATION_STATUSES.includes(status)) clauses.push({ status });

  if (req.query.job && /^[a-fA-F0-9]{24}$/.test(String(req.query.job))) {
    clauses.push({ job: req.query.job });
  }

  const q = textQuery(req.query.q);
  if (q) {
    const regex = toRegex(q);
    const [matchingJobs, matchingUsers] = await Promise.all([
      Job.find({ $or: [{ title: regex }, { companyName: regex }, { location: regex }] })
        .select("_id")
        .lean(),
      User.find({ $or: [{ name: regex }, { email: regex }] })
        .select("_id")
        .lean()
    ]);
    const jobIds = matchingJobs.map((item) => item._id);
    const userIds = matchingUsers.map((item) => item._id);
    if (!jobIds.length && !userIds.length) {
      return res.json({
        success: true,
        applications: [],
        pagination: buildPagination({ page, limit, total: 0 })
      });
    }
    clauses.push({
      $or: [
        ...(jobIds.length ? [{ job: { $in: jobIds } }] : []),
        ...(userIds.length ? [{ applicant: { $in: userIds } }] : [])
      ]
    });
  }

  const match = buildClauses(clauses);

  const [docs, total] = await Promise.all([
    Application.find(match)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("job")
      .populate("applicant")
      .lean(),
    Application.countDocuments(match)
  ]);

  const applications = docs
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
    applications,
    pagination: buildPagination({ page, limit, total })
  });
}

/* ---------------- Reports ---------------- */

async function listReports(req, res) {
  const { page, limit, skip } = getPagination(req.query, 10);
  const clauses = [];
  const status = textQuery(req.query.status);
  if (status && REPORT_STATUSES.includes(status)) clauses.push({ status });
  const match = buildClauses(clauses);

  const [docs, total] = await Promise.all([
    Report.find(match)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("reporter", "name email role")
      .populate("job")
      .populate("resolvedBy", "name email")
      .lean(),
    Report.countDocuments(match)
  ]);

  const reports = docs.map((doc) =>
    serializeReport(doc, {
      reporter: doc.reporter,
      job: doc.job,
      resolvedBy: doc.resolvedBy
    })
  );

  res.json({
    success: true,
    reports,
    pagination: buildPagination({ page, limit, total })
  });
}

async function updateReport(req, res) {
  const report = await Report.findById(req.params.id);
  if (!report) throw ApiError.notFound("Report not found.");

  report.status = req.body.status;
  report.resolutionNote = typeof req.body.note === "string" ? req.body.note.trim() : "";
  report.resolvedBy = req.user._id;
  report.resolvedAt = new Date();
  await report.save();

  const populated = await Report.findById(report._id)
    .populate("reporter", "name email role")
    .populate("job")
    .populate("resolvedBy", "name email")
    .lean();

  await logAudit(
    req,
    report.status === "Resolved" ? "report.resolved" : "report.dismissed",
    "report",
    report._id,
    `${report.status} report${populated && populated.job ? ` for "${populated.job.title}"` : ""}`
  );

  res.json({
    success: true,
    message: `Report marked as ${report.status.toLowerCase()}.`,
    report: serializeReport(populated, {
      reporter: populated.reporter,
      job: populated.job,
      resolvedBy: populated.resolvedBy
    })
  });
}

/* ---------------- Newsletter ---------------- */

async function listNewsletter(req, res) {
  const { page, limit, skip } = getPagination(req.query, 10);
  const q = textQuery(req.query.q);
  const match = q ? { email: toRegex(q) } : {};

  const [docs, total] = await Promise.all([
    NewsletterSubscriber.find(match).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    NewsletterSubscriber.countDocuments(match)
  ]);

  res.json({
    success: true,
    subscribers: docs.map((doc) => ({
      id: String(doc._id),
      email: doc.email,
      createdAt: doc.createdAt || null
    })),
    pagination: buildPagination({ page, limit, total })
  });
}

/* ---------------- Audit log ---------------- */

async function listAuditLogs(req, res) {
  const { page, limit, skip } = getPagination(req.query, 10);
  const clauses = [];
  const action = textQuery(req.query.action);
  if (action) clauses.push({ action: toRegex(action) });
  const q = textQuery(req.query.q);
  if (q) clauses.push({ description: toRegex(q) });
  const match = buildClauses(clauses);

  const [docs, total] = await Promise.all([
    AuditLog.find(match)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("actor", "name email role")
      .lean(),
    AuditLog.countDocuments(match)
  ]);

  const logs = docs.map((doc) => serializeAuditLog(doc, { actor: doc.actor }));

  res.json({
    success: true,
    logs,
    pagination: buildPagination({ page, limit, total })
  });
}

module.exports = {
  getOverview,
  listUsers,
  blockUser,
  deleteUser,
  listJobs,
  moderateJob,
  deleteJob,
  listApplications,
  listReports,
  updateReport,
  listNewsletter,
  listAuditLogs
};
