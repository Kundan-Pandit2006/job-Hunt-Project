const Job = require("../models/Job");
const Application = require("../models/Application");
const SavedJob = require("../models/SavedJob");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const { getPagination, buildPagination, escapeRegex } = require("../utils/pagination");
const { serializeJob, effectiveJobStatus } = require("../utils/serializers");
const { parseSalary } = require("../utils/salary");
const { parseSkills, matchJobToSkills } = require("../utils/skills");
const { parseDeadline, defaultDeadline } = require("../utils/dates");
const { ROLES, NOTIFICATION_TYPES } = require("../constants");

const SORT_KEYS = ["newest", "oldest", "salary-high", "salary-low", "title-asc"];

function toRegex(value) {
  return { $regex: escapeRegex(value), $options: "i" };
}

function openJobClause(now = new Date()) {
  return {
    status: "Open",
    flagged: { $ne: true },
    $or: [{ deadline: { $gt: now } }, { deadline: null }]
  };
}

function buildPublicMatch(query) {
  const now = new Date();
  const clauses = [
    { status: "Open" },
    { flagged: { $ne: true } },
    { $or: [{ deadline: { $gt: now } }, { deadline: null }] }
  ];

  const text = (value) => (typeof value === "string" ? value.trim() : "");

  const title = text(query.title);
  if (title) clauses.push({ title: toRegex(title) });

  const company = text(query.company);
  if (company) clauses.push({ companyName: toRegex(company) });

  const location = text(query.location);
  if (location) clauses.push({ location: toRegex(location) });

  const type = text(query.type);
  if (type) clauses.push({ type: toRegex(type) });

  const category = text(query.category);
  if (category) clauses.push({ category });

  const experienceLevel = text(query.experienceLevel);
  if (experienceLevel) clauses.push({ experienceLevel });

  const minSalary = Number.parseFloat(query.minSalary);
  if (Number.isFinite(minSalary) && minSalary >= 0) {
    clauses.push({ salaryMax: { $gte: minSalary } });
  }

  const maxSalary = Number.parseFloat(query.maxSalary);
  if (Number.isFinite(maxSalary) && maxSalary >= 0) {
    clauses.push({ salaryMin: { $ne: null, $lte: maxSalary } });
  }

  const q = text(query.q);
  if (q) {
    const regex = toRegex(q);
    clauses.push({
      $or: ["title", "companyName", "location", "category", "description", "requirements", "skills"].map(
        (field) => ({ [field]: regex })
      )
    });
  }

  return { $and: clauses };
}

function publicSortStages(sortKey) {
  switch (sortKey) {
    case "oldest":
      return [{ $sort: { createdAt: 1, _id: 1 } }];
    case "salary-high":
      return [{ $sort: { salaryMax: -1, createdAt: -1 } }];
    case "salary-low":
      return [
        { $addFields: { _salarySort: { $ifNull: ["$salaryMin", 1e15] } } },
        { $sort: { _salarySort: 1, createdAt: -1 } }
      ];
    case "title-asc":
      return [{ $sort: { title: 1, createdAt: -1 } }];
    default:
      return [{ $sort: { createdAt: -1, _id: -1 } }];
  }
}

async function annotateJobsForApplicant(user, jobs) {
  const map = new Map();
  if (!user || user.role !== ROLES.APPLICANT || !jobs.length) return map;

  const ids = jobs.map((job) => job._id || job.id);
  const [saved, applied] = await Promise.all([
    SavedJob.find({ user: user._id, job: { $in: ids } }).select("job").lean(),
    Application.find({ applicant: user._id, job: { $in: ids } }).select("job").lean()
  ]);

  const savedSet = new Set(saved.map((item) => String(item.job)));
  const appliedSet = new Set(applied.map((item) => String(item.job)));

  for (const id of ids) {
    const key = String(id);
    map.set(key, { isSaved: savedSet.has(key), hasApplied: appliedSet.has(key) });
  }

  return map;
}

