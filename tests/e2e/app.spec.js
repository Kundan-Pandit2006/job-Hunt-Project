const { test, expect } = require("@playwright/test");

const PDF_BUFFER = Buffer.from("%PDF-1.4\n% JobHunt E2E resume\n%%EOF\n");

function uniqueEmail(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}@example.com`;
}

/**
 * Tracks uncaught browser errors and CSP/console errors for a page.
 * Resource-level HTTP errors are covered by explicit assertions instead.
 */
function watchPageErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (/Failed to load resource/i.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

function expectNoPageErrors(errors) {
  expect(errors, `Unexpected browser errors:\n${errors.join("\n")}`).toEqual([]);
}

async function latestEmailFor(request, to, subjectPart = "") {
  const response = await request.get("/api/__test__/emails");
  expect(response.status(), await response.text()).toBe(200);
  const { emails } = await response.json();
  const matches = emails.filter(
    (email) =>
      String(email.to).toLowerCase() === String(to).toLowerCase() &&
      (!subjectPart || String(email.subject).includes(subjectPart))
  );
  return matches[matches.length - 1];
}

function extractEmailLink(email, path) {
  expect(email, `expected an email containing ${path}`).toBeTruthy();
  const escapedPath = path.replace(".", "\\.");
  const match = String(email.text).match(
    new RegExp(`(https?://[^\\s]+${escapedPath}\\?token=[a-f0-9]+)`)
  );
  expect(match, `expected ${path} link in:\n${email.text}`).toBeTruthy();
  return { url: match[1], token: match[1].split("token=")[1] };
}

async function verifyEmailViaApi(request, email) {
  const mail = await latestEmailFor(request, email, "Verify");
  const { token } = extractEmailLink(mail, "verify-email.html");
  const verify = await request.post("/api/auth/verify-email", { data: { token } });
  expect(verify.status(), await verify.text()).toBe(200);
}

async function registerViaApi(request, { name, email, password = "secret123", role }) {
  const response = await request.post("/api/auth/register", {
    data: { name, email, password, role }
  });
  expect(response.status(), await response.text()).toBe(201);
  const registered = await response.json();
  expect(registered.requiresVerification).toBe(true);
  expect(registered.token).toBeUndefined();

  await verifyEmailViaApi(request, email);
  const login = await request.post("/api/auth/login", {
    data: { email, password }
  });
  expect(login.status(), await login.text()).toBe(200);
  return login.json();
}

async function uploadResumeViaApi(request, token) {
  const response = await request.post("/api/users/me/resume", {
    headers: { Authorization: `Bearer ${token}` },
    multipart: {
      resume: { name: "resume.pdf", mimeType: "application/pdf", buffer: PDF_BUFFER }
    }
  });
  expect(response.status(), await response.text()).toBe(201);
  return response.json();
}

async function createJobViaApi(request, token, overrides = {}) {
  const response = await request.post("/api/jobs", {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      title: "E2E Platform Engineer",
      companyName: "E2E Labs",
      location: "Remote",
      type: "Full Time",
      category: "Software Development",
      salary: "9-12 LPA",
      description: "Build and maintain reliable platform services for the E2E test suite.",
      requirements: "Node.js, MongoDB, REST APIs",
      skills: "Node.js, MongoDB",
      ...overrides
    }
  });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()).job;
}

