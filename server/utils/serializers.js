function idOf(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (value._id) return String(value._id);
  return String(value);
}

function hasResumeMetadata(resume) {
  return Boolean(resume && (resume.fileName || resume.publicId || resume.url));
}

function serializeResume(resume) {
  if (!hasResumeMetadata(resume)) return null;
  return {
    originalName: resume.originalName || "resume",
    mimeType: resume.mimeType || "application/octet-stream",
    size: resume.size || 0,
    uploadedAt: resume.uploadedAt || null
  };
}

function serializeUser(user) {
  if (!user) return null;
  return {
    id: idOf(user),
    name: user.name || "",
    email: user.email || "",
    role: user.role,
    title: user.title || "",
    location: user.location || "",
    phone: user.phone || "",
    website: user.website || "",
    bio: user.bio || "",
    companyName: user.companyName || "",
    experience: user.experience || "",
    skills: Array.isArray(user.skills) ? user.skills : [],
    resume: serializeResume(user.resume),
    emailVerified: user.emailVerified !== false,
    blocked: Boolean(user.blocked),
    createdAt: user.createdAt || null,
    updatedAt: user.updatedAt || null
  };
}

function effectiveJobStatus(job, now = new Date()) {
  if (job.status === "Closed") return "Closed";
  if (job.deadline && new Date(job.deadline).getTime() <= now.getTime()) return "Expired";
  return "Open";
}

function serializeJob(job, extras = {}) {
  if (!job) return null;
  const now = new Date();
  const serialized = {
    id: idOf(job),
    employerId: idOf(job.employer),
    title: job.title || "",
    companyName: job.companyName || "",
    location: job.location || "",
    type: job.type || "",
    category: job.category || "",
    experienceLevel: job.experienceLevel || "Not Specified",
    salary: job.salary || "",
    salaryMin: job.salaryMin ?? null,
    salaryMax: job.salaryMax ?? null,
    description: job.description || "",
    requirements: job.requirements || "",
    skills: Array.isArray(job.skills) ? job.skills : [],
    status: effectiveJobStatus(job, now),
    featured: Boolean(job.featured),
    flagged: Boolean(job.flagged),
    deadline: job.deadline || null,
    createdAt: job.createdAt || null,
    updatedAt: job.updatedAt || null
  };

  if (extras.applicantsCount !== undefined) {
    serialized.applicantsCount = extras.applicantsCount;
  }
  if (extras.isSaved !== undefined) {
    serialized.isSaved = Boolean(extras.isSaved);
  }
  if (extras.hasApplied !== undefined) {
    serialized.hasApplied = Boolean(extras.hasApplied);
  }
  if (extras.matchScore !== undefined) {
    serialized.matchScore = extras.matchScore;
    serialized.matchedSkills = extras.matchedSkills || [];
  }

  return serialized;
}

function serializeApplication(application, { job, applicant } = {}) {
  if (!application) return null;
  const jobDoc = job || application.job;
  const applicantDoc = applicant || application.applicant;

  const serialized = {
    id: idOf(application),
    jobId: idOf(jobDoc) || idOf(application.job),
    applicantId: idOf(applicantDoc) || idOf(application.applicant),
    employerId: idOf(application.employer),
    status: application.status,
    appliedAt: application.createdAt || application.appliedAt || null,
    updatedAt: application.updatedAt || null,
    timeline: Array.isArray(application.timeline)
      ? application.timeline.map((entry) => ({
          status: entry.status,
          changedAt: entry.changedAt || entry.createdAt || null,
          note: entry.note || ""
        }))
      : []
  };

  if (jobDoc && typeof jobDoc === "object" && typeof jobDoc.title === "string") {
    serialized.job = serializeJob(jobDoc);
  }
  if (applicantDoc && typeof applicantDoc === "object" && typeof applicantDoc.email === "string") {
    serialized.applicant = serializeUser(applicantDoc);
  }

  return serialized;
}

function serializeNotification(notification) {
  if (!notification) return null;
  return {
    id: idOf(notification),
    type: notification.type,
    title: notification.title,
    message: notification.message,
    read: Boolean(notification.read),
    jobId: idOf(notification.job),
    applicationId: idOf(notification.application),
    createdAt: notification.createdAt || null
  };
}

function serializeReport(report, { reporter, job, resolvedBy } = {}) {
  if (!report) return null;
  const reporterDoc = reporter || report.reporter;
  const jobDoc = job || report.job;
  const resolverDoc = resolvedBy || report.resolvedBy;

  const serialized = {
    id: idOf(report),
    reason: report.reason || "",
    status: report.status,
    resolutionNote: report.resolutionNote || "",
    resolvedAt: report.resolvedAt || null,
    createdAt: report.createdAt || null,
    updatedAt: report.updatedAt || null
  };

  if (reporterDoc && typeof reporterDoc === "object" && typeof reporterDoc.email === "string") {
    serialized.reporter = {
      id: idOf(reporterDoc),
      name: reporterDoc.name || "",
      email: reporterDoc.email || "",
      role: reporterDoc.role || ""
    };
  }
  if (jobDoc && typeof jobDoc === "object" && typeof jobDoc.title === "string") {
    serialized.job = serializeJob(jobDoc);
  }
  if (resolverDoc && typeof resolverDoc === "object" && typeof resolverDoc.email === "string") {
    serialized.resolvedBy = {
      id: idOf(resolverDoc),
      name: resolverDoc.name || "",
      email: resolverDoc.email || ""
    };
  }

  return serialized;
}

function serializeAuditLog(log, { actor } = {}) {
  if (!log) return null;
  const actorDoc = actor || log.actor;
  const serialized = {
    id: idOf(log),
    action: log.action || "",
    targetType: log.targetType || "",
    targetId: idOf(log.targetId),
    description: log.description || "",
    createdAt: log.createdAt || null
  };
  if (actorDoc && typeof actorDoc === "object" && typeof actorDoc.email === "string") {
    serialized.actor = {
      id: idOf(actorDoc),
      name: actorDoc.name || "",
      email: actorDoc.email || "",
      role: actorDoc.role || ""
    };
  }
  return serialized;
}

module.exports = {
  idOf,
  serializeUser,
  serializeJob,
  serializeApplication,
  serializeNotification,
  serializeReport,
  serializeAuditLog,
  effectiveJobStatus
};