async function listJobs(req, res) {
  const { page, limit, skip } = getPagination(req.query, 6);
  const sortKey = SORT_KEYS.includes(req.query.sort) ? req.query.sort : "newest";
  const match = buildPublicMatch(req.query);

  const [result] = await Job.aggregate([
    { $match: match },
    ...publicSortStages(sortKey),
    {
      $facet: {
        data: [{ $skip: skip }, { $limit: limit }],
        meta: [{ $count: "total" }]
      }
    }
  ]);

  const docs = result.data || [];
  const total = result.meta[0]?.total || 0;
  const annotations = await annotateJobsForApplicant(req.user, docs);

  const jobs = docs.map((doc) =>
    serializeJob(doc, annotations.get(String(doc._id)) || {})
  );

  res.json({
    success: true,
    jobs,
    pagination: buildPagination({ page, limit, total })
  });
}

async function getJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job || (job.flagged && (!req.user || req.user.role !== ROLES.ADMIN))) {
    throw ApiError.notFound("Job not found.");
  }

  const extras = {};
  if (req.user && req.user.role === ROLES.APPLICANT) {
    const [saved, applied] = await Promise.all([
      SavedJob.exists({ user: req.user._id, job: job._id }),
      Application.exists({ applicant: req.user._id, job: job._id })
    ]);
    extras.isSaved = Boolean(saved);
    extras.hasApplied = Boolean(applied);
  }

  res.json({ success: true, job: serializeJob(job, extras) });
}

async function createJob(req, res) {
  const body = req.body;
  const now = new Date();
  const deadline = body.deadline ? parseDeadline(body.deadline) : defaultDeadline(now);

  if (!deadline) {
    throw ApiError.badRequest("Application deadline is invalid.");
  }
  if (deadline <= now) {
    throw ApiError.badRequest("Application deadline must be in the future.");
  }

  const salary = typeof body.salary === "string" ? body.salary.trim() : "";
  const { salaryMin, salaryMax } = parseSalary(salary);
  const skills =
    body.skills !== undefined && body.skills !== null
      ? parseSkills(body.skills)
      : parseSkills(body.requirements);

  const job = await Job.create({
    employer: req.user._id,
    title: body.title,
    companyName: (body.companyName || "").trim() || req.user.companyName || req.user.name,
    location: body.location,
    type: body.type,
    category: body.category,
    experienceLevel: body.experienceLevel || "Not Specified",
    salary,
    salaryMin,
    salaryMax,
    description: body.description,
    requirements: body.requirements,
    skills,
    status: "Open",
    deadline
  });

  res.status(201).json({
    success: true,
    message: "Job posted successfully.",
    job: serializeJob(job)
  });
}

async function updateJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) throw ApiError.notFound("Job not found.");

  if (String(job.employer) !== String(req.user._id)) {
    throw ApiError.forbidden("You can only manage your own job postings.");
  }

  const body = req.body;

  for (const field of [
    "title",
    "companyName",
    "location",
    "type",
    "category",
    "description",
    "requirements",
    "status"
  ]) {
    if (body[field] !== undefined) {
      job[field] = typeof body[field] === "string" ? body[field].trim() : body[field];
    }
  }

  if (body.category !== undefined) {
    job.category = body.category;
  }

  if (body.experienceLevel !== undefined) {
    job.experienceLevel = body.experienceLevel || "Not Specified";
  }

  if (body.salary !== undefined) {
    job.salary = typeof body.salary === "string" ? body.salary.trim() : "";
    const parsed = parseSalary(job.salary);
    job.salaryMin = parsed.salaryMin;
    job.salaryMax = parsed.salaryMax;
  }

  if (body.requirements !== undefined || body.skills !== undefined) {
    job.skills =
      body.skills !== undefined && body.skills !== null
        ? parseSkills(body.skills)
        : parseSkills(job.requirements);
  }

  if (body.deadline !== undefined && body.deadline !== null && String(body.deadline).trim() !== "") {
    const parsed = parseDeadline(body.deadline);
    if (!parsed) {
      throw ApiError.badRequest("Application deadline is invalid.");
    }
    job.deadline = parsed;
  }

  if (job.status === "Open" && job.deadline.getTime() <= Date.now()) {
    throw ApiError.badRequest("Set a future application deadline before reopening this job.");
  }

  await job.save();

  res.json({
    success: true,
    message: "Job updated successfully.",
    job: serializeJob(job)
  });
}

