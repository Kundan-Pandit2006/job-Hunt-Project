const mongoose = require("mongoose");
const Application = require("../models/Application");
const Job = require("../models/Job");
const Notification = require("../models/Notification");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { getPagination, buildPagination } = require("../utils/pagination");
const { serializeApplication, effectiveJobStatus } = require("../utils/serializers");
const { hasResume } = require("../services/resumeStorage");
const {
  sendApplicationConfirmationEmail,
  sendNewApplicationEmail,
  sendApplicationStatusEmail
} = require("../services/applicationEmails");
const {
  APPLICATION_STATUSES,
  NOTIFICATION_TYPES,
  normalizeApplicationStatus
} = require("../constants");

function activeStatusQuery(status) {
  if (!status || !APPLICATION_STATUSES.includes(status)) return null;
  if (status === "Selected") return { $in: ["Selected", "Hired"] };
  return status;
}

async function notifySafely(payload) {
  try {
    await Notification.create(payload);
  } catch (error) {
    console.error("[notification]", error.message);
  }
}

async function applyToJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) throw ApiError.notFound("Job not found.");

  if (job.flagged || effectiveJobStatus(job) !== "Open") {
    throw ApiError.badRequest("This job is no longer accepting applications.");
  }

  if (!hasResume(req.user.resume)) {
    throw ApiError.badRequest("Please upload a resume in your profile before applying.");
  }

  const existing = await Application.exists({ job: job._id, applicant: req.user._id });
  if (existing) {
    throw ApiError.conflict("You have already applied for this job.");
  }

  let application;

  try {
    application = await Application.create({
      job: job._id,
      applicant: req.user._id,
      employer: job.employer,
      status: "Applied",
      timeline: [{ status: "Applied", changedAt: new Date(), note: "Application submitted." }]
    });
  } catch (error) {
    if (error && error.code === 11000) {
      throw ApiError.conflict("You have already applied for this job.");
    }
    throw error;
  }

  const recruiter = await User.findById(job.employer)
    .select("name email companyName")
    .lean();

  await Promise.allSettled([
    notifySafely({
      recipient: job.employer,
      type: NOTIFICATION_TYPES.APPLICATION_SUBMITTED,
      title: "New application received",
      message: `${req.user.name} applied for ${job.title}.`,
      job: job._id,
      application: application._id
    }),
    sendApplicationConfirmationEmail({ applicant: req.user, job }),
    sendNewApplicationEmail({ recruiter, applicant: req.user, job })
  ]);

  res.status(201).json({
    success: true,
    message: "Application submitted successfully.",
    application: serializeApplication(application, { job, applicant: req.user })
  });
}

async function getMyApplications(req, res) {
  const { page, limit, skip } = getPagination(req.query, 10);
  const query = { applicant: req.user._id };

  const statusFilter = activeStatusQuery(req.query.status);
  if (statusFilter) {
    query.status = statusFilter;
  }

  const [docs, total] = await Promise.all([
    Application.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("job")
      .lean(),
    Application.countDocuments(query)
  ]);

  const applications = docs
    .filter((item) => item.job && typeof item.job.title === "string")
    .map((item) => serializeApplication(item, { job: item.job }));

  res.json({
    success: true,
    applications,
    pagination: buildPagination({ page, limit, total })
  });
}

async function getEmployerApplications(req, res) {
  const { page, limit, skip } = getPagination(req.query, 10);
  const query = { employer: req.user._id };

  const statusFilter = activeStatusQuery(req.query.status);
  if (statusFilter) {
    query.status = statusFilter;
  }
  if (req.query.job && mongoose.isValidObjectId(req.query.job)) {
    query.job = req.query.job;
  }

  const [docs, total] = await Promise.all([
    Application.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("job")
      .populate("applicant")
      .lean(),
    Application.countDocuments(query)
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

async function updateApplicationStatus(req, res) {
  const application = await Application.findById(req.params.id);
  if (!application) throw ApiError.notFound("Application not found.");

  if (String(application.employer) !== String(req.user._id)) {
    throw ApiError.forbidden("You can only update applications for your own job postings.");
  }

  const nextStatus = normalizeApplicationStatus(req.body.status);
  const note = typeof req.body.note === "string" ? req.body.note.trim() : "";

  if (application.status === nextStatus) {
    const populated = await Application.findById(application._id)
      .populate("job")
      .populate("applicant");
    return res.json({
      success: true,
      message: "Application status is unchanged.",
      application: serializeApplication(populated, {
        job: populated.job,
        applicant: populated.applicant
      })
    });
  }

  const updated = await Application.findOneAndUpdate(
    { _id: application._id, employer: req.user._id, status: application.status },
    {
      $set: { status: nextStatus },
      $push: { timeline: { status: nextStatus, changedAt: new Date(), note } }
    },
    { returnDocument: "after", runValidators: true }
  );

  if (!updated) {
    const current = await Application.findById(application._id)
      .populate("job")
      .populate("applicant");
    if (!current) throw ApiError.notFound("Application not found.");
    if (current.status === nextStatus) {
      return res.json({
        success: true,
        message: "Application status is unchanged.",
        application: serializeApplication(current, {
          job: current.job,
          applicant: current.applicant
        })
      });
    }
    throw ApiError.conflict("Application status changed concurrently. Please refresh and try again.");
  }

  const populated = await Application.findById(updated._id).populate("job").populate("applicant");
  const job = populated.job && typeof populated.job.title === "string" ? populated.job : null;
  const applicant = populated.applicant && populated.applicant.email ? populated.applicant : null;

  await Promise.allSettled([
    notifySafely({
      recipient: application.applicant,
      type: NOTIFICATION_TYPES.APPLICATION_STATUS,
      title: `Application status updated: ${nextStatus}`,
      message: `Your application for ${job ? job.title : "a role"}${
        job ? ` at ${job.companyName}` : ""
      } is now "${nextStatus}".`,
      job: job ? job._id : null,
      application: application._id
    }),
    sendApplicationStatusEmail({ applicant, job, status: nextStatus, note })
  ]);

  return res.json({
    success: true,
    message: "Application status updated successfully.",
    application: serializeApplication(populated, {
      job: populated.job,
      applicant: populated.applicant
    })
  });
}

module.exports = {
  applyToJob,
  getMyApplications,
  getEmployerApplications,
  updateApplicationStatus
};
