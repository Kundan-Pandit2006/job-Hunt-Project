function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatExpiry(minutes) {
  const value = Number(minutes) || 0;
  if (value >= 60) {
    const hours = Math.round(value / 60);
    return `${hours} hour${hours === 1 ? "" : "s"}`;
  }
  return `${value} minute${value === 1 ? "" : "s"}`;
}

function renderEmailHtml({ heading, greetingName, paragraphs = [], details = [], action, actionLabel, footer }) {
  const safeName = escapeHtml(greetingName || "there");
  const body = paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("\n      ");
  const detailRows = details.length
    ? `<ul style="padding-left: 18px; margin: 0 0 16px;">${details
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("")}</ul>`
    : "";
  const actionMarkup = action
    ? `<p><a href="${escapeHtml(action)}" style="display: inline-block; padding: 10px 18px; background: #fbbf24; color: #111827; text-decoration: none; border-radius: 6px; font-weight: bold;">${escapeHtml(actionLabel || "View details")}</a></p>`
    : "";
  const footerMarkup = footer ? `<p style="color: #6b7280; font-size: 13px;">${escapeHtml(footer)}</p>` : "";

  return `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827;">
      <h2 style="margin: 0 0 12px;">${escapeHtml(heading)}</h2>
      <p>Hi ${safeName},</p>
      ${body}
      ${detailRows}
      ${actionMarkup}
      ${footerMarkup}
    </div>
  `.trim();
}