async function deleteJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) throw ApiError.notFound("Job not found.");

  if (String(job.employer) !== String(req.user._id)) {
    throw ApiError.forbidden("You can only manage your own job postings.");
  }

  const applications = await Application.find({ job: job._id }).select("applicant").lean();

  await Promise.all([
    Job.deleteOne({ _id: job._id }),
    Application.deleteMany({ job: job._id }),
    SavedJob.deleteMany({ job: job._id }),
    Notification.deleteMany({ job: job._id })
  ]);

  const uniqueApplicants = [...new Set(applications.map((item) => String(item.applicant)))];
  if (uniqueApplicants.length) {
    try {
      await Notification.insertMany(
        uniqueApplicants.map((applicantId) => ({
          recipient: applicantId,
          type: NOTIFICATION_TYPES.JOB_REMOVED,
          title: "Job posting removed",
          message: `The job "${job.title}" at ${job.companyName} is no longer available.`,
          job: null,
          application: null
        }))
      );
    } catch (error) {
      console.error("[job delete notification]", error.message);
    }
  }

  res.json({
    success: true,
    message: "Job deleted successfully."
  });
}

async function getEmployerJobs(req, res) {
  const { page, limit, skip } = getPagination(req.query, 6);
  const now = new Date();
  const clauses = [{ employer: req.user._id }];

  const statusFilter = String(req.query.status || "all").toLowerCase();
  if (statusFilter === "open" || statusFilter === "active") {
    clauses.push({ status: "Open" }, { $or: [{ deadline: { $gt: now } }, { deadline: null }] });
  } else if (statusFilter === "expired") {
    clauses.push({ status: "Open", deadline: { $lte: now } });
  } else if (statusFilter === "closed") {
    clauses.push({ status: "Closed" });
  }

  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (q) {
    const regex = toRegex(q);
    clauses.push({
      $or: ["title", "companyName", "location", "category", "type"].map((field) => ({
        [field]: regex
      }))
    });
  }

  const match = clauses.length === 1 ? clauses[0] : { $and: clauses };
  const sort = req.query.sort === "oldest" ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };

  const [docs, total] = await Promise.all([
    Job.find(match).sort(sort).skip(skip).limit(limit).lean(),
    Job.countDocuments(match)
  ]);

  let counts = new Map();
  if (docs.length) {
    const aggregated = await Application.aggregate([
      { $match: { job: { $in: docs.map((doc) => doc._id) } } },
      { $group: { _id: "$job", count: { $sum: 1 } } }
    ]);
    counts = new Map(aggregated.map((item) => [String(item._id), item.count]));
  }

  const jobs = docs.map((doc) =>
    serializeJob(doc, { applicantsCount: counts.get(String(doc._id)) || 0 })
  );

  res.json({
    success: true,
    jobs,
    pagination: buildPagination({ page, limit, total })
  });
}

async function getRecommendedJobs(req, res) {
  const { page, limit } = getPagination(req.query, 6);
  const userSkills = parseSkills(req.user.skills || []);

  if (!userSkills.length) {
    return res.json({
      success: true,
      jobs: [],
      pagination: buildPagination({ page, limit, total: 0 }),
      basedOnSkills: false,
      message: "Add skills to your profile to get personalized job recommendations."
    });
  }

  const jobs = await Job.find(openJobClause()).sort({ createdAt: -1 }).limit(1000).lean();

  const scored = jobs
    .map((job) => {
      const { matchedSkills, score } = matchJobToSkills(userSkills, job);
      return { job, matchedSkills, score };
    })
    .filter((item) => item.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        new Date(b.job.createdAt).getTime() - new Date(a.job.createdAt).getTime()
    );

  const total = scored.length;
  const pageItems = scored.slice((page - 1) * limit, (page - 1) * limit + limit);
  const annotations = await annotateJobsForApplicant(
    req.user,
    pageItems.map((item) => item.job)
  );

  const serialized = pageItems.map(({ job, matchedSkills, score }) =>
    serializeJob(job, {
      ...(annotations.get(String(job._id)) || {}),
      matchScore: score,
      matchedSkills
    })
  );

  return res.json({
    success: true,
    jobs: serialized,
    pagination: buildPagination({ page, limit, total }),
    basedOnSkills: true,
    message: total ? "" : "No open jobs match your current skills yet. Try adding more skills to your profile."
  });
}

module.exports = {
  listJobs,
  getJob,
  createJob,
  updateJob,
  deleteJob,
  getEmployerJobs,
  getRecommendedJobs,
  // exported for dashboard controller
  openJobClause,
  effectiveJobStatus
};