test.describe("JobHunt end-to-end flows", () => {
  test("guest can browse jobs, filter them, subscribe and is sent to login before applying", async ({ page }) => {
    const errors = watchPageErrors(page);

    await page.goto("/");
    await expect(page).toHaveTitle(/JobHunt/i);

    await page.fill("#newsletterEmail", uniqueEmail("newsletter"));
    await page.click("#newsletterBtn");
    await expect(page.locator("#newsletterStatus")).toContainText("Subscribed successfully");

    await page.fill("#heroTitle", "Backend");
    await page.click("#heroSearchBtn");
    await expect(page).toHaveURL(/\/jobs\.html\?title=Backend/);
    await expect(page.locator("#jobsList .job-card")).toHaveCount(1);
    await expect(page.locator("#jobsList .job-card h3")).toHaveText("Backend Developer");

    await page.fill("#jobsFilterTitle", "Data");
    await page.locator('#jobsFilters [data-filter-role="apply"]').click();
    await expect(page).toHaveURL(/title=Data/);
    await expect(page.locator("#jobsList .job-card h3")).toHaveText("Data Analyst Intern");

    await page.locator('#jobsFilters [data-filter-role="reset"]').click();
    await expect(page).not.toHaveURL(/title=/);
    await expect(page.locator("#jobsList .job-card").first()).toBeVisible();

    await page.selectOption("#jobsFilterExperienceLevel", "Mid Level");
    await page.locator('#jobsFilters [data-filter-role="apply"]').click();
    await expect(page).toHaveURL(/experienceLevel=Mid(\+|%20)Level/);
    await expect(page.locator("#jobsList .job-card")).toHaveCount(1);
    await expect(page.locator("#jobsList .job-card h3")).toHaveText("Backend Developer");

    // Filter state survives a page reload through the URL.
    await page.reload();
    await expect(page.locator("#jobsFilterExperienceLevel")).toHaveValue("Mid Level");
    await expect(page.locator("#jobsList .job-card h3")).toHaveText("Backend Developer");

    await page.locator('#jobsFilters [data-filter-role="reset"]').click();
    await page.fill("#jobsFilterMaxSalary", "7");
    await page.locator('#jobsFilters [data-filter-role="apply"]').click();
    await expect(page).toHaveURL(/maxSalary=7/);
    await expect(page.locator("#jobsList .job-card h3")).toHaveText("Data Analyst Intern");

    await page.locator('#jobsFilters [data-filter-role="reset"]').click();
    await expect(page).not.toHaveURL(/maxSalary=/);
    await expect(page.locator("#jobsList .job-card").first()).toBeVisible();

    await page
      .locator("#jobsList .job-card")
      .first()
      .getByRole("button", { name: "Login to apply" })
      .click();
    await expect(page).toHaveURL(/\/login\.html\?next=jobs\.html/);

    expectNoPageErrors(errors);
  });

  test("guest exploring jobs from the home page is prompted to login or register", async ({ page }) => {
    const errors = watchPageErrors(page);

    await page.goto("/");
    await expect(page.locator("#guestGate")).toBeHidden();

    await page.getByRole("link", { name: "Browse all jobs" }).click();
    await expect(page.locator("#guestGate")).toBeVisible();
    await expect(page.locator("#guestGateTitle")).toContainText("Login or register to explore jobs");
    await expect(page.locator("#guestGateLogin")).toHaveAttribute("href", /login\.html\?next=jobs\.html/);
    await expect(page.locator("#guestGateRegister")).toHaveAttribute("href", "register.html");
    await expect(page).not.toHaveURL(/\/jobs\.html/);
    await page.locator("#guestGateClose").click();
    await expect(page.locator("#guestGate")).toBeHidden();

    await page.locator('.category-card[data-category="Software Development"]').click();
    await expect(page.locator("#guestGate")).toBeVisible();
    await expect(page.locator("#guestGateContinue")).toHaveAttribute(
      "href",
      "jobs.html?category=Software%20Development"
    );
    await page.locator("#guestGateContinue").click();
    await expect(page).toHaveURL(/\/jobs\.html\?category=Software(%20|\+)?Development/);

    await page.goto("/");
    await page.click("#heroSearchBtn");
    await expect(page.locator("#guestGate")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#guestGate")).toBeHidden();

    expectNoPageErrors(errors);
  });

  test("protected dashboards redirect guests and enforce roles", async ({ page }) => {
    const errors = watchPageErrors(page);

    await page.goto("/Applicant-dashboard.html");
    await expect(page).toHaveURL(/\/login\.html\?next=Applicant-dashboard\.html/);

    await page.fill("#email", "employer@jobhunt.com");
    await page.fill("#password", "e2e-employer-pass");
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page).toHaveURL(/\/employer-dashboard\.html/);
    await expect(page.locator("#overviewHeading")).toContainText("NextGen Labs");

    // An employer opening the applicant dashboard is bounced back.
    await page.goto("/Applicant-dashboard.html");
    await expect(page).toHaveURL(/\/employer-dashboard\.html/);

    await page.locator("#profileBtn").click();
    await page.locator("#logoutBtn").click();
    await expect(page).toHaveURL(/\/login\.html/);

    // The old token/session must not grant access again.
    await page.goto("/employer-dashboard.html");
    await expect(page).toHaveURL(/\/login\.html\?next=employer-dashboard\.html/);

    expectNoPageErrors(errors);
  });

  test("applicant can register, verify email, upload a resume, save and apply to a job", async ({
    page,
    request
  }) => {
    const errors = watchPageErrors(page);
    const email = uniqueEmail("applicant");
    const name = "Aarav Applicant";

    await page.goto("/register.html");
    await page.fill("#name", name);
    await page.fill("#email", email);
    await page.fill("#password", "secret123");
    await page.fill("#confirmPassword", "secret123");
    await page.getByRole("button", { name: "Create Account" }).click();

    await expect(page).toHaveURL(/\/verify-email\.html\?email=/);
    await expect(page.locator("#verifyIntro")).toContainText(email);
    await verifyEmailViaApi(request, email);

    await page.goto("/login.html?verified=1");
    await page.fill("#email", email);
    await page.fill("#password", "secret123");
    await page.getByRole("button", { name: "Login" }).click();
    await expect(page).toHaveURL(/\/Applicant-dashboard\.html/);
    await expect(page.locator("#overviewHeading")).toContainText(name);

    await page.goto("/Applicant-dashboard.html#profile");
    await expect(page.locator("#resumeStatus")).toContainText("No resume uploaded yet.");
    await page.setInputFiles("#resumeFile", {
      name: "aarav-resume.pdf",
      mimeType: "application/pdf",
      buffer: PDF_BUFFER
    });
    await page.click("#uploadResumeBtn");
    await expect(page.locator("#resumeStatus")).toContainText("aarav-resume.pdf");
    await expect(page.locator("#viewResumeBtn")).toBeVisible();
    await expect(page.locator("#deleteResumeBtn")).toBeVisible();

    await page.goto("/Applicant-dashboard.html#open-jobs");
    const firstCard = page.locator("#openJobsList .job-card").first();
    await expect(firstCard).toBeVisible();
    const jobId = await firstCard.getAttribute("data-job-id");
    const jobTitle = (await firstCard.locator("h3").innerText()).trim();
    const jobCard = page.locator(`#openJobsList .job-card[data-job-id="${jobId}"]`);

    await jobCard.locator(".save-job-btn").click();
    await expect(jobCard.locator(".save-job-btn")).toHaveAttribute("aria-pressed", "true");

    await page.locator('.sidebar a[href="#saved-jobs"]').click();
    await expect(page.locator("#saved-jobs")).toHaveClass(/active/);
    const savedCard = page.locator(`#savedJobsList .job-card[data-job-id="${jobId}"]`);
    await expect(savedCard).toBeVisible();

    await savedCard.locator(".apply-btn").click();
    await expect(savedCard.locator(".apply-btn")).toHaveText("Applied");
    await expect(savedCard.locator(".apply-btn")).toBeDisabled();

    await page.locator('.sidebar a[href="#applications"]').click();
    await expect(page.locator("#applications")).toHaveClass(/active/);
    const applicationRow = page.locator("#applicationsTable tr", { hasText: jobTitle });
    await expect(applicationRow).toBeVisible();
    await expect(applicationRow.locator(".status")).toHaveText("Applied");

    await page.locator("#profileBtn").click();
    await page.locator("#logoutBtn").click();
    await expect(page).toHaveURL(/\/login\.html/);

    expectNoPageErrors(errors);
  });

  test("employer can post, edit, close and reopen a job, then manage an applicant", async ({
    page,
    request
  }) => {
    const errors = watchPageErrors(page);
    const employerEmail = uniqueEmail("employer");
    const jobTitle = `E2E React Developer ${Date.now()}`;

    await page.goto("/register.html");
    await page.fill("#name", "Meera Employer");
    await page.fill("#email", employerEmail);
    await page.fill("#password", "secret123");
    await page.fill("#confirmPassword", "secret123");
    await page.locator("label.role", { hasText: "Employer" }).click();
    await expect(page.locator('input[name="role"][value="employer"]')).toBeChecked();
    await page.getByRole("button", { name: "Create Account" }).click();

    await expect(page).toHaveURL(/\/verify-email\.html\?email=/);
    await expect(page.locator("#verifyIntro")).toContainText(employerEmail);
    await verifyEmailViaApi(request, employerEmail);

    await page.goto("/login.html?verified=1");
    await page.fill("#email", employerEmail);
    await page.fill("#password", "secret123");
    await page.getByRole("button", { name: "Login" }).click();
    await expect(page).toHaveURL(/\/employer-dashboard\.html/);
    await expect(page.locator("#overviewHeading")).toContainText("Meera Employer");

    await page.locator('.sidebar a[href="#post-job"]').click();
    await expect(page.locator("#post-job")).toHaveClass(/active/);
    await expect(page.locator("#companyName")).toHaveValue("Meera Employer");
    await page.fill("#jobTitle", jobTitle);
    await page.fill("#jobLocation", "Pune");
    await page.fill("#jobType", "Full Time");
    await page.selectOption("#jobCategory", "Frontend Development");
    await page.fill("#jobSalary", "7-10 LPA");
    await page.fill(
      "#jobDescription",
      "Build accessible React interfaces and collaborate with design and backend teams."
    );
    await page.fill("#jobRequirements", "React, JavaScript, CSS");
    await page.fill("#jobSkills", "React, JavaScript, CSS");
    await page.click("#jobSubmitBtn");

    await expect(page.locator("#posted-jobs")).toHaveClass(/active/);
    const postedCard = page.locator("#postedJobsList .job-card", { hasText: jobTitle });
    await expect(postedCard).toBeVisible();
    const jobId = await postedCard.getAttribute("data-job-id");

    const jobCard = page.locator(`#postedJobsList .job-card[data-job-id="${jobId}"]`);
    await jobCard.getByRole("button", { name: "Mark as Closed" }).click();
    await expect(jobCard.locator(".status")).toHaveText("Closed");

    await jobCard.getByRole("button", { name: "Mark as Open" }).click();
    await expect(jobCard.locator(".status")).toHaveText("Open");

    await jobCard.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.locator("#post-job")).toHaveClass(/active/);
    await expect(page.locator("#jobFormHeading")).toContainText("Edit job post");
    const updatedTitle = `${jobTitle} Updated`;
    await page.fill("#jobTitle", updatedTitle);
    await page.getByRole("button", { name: "Update Job" }).click();

    await expect(page.locator("#posted-jobs")).toHaveClass(/active/);
    await expect(page.locator("#postedJobsList")).toContainText(updatedTitle);

    // Create an applicant and submit an application through the real API.
    const applicant = await registerViaApi(request, {
      name: "Jamie Candidate",
      email: uniqueEmail("candidate"),
      role: "applicant"
    });
    await uploadResumeViaApi(request, applicant.token);
    const applyResponse = await request.post(`/api/jobs/${jobId}/apply`, {
      headers: { Authorization: `Bearer ${applicant.token}` }
    });
    expect(applyResponse.status(), await applyResponse.text()).toBe(201);

    // The employer should receive a notification and see the applicant after
    // refreshing the dashboard (notifications load on page initialisation).
    await page.reload();
    await expect(page.locator("#overview")).toHaveClass(/active/);
    await expect(page.locator("#unreadBadge")).toBeVisible();
    await page.locator('.sidebar a[href="#applications"]').click();
    await expect(page.locator("#applications")).toHaveClass(/active/);

    const row = page.locator("#applicationsTable tr", { hasText: "Jamie Candidate" });
    await expect(row).toBeVisible();
    await expect(row.locator(".status")).toHaveText("Applied");

    await row.getByRole("button", { name: "View profile" }).click();
    await expect(page.locator("#applicantModal")).toBeVisible();
    await expect(page.locator("#applicantModalTitle")).toHaveText("Jamie Candidate");
    await expect(page.locator("#applicantModalBody")).toContainText("resume.pdf");
    await expect(page.locator("#applicantModalBody")).not.toContainText("Cover letter");
    await expect(page.locator('#applicantModalBody [data-action="open-applicant-resume"]')).toBeVisible();
    await page.locator("#applicantModalBody").getByRole("button", { name: "View Resume" }).click();
    await expect(page.locator('#applicantModalBody [data-action="open-applicant-resume"]')).toBeEnabled();
    await page.locator("#applicantModalClose").click();
    await expect(page.locator("#applicantModal")).toBeHidden();

    const rowAfterModal = page.locator("#applicationsTable tr", { hasText: "Jamie Candidate" });
    await rowAfterModal.locator("select.status-select").selectOption("Interview Scheduled");
    await expect(
      page.locator("#applicationsTable tr", { hasText: "Jamie Candidate" }).locator(".status")
    ).toHaveText("Interview Scheduled");

    await page.locator('.sidebar a[href="#notifications"]').click();
    await expect(page.locator("#notifications")).toHaveClass(/active/);
    await expect(page.locator("#notificationsList")).toContainText("Jamie Candidate");
    await page.locator("#markAllReadBtn").click();
    await expect(page.locator("#unreadBadge")).toBeHidden();

    expectNoPageErrors(errors);
  });

  test("applicant sees status updates and notifications from the employer", async ({ page, request }) => {
    const errors = watchPageErrors(page);
    const employer = await registerViaApi(request, {
      name: "E2E Hiring Team",
      email: uniqueEmail("employer"),
      role: "employer"
    });
    const applicantEmail = uniqueEmail("applicant");
    const applicant = await registerViaApi(request, {
      name: "Nisha Notified",
      email: applicantEmail,
      role: "applicant"
    });
    await uploadResumeViaApi(request, applicant.token);

    const job = await createJobViaApi(request, employer.token, {
      title: `E2E Notifications Role ${Date.now()}`
    });
    const applyResponse = await request.post(`/api/jobs/${job.id}/apply`, {
      headers: { Authorization: `Bearer ${applicant.token}` },
      data: {}
    });
    expect(applyResponse.status(), await applyResponse.text()).toBe(201);
    const application = (await applyResponse.json()).application;

    const statusResponse = await request.patch(`/api/applications/${application.id}/status`, {
      headers: { Authorization: `Bearer ${employer.token}` },
      data: { status: "Interview Scheduled", note: "Please pick a slot." }
    });
    expect(statusResponse.status(), await statusResponse.text()).toBe(200);

    await page.goto("/login.html");
    await page.fill("#email", applicantEmail);
    await page.fill("#password", "secret123");
    await page.getByRole("button", { name: "Login" }).click();
    await expect(page).toHaveURL(/\/Applicant-dashboard\.html/);

    await expect(page.locator("#unreadBadge")).toBeVisible();
    await expect(page.locator("#unreadBadge")).toHaveText("1");

    await page.locator('.sidebar a[href="#notifications"]').click();
    await expect(page.locator("#notifications")).toHaveClass(/active/);
    await expect(page.locator("#notificationsList")).toContainText("Interview Scheduled");
    await page.locator("#notificationsList .mark-read-btn").first().click();
    await expect(page.locator("#unreadBadge")).toBeHidden();

    await page.locator('.sidebar a[href="#applications"]').click();
    const row = page.locator("#applicationsTable tr", { hasText: job.title });
    await expect(row).toBeVisible();
    await expect(row.locator(".status")).toHaveText("Interview Scheduled");
    await row.locator(".application-history summary").click();
    await expect(row.locator(".history-list")).toContainText("Applied");
    await expect(row.locator(".history-list")).toContainText("Interview Scheduled");
    await expect(row.locator(".history-list")).toContainText("Please pick a slot.");

    await page.selectOption("#applicationStatusFilter", "Interview Scheduled");
    await expect(page.locator("#applicationsTable tr", { hasText: job.title })).toBeVisible();
    await page.selectOption("#applicationStatusFilter", "Rejected");
    await expect(page.locator("#applicationsTable")).toContainText("No applications match this status.");

    expectNoPageErrors(errors);
  });

  test("user can request a password reset, choose a new password and log in", async ({
    page,
    request
  }) => {
    const errors = watchPageErrors(page);
    const email = uniqueEmail("reset-ui");
    await registerViaApi(request, {
      name: "Reset UI User",
      email,
      password: "secret123",
      role: "applicant"
    });

    await page.goto("/login.html");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password\.html$/);
    await page.fill("#email", email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.locator("#formMessage")).toContainText(/If an account/i);

    const mail = await latestEmailFor(request, email, "Reset");
    const { url } = extractEmailLink(mail, "reset-password.html");
    await page.goto(url);
    await page.fill("#password", "newpass123");
    await page.fill("#confirmPassword", "newpass123");
    await page.getByRole("button", { name: "Reset password" }).click();
    await expect(page.locator("#formMessage")).toContainText(/Password reset successfully/i);
    await expect(page).toHaveURL(/\/login\.html\?reset=1/, { timeout: 6000 });

    await page.fill("#email", email);
    await page.fill("#password", "newpass123");
    await page.getByRole("button", { name: "Login" }).click();
    await expect(page).toHaveURL(/\/Applicant-dashboard\.html/);

    expectNoPageErrors(errors);
  });

  test("admin can monitor the platform, moderate a reported job and review the audit log", async ({ page, request }) => {
    const errors = watchPageErrors(page);

    const employer = await registerViaApi(request, {
      name: "E2E Admin Target Co",
      email: uniqueEmail("admin-target-employer"),
      role: "employer"
    });
    const applicant = await registerViaApi(request, {
      name: "E2E Report User",
      email: uniqueEmail("admin-target-applicant"),
      role: "applicant"
    });
    await uploadResumeViaApi(request, applicant.token);
    const job = await createJobViaApi(request, employer.token, {
      title: `E2E Reported Role ${Date.now()}`
    });
    const applyResponse = await request.post(`/api/jobs/${job.id}/apply`, {
      headers: { Authorization: `Bearer ${applicant.token}` },
      data: {}
    });
    expect(applyResponse.status(), await applyResponse.text()).toBe(201);
    const reportResponse = await request.post(`/api/jobs/${job.id}/report`, {
      headers: { Authorization: `Bearer ${applicant.token}` },
      data: { reason: "E2E test report: this posting looks suspicious." }
    });
    expect(reportResponse.status(), await reportResponse.text()).toBe(201);

    await page.goto("/login.html");
    await page.fill("#email", "admin@jobhunt.com");
    await page.fill("#password", "e2e-admin-pass");
    await page.getByRole("button", { name: "Login" }).click();
    await expect(page).toHaveURL(/\/admin-dashboard\.html/);
    await expect(page.locator("#adminOverviewStats")).toContainText("Total users");
    await expect(page.locator("#adminSignupsChart")).toContainText("Mon");

    // Admin opening an applicant dashboard is bounced to the admin dashboard.
    await page.goto("/Applicant-dashboard.html");
    await expect(page).toHaveURL(/\/admin-dashboard\.html/);

    await page.locator('.sidebar a[href="#users"]').click();
    await expect(page.locator("#users")).toHaveClass(/active/);
    await page.fill("#adminUserSearch", "E2E Report User");
    await page.click("#adminUsersApplyBtn");
    await expect(page.locator("#adminUsersTable")).toContainText("E2E Report User");
    await expect(page.locator("#adminUsersTable")).toContainText("1 application");

    await page.locator('.sidebar a[href="#jobs"]').click();
    await expect(page.locator("#jobs")).toHaveClass(/active/);
    await page.fill("#adminJobSearch", job.title);
    await page.click("#adminJobsApplyBtn");
    const jobRow = page.locator("#adminJobsTable tr", { hasText: job.title });
    await expect(jobRow).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await jobRow.getByRole("button", { name: "Flag", exact: true }).click();
    await expect(page.locator("#adminJobsTable tr", { hasText: job.title })).toContainText("Flagged");
    const hiddenJob = await request.get(`/api/jobs/${job.id}`);
    expect(hiddenJob.status()).toBe(404);

    await page.locator('.sidebar a[href="#reports"]').click();
    await expect(page.locator("#reports")).toHaveClass(/active/);
    await page.selectOption("#adminReportStatus", "Open");
    await page.click("#adminReportsApplyBtn");
    const reportCard = page.locator(".report-card", { hasText: job.title });
    await expect(reportCard).toBeVisible();
    await expect(reportCard).toContainText("E2E test report");
    page.once("dialog", (dialog) => dialog.accept("Reviewed and hidden."));
    await reportCard.getByRole("button", { name: "Mark resolved" }).click();
    await page.selectOption("#adminReportStatus", "Resolved");
    await page.click("#adminReportsApplyBtn");
    const resolvedCard = page.locator(".report-card", { hasText: job.title });
    await expect(resolvedCard).toContainText("Resolved");
    await expect(resolvedCard).toContainText("Reviewed and hidden.");

    await page.locator('.sidebar a[href="#audit"]').click();
    await expect(page.locator("#adminAuditTable")).toContainText("report.resolved");
    await expect(page.locator("#adminAuditTable")).toContainText("job.flagged");

    expectNoPageErrors(errors);
  });
});