function buildVerificationEmail({ name, verifyUrl, expiresInMinutes }) {
  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(verifyUrl);
  const expiry = formatExpiry(expiresInMinutes);
  const subject = "Verify your JobHunt email address";

  const text = [
    `Hi ${name || "there"},`,
    "",
    "Welcome to JobHunt! Please verify your email address to activate your account:",
    verifyUrl,
    "",
    `This link expires in ${expiry} and can be used only once.`,
    "If you did not create this account, you can safely ignore this email."
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827;">
      <h2 style="margin: 0 0 12px;">Verify your email address</h2>
      <p>Hi ${safeName},</p>
      <p>Welcome to JobHunt! Please verify your email address to activate your account.</p>
      <p><a href="${safeUrl}" style="display: inline-block; padding: 10px 18px; background: #fbbf24; color: #111827; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify email</a></p>
      <p>Or open this link in your browser:<br><a href="${safeUrl}">${safeUrl}</a></p>
      <p>This link expires in ${escapeHtml(expiry)} and can be used only once.</p>
      <p>If you did not create this account, you can safely ignore this email.</p>
    </div>
  `.trim();

  return { subject, text, html };
}

function buildPasswordResetEmail({ name, resetUrl, expiresInMinutes }) {
  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(resetUrl);
  const expiry = formatExpiry(expiresInMinutes);
  const subject = "Reset your JobHunt password";

  const text = [
    `Hi ${name || "there"},`,
    "",
    "We received a request to reset your JobHunt password.",
    "Use the link below to choose a new password:",
    resetUrl,
    "",
    `This link expires in ${expiry} and can be used only once.`,
    "If you did not request a password reset, you can safely ignore this email."
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827;">
      <h2 style="margin: 0 0 12px;">Reset your password</h2>
      <p>Hi ${safeName},</p>
      <p>We received a request to reset your JobHunt password. Use the button below to choose a new password.</p>
      <p><a href="${safeUrl}" style="display: inline-block; padding: 10px 18px; background: #fbbf24; color: #111827; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset password</a></p>
      <p>Or open this link in your browser:<br><a href="${safeUrl}">${safeUrl}</a></p>
      <p>This link expires in ${escapeHtml(expiry)} and can be used only once.</p>
      <p>If you did not request a password reset, you can safely ignore this email.</p>
    </div>
  `.trim();

  return { subject, text, html };
}

function buildApplicationConfirmationEmail({
  applicantName,
  jobTitle,
  companyName,
  applicationsUrl
}) {
  const safeApplicant = applicantName || "there";
  const safeTitle = jobTitle || "the role";
  const safeCompany = companyName || "the company";
  const subject = `Application submitted: ${safeTitle} at ${safeCompany}`;
  const text = [
    `Hi ${safeApplicant},`,
    "",
    `Your application for ${safeTitle} at ${safeCompany} was submitted successfully.`,
    "You can track the status and history of your application in your JobHunt dashboard:",
    applicationsUrl,
    "",
    "We will let you know when the recruiter updates your application status."
  ].join("\n");
  const html = renderEmailHtml({
    heading: "Application submitted",
    greetingName: safeApplicant,
    paragraphs: [
      `Your application for ${safeTitle} at ${safeCompany} was submitted successfully.`,
      "You can track the status and history of your application in your JobHunt dashboard."
    ],
    details: [`Role: ${safeTitle}`, `Company: ${safeCompany}`],
    action: applicationsUrl,
    actionLabel: "Track application",
    footer: "We will let you know when the recruiter updates your application status."
  });
  return { subject, text, html };
}

function buildNewApplicationEmail({
  recruiterName,
  applicantName,
  jobTitle,
  companyName,
  employerApplicationsUrl
}) {
  const safeRecruiter = recruiterName || "there";
  const safeApplicant = applicantName || "A candidate";
  const safeTitle = jobTitle || "your role";
  const safeCompany = companyName || "your company";
  const subject = `New application for ${safeTitle}`;
  const text = [
    `Hi ${safeRecruiter},`,
    "",
    `${safeApplicant} has applied for ${safeTitle} at ${safeCompany}.`,
    "Review the applicant profile, resume, and pipeline in your JobHunt dashboard:",
    employerApplicationsUrl,
    "",
    "You can update the application status from the employer dashboard."
  ].join("\n");
  const html = renderEmailHtml({
    heading: "New application received",
    greetingName: safeRecruiter,
    paragraphs: [
      `${safeApplicant} has applied for ${safeTitle} at ${safeCompany}.`,
      "Review the applicant profile, resume, and pipeline in your JobHunt dashboard."
    ],
    details: [`Candidate: ${safeApplicant}`, `Role: ${safeTitle}`],
    action: employerApplicationsUrl,
    actionLabel: "Review application",
    footer: "You can update the application status from the employer dashboard."
  });
  return { subject, text, html };
}

function buildApplicationStatusEmail({
  applicantName,
  jobTitle,
  companyName,
  status,
  note,
  applicationsUrl
}) {
  const safeApplicant = applicantName || "there";
  const safeTitle = jobTitle || "the role";
  const safeCompany = companyName || "the company";
  const safeStatus = status || "Updated";
  const trimmedNote = typeof note === "string" ? note.trim() : "";
  const subject = `Application update: ${safeTitle} is now ${safeStatus}`;
  const textLines = [
    `Hi ${safeApplicant},`,
    "",
    `Your application for ${safeTitle} at ${safeCompany} is now "${safeStatus}".`
  ];
  if (trimmedNote) textLines.push("", `Note from the recruiter: ${trimmedNote}`);
  textLines.push(
    "",
    "View your application history in your JobHunt dashboard:",
    applicationsUrl,
    "",
    "You are receiving this email because you applied through JobHunt."
  );
  const html = renderEmailHtml({
    heading: "Application status updated",
    greetingName: safeApplicant,
    paragraphs: [
      `Your application for ${safeTitle} at ${safeCompany} is now "${safeStatus}".`,
      ...(trimmedNote ? [`Note from the recruiter: ${trimmedNote}`] : [])
    ],
    details: [`Role: ${safeTitle}`, `Company: ${safeCompany}`, `Status: ${safeStatus}`],
    action: applicationsUrl,
    actionLabel: "View application",
    footer: "You are receiving this email because you applied through JobHunt."
  });
  return { subject, text: textLines.join("\n"), html };
}

module.exports = {
  escapeHtml,
  renderEmailHtml,
  buildVerificationEmail,
  buildPasswordResetEmail,
  buildApplicationConfirmationEmail,
  buildNewApplicationEmail,
  buildApplicationStatusEmail
};
