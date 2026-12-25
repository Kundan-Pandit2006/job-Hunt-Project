const { config } = require("../config/env");
const { sendEmail } = require("./emailService");
const {
  buildApplicationConfirmationEmail,
  buildNewApplicationEmail,
  buildApplicationStatusEmail
} = require("./emailTemplates");

function buildFrontendUrl(page) {
  return new URL(page, `${config.appBaseUrl}/`).toString();
}

async function sendSafely({ to, template, label }) {
  if (!to) return false;

  try {
    await sendEmail({
      to,
      subject: template.subject,
      text: template.text,
      html: template.html
    });
    return true;
  } catch (error) {
    console.error(`[email] Failed to send ${label}: ${error.message}`);
    return false;
  }
}

async function sendApplicationConfirmationEmail({ applicant, job }) {
  if (!applicant || !applicant.email || !job) return false;

  const template = buildApplicationConfirmationEmail({
    applicantName: applicant.name,
    jobTitle: job.title,
    companyName: job.companyName,
    applicationsUrl: buildFrontendUrl("Applicant-dashboard.html#applications")
  });

  return sendSafely({
    to: applicant.email,
    template,
    label: "application confirmation email"
  });
}

async function sendNewApplicationEmail({ recruiter, applicant, job }) {
  if (!recruiter || !recruiter.email || !applicant || !job) return false;

  const template = buildNewApplicationEmail({
    recruiterName: recruiter.name || recruiter.companyName,
    applicantName: applicant.name,
    jobTitle: job.title,
    companyName: job.companyName,
    employerApplicationsUrl: buildFrontendUrl("employer-dashboard.html#applications")
  });

  return sendSafely({
    to: recruiter.email,
    template,
    label: "new application email"
  });
}

async function sendApplicationStatusEmail({ applicant, job, status, note }) {
  if (!applicant || !applicant.email) return false;

  const template = buildApplicationStatusEmail({
    applicantName: applicant.name,
    jobTitle: job ? job.title : "the role",
    companyName: job ? job.companyName : "the company",
    status,
    note,
    applicationsUrl: buildFrontendUrl("Applicant-dashboard.html#applications")
  });

  return sendSafely({
    to: applicant.email,
    template,
    label: "application status email"
  });
}

module.exports = {
  sendApplicationConfirmationEmail,
  sendNewApplicationEmail,
  sendApplicationStatusEmail
};
