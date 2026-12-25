const ROLES = Object.freeze({
  APPLICANT: "applicant",
  EMPLOYER: "employer",
  ADMIN: "admin"
});

const ROLE_VALUES = Object.freeze(Object.values(ROLES));

// Keep this list in sync with JOB_CATEGORIES in public/app-data.js.
const JOB_CATEGORIES = Object.freeze([
  "Software Development",
  "Frontend Development",
  "Backend Development",
  "Data Science",
  "Cloud & DevOps",
  "UI/UX Design",
  "Mobile Development",
  "QA & Testing",
  "Digital Marketing",
  "Sales & Business",
  "Other"
]);

const JOB_STATUSES = Object.freeze(["Open", "Closed"]);

const JOB_EXPERIENCE_LEVELS = Object.freeze([
  "Internship",
  "Entry Level",
  "Mid Level",
  "Senior Level",
  "Lead"
]);

const APPLICATION_STATUSES = Object.freeze([
  "Applied",
  "Under Review",
  "Shortlisted",
  "Interview Scheduled",
  "Rejected",
  "Selected",
  "Hired"
]);

const LEGACY_APPLICATION_STATUSES = Object.freeze(["Hired"]);

const APPLICATION_STATUS_ALIASES = Object.freeze({
  Interview: "Interview Scheduled"
});

const APPLICATION_STATUS_INPUTS = Object.freeze([
  ...APPLICATION_STATUSES,
  ...Object.keys(APPLICATION_STATUS_ALIASES)
]);

function normalizeApplicationStatus(value) {
  return APPLICATION_STATUS_ALIASES[value] || value;
}

const NOTIFICATION_TYPES = Object.freeze({
  APPLICATION_SUBMITTED: "application_submitted",
  APPLICATION_STATUS: "application_status",
  JOB_REMOVED: "job_removed"
});

const REPORT_STATUSES = Object.freeze(["Open", "Resolved", "Dismissed"]);

const RESUME_EXTENSIONS = Object.freeze([".pdf", ".doc", ".docx"]);

const RESUME_MIME_TYPES = Object.freeze([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream"
]);

module.exports = {
  ROLES,
  ROLE_VALUES,
  JOB_CATEGORIES,
  JOB_STATUSES,
  JOB_EXPERIENCE_LEVELS,
  APPLICATION_STATUSES,
  LEGACY_APPLICATION_STATUSES,
  APPLICATION_STATUS_ALIASES,
  APPLICATION_STATUS_INPUTS,
  normalizeApplicationStatus,
  NOTIFICATION_TYPES,
  REPORT_STATUSES,
  RESUME_EXTENSIONS,
  RESUME_MIME_TYPES
};
