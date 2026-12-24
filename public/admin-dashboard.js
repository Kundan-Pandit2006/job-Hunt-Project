(() => {
  const USER_PAGE_LIMIT = 8;
  const JOB_PAGE_LIMIT = 8;
  const APPLICATION_PAGE_LIMIT = 10;
  const REPORT_PAGE_LIMIT = 8;
  const NEWSLETTER_PAGE_LIMIT = 10;
  const AUDIT_PAGE_LIMIT = 12;

  const esc = JobPortalUI.escapeHtml;
  const toast = JobPortalUI.toast;

  /* ---------------- Element references ---------------- */

  const profileBtn = document.getElementById("profileBtn");
  const profileMenu = document.getElementById("profileMenu");
  const menuName = document.getElementById("menuName");
  const menuRole = document.getElementById("menuRole");
  const logoutBtn = document.getElementById("logoutBtn");
  const sidebarLinks = document.querySelectorAll(".sidebar a, .nav-links a[href^='#']");
  const sections = document.querySelectorAll(".section");

  const adminOverviewStats = document.getElementById("adminOverviewStats");
  const adminSignupsChart = document.getElementById("adminSignupsChart");
  const adminApplicationsChart = document.getElementById("adminApplicationsChart");
  const adminCategoryChart = document.getElementById("adminCategoryChart");
  const adminStatusChart = document.getElementById("adminStatusChart");
  const adminRecentUsers = document.getElementById("adminRecentUsers");
  const adminRecentJobs = document.getElementById("adminRecentJobs");
  const adminRecentApplications = document.getElementById("adminRecentApplications");

  const adminUserSearch = document.getElementById("adminUserSearch");
  const adminUserRole = document.getElementById("adminUserRole");
  const adminUserStatus = document.getElementById("adminUserStatus");
  const adminUserSort = document.getElementById("adminUserSort");
  const adminUsersApplyBtn = document.getElementById("adminUsersApplyBtn");
  const adminUsersResetBtn = document.getElementById("adminUsersResetBtn");
  const adminUsersSummary = document.getElementById("adminUsersSummary");
  const adminUsersTable = document.getElementById("adminUsersTable");
  const adminUsersPagination = document.getElementById("adminUsersPagination");

  const adminJobSearch = document.getElementById("adminJobSearch");
  const adminJobStatus = document.getElementById("adminJobStatus");
  const adminJobSort = document.getElementById("adminJobSort");
  const adminJobsApplyBtn = document.getElementById("adminJobsApplyBtn");
  const adminJobsResetBtn = document.getElementById("adminJobsResetBtn");
  const adminJobsSummary = document.getElementById("adminJobsSummary");
  const adminJobsTable = document.getElementById("adminJobsTable");
  const adminJobsPagination = document.getElementById("adminJobsPagination");

  const adminApplicationSearch = document.getElementById("adminApplicationSearch");
  const adminApplicationStatus = document.getElementById("adminApplicationStatus");
  const adminApplicationsApplyBtn = document.getElementById("adminApplicationsApplyBtn");
  const adminApplicationsResetBtn = document.getElementById("adminApplicationsResetBtn");
  const adminApplicationsSummary = document.getElementById("adminApplicationsSummary");
  const adminApplicationsTable = document.getElementById("adminApplicationsTable");
  const adminApplicationsPagination = document.getElementById("adminApplicationsPagination");

  const adminReportStatus = document.getElementById("adminReportStatus");
  const adminReportsApplyBtn = document.getElementById("adminReportsApplyBtn");
  const adminReportsResetBtn = document.getElementById("adminReportsResetBtn");
  const adminReportsSummary = document.getElementById("adminReportsSummary");
  const adminReportsList = document.getElementById("adminReportsList");
  const adminReportsPagination = document.getElementById("adminReportsPagination");

  const adminNewsletterSearch = document.getElementById("adminNewsletterSearch");
  const adminNewsletterApplyBtn = document.getElementById("adminNewsletterApplyBtn");
  const adminNewsletterResetBtn = document.getElementById("adminNewsletterResetBtn");
  const adminNewsletterSummary = document.getElementById("adminNewsletterSummary");
  const adminNewsletterTable = document.getElementById("adminNewsletterTable");
  const adminNewsletterPagination = document.getElementById("adminNewsletterPagination");

  const adminAuditSearch = document.getElementById("adminAuditSearch");
  const adminAuditAction = document.getElementById("adminAuditAction");
  const adminAuditApplyBtn = document.getElementById("adminAuditApplyBtn");
  const adminAuditResetBtn = document.getElementById("adminAuditResetBtn");
  const adminAuditSummary = document.getElementById("adminAuditSummary");
  const adminAuditTable = document.getElementById("adminAuditTable");
  const adminAuditPagination = document.getElementById("adminAuditPagination");

  /* ---------------- State ---------------- */

  let currentUser = null;
  const usersState = { page: 1, q: "", role: "", status: "", sort: "newest" };
  const jobsState = { page: 1, q: "", status: "all", sort: "newest" };
  const applicationsState = { page: 1, q: "", status: "" };
  const reportsState = { page: 1, status: "" };
  const newsletterState = { page: 1, q: "" };
  const auditState = { page: 1, action: "", q: "" };

  const loadedUsers = new Map();
  const loadedJobs = new Map();
  const loadedReports = new Map();

  /* ---------------- Section navigation ---------------- */

  const SECTION_LOADERS = {
    users: () => loadUsers(usersState.page),
    jobs: () => loadJobs(jobsState.page),
    applications: () => loadApplications(applicationsState.page),
    reports: () => loadReports(reportsState.page),
    newsletter: () => loadNewsletter(newsletterState.page),
    audit: () => loadAuditLogs(auditState.page)
  };

  function activateSection(sectionId) {
    const target = Array.from(sections).some((section) => section.id === sectionId)
      ? sectionId
      : "overview";

    sections.forEach((section) => {
      section.classList.toggle("active", section.id === target);
    });

    sidebarLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === `#${target}`);
    });
  }

  function loadSection(sectionId) {
    if (sectionId === "overview") {
      loadOverview();
    } else if (SECTION_LOADERS[sectionId]) {
      SECTION_LOADERS[sectionId]();
    }
  }

  function openSection(sectionId) {
    activateSection(sectionId);
    const target = Array.from(sections).some((section) => section.id === sectionId) ? sectionId : "overview";
    loadSection(target);
  }

  sidebarLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");
      if (!href || !href.startsWith("#")) return;
      event.preventDefault();
      openSection(href.slice(1));
      profileMenu.classList.remove("open");
    });
  });

  window.addEventListener("hashchange", () => {
    openSection(window.location.hash.slice(1));
  });

  profileBtn.addEventListener("click", () => {
    profileMenu.classList.toggle("open");
  });

  document.addEventListener("click", (event) => {
    if (!profileBtn.contains(event.target) && !profileMenu.contains(event.target)) {
      profileMenu.classList.remove("open");
    }
  });

  logoutBtn.addEventListener("click", async () => {
    logoutBtn.disabled = true;
    await JobPortalAPI.logout();
    window.location.href = "login.html";
  });

  /* ---------------- Formatting helpers ---------------- */

  function rangeText(pagination, count) {
    const from = (pagination.page - 1) * pagination.limit + 1;
    const to = from + count - 1;
    return `Showing ${from}\u2013${to} of ${pagination.total}`;
  }

  function barLevel(value, max) {
    if (!value || !max || value <= 0) return 0;
    return Math.max(1, Math.min(10, Math.ceil((value / max) * 10)));
  }

  function roleBadge(role) {
    const value = ["applicant", "employer", "admin"].includes(role) ? role : "applicant";
    const labels = { applicant: "Applicant", employer: "Employer", admin: "Admin" };
    return `<span class="badge badge-role-${value}">${labels[value]}</span>`;
  }

  function reportStatusBadge(status) {
    const classes = { Open: "under-review", Resolved: "resolved", Dismissed: "dismissed" };
    return `<span class="status ${classes[status] || "applied"}">${esc(status)}</span>`;
  }

  function renderChartRows(container, rows, emptyMessage) {
    if (!container) return;
    if (!rows.length) {
      container.innerHTML = `<p class="empty-state">${esc(emptyMessage || "No data yet.")}</p>`;
      return;
    }
    const max = Math.max(...rows.map((row) => Number(row.value) || 0), 1);
    container.innerHTML = rows
      .map((row) => {
        const value = Number(row.value) || 0;
        const level = barLevel(value, max);
        return `
          <div class="chart-row">
            <span class="chart-row-label" title="${esc(row.label)}">${esc(row.label)}</span>
            <div class="chart-row-track"><span class="chart-row-fill bar-level-${level}"></span></div>
            <span class="chart-row-value">${esc(value)}</span>
          </div>`;
      })
      .join("");
  }

  const ADMIN_STAT_ICONS = {
    users:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    jobs:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
    applications:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
    reports:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    subscribers:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><path d="M22 6l-10 7L2 6"/></svg>'
  };

  /* ---------------- Overview ---------------- */

  function renderOverview(data) {
    const stats = data.stats || {};
    const charts = data.charts || {};
    const activity = data.recentActivity || {};

    const cards = [
      {
        label: "Total users",
        value: stats.totalUsers,
        sub: `${stats.applicants ?? 0} seekers \u00b7 ${stats.employers ?? 0} employers`,
        icon: ADMIN_STAT_ICONS.users
      },
      {
        label: "Job postings",
        value: stats.totalJobs,
        sub: `${stats.openJobs ?? 0} open \u00b7 ${stats.flaggedJobs ?? 0} flagged`,
        icon: ADMIN_STAT_ICONS.jobs
      },
      {
        label: "Applications",
        value: stats.totalApplications,
        sub: `${stats.interviews ?? 0} interviews \u00b7 ${stats.hired ?? 0} hired`,
        icon: ADMIN_STAT_ICONS.applications
      },
      {
        label: "Open reports",
        value: stats.openReports,
        sub: `${stats.blockedUsers ?? 0} blocked account${stats.blockedUsers === 1 ? "" : "s"}`,
        icon: ADMIN_STAT_ICONS.reports
      },
      {
        label: "Subscribers",
        value: stats.newsletterSubscribers,
        sub: `${stats.newUsersWeek ?? 0} new user${stats.newUsersWeek === 1 ? "" : "s"} this week`,
        icon: ADMIN_STAT_ICONS.subscribers
      }
    ];

    adminOverviewStats.innerHTML = cards
      .map(
        (item) => `
          <div class="stat-card enhanced">
            <div class="stat-card-top">
              <h3>${esc(item.label)}</h3>
              <span class="stat-icon">${item.icon}</span>
            </div>
            <p>${esc(item.value ?? 0)}</p>
            <span class="stat-sub">${esc(item.sub)}</span>
          </div>`
      )
      .join("");

    renderChartRows(
      adminSignupsChart,
      (charts.signups || []).map((day) => ({ label: day.label, value: day.count })),
      "No signups in the last 7 days."
    );
    renderChartRows(
      adminApplicationsChart,
      (charts.applications || []).map((day) => ({ label: day.label, value: day.count })),
      "No applications in the last 7 days."
    );
    renderChartRows(
      adminCategoryChart,
      (charts.jobsByCategory || []).map((item) => ({ label: item.category, value: item.count })),
      "No jobs posted yet."
    );
    renderChartRows(
      adminStatusChart,
      (charts.applicationsByStatus || []).map((item) => ({ label: item.status, value: item.count })),
      "No applications yet."
    );

    const recentUsers = activity.users || [];
    adminRecentUsers.innerHTML = recentUsers.length
      ? recentUsers
          .map(
            (user) => `
              <div class="admin-activity-row">
                <div>
                  <strong>${esc(user.name || "User")}</strong>
                  <span>${esc(user.email || "")}</span>
                </div>
                <time>${esc(JobPortalUI.formatDate(user.createdAt))}</time>
              </div>`
          )
          .join("")
      : '<p class="empty-state">No users yet.</p>';

    const recentJobs = activity.jobs || [];
    adminRecentJobs.innerHTML = recentJobs.length
      ? recentJobs
          .map(
            (job) => `
              <div class="admin-activity-row">
                <div>
                  <strong>${esc(job.title || "Job")}</strong>
                  <span>${esc(job.companyName || "")} \u00b7 ${esc(job.status || "")}</span>
                </div>
                <time>${esc(JobPortalUI.formatDate(job.createdAt))}</time>
              </div>`
          )
          .join("")
      : '<p class="empty-state">No jobs posted yet.</p>';

    const recentApplications = activity.applications || [];
    adminRecentApplications.innerHTML = recentApplications.length
      ? recentApplications
          .map((item) => {
            const job = item.job || {};
            const applicant = item.applicant || {};
            return `
              <div class="admin-activity-row">
                <div>
                  <strong>${esc(applicant.name || "Applicant")} \u2192 ${esc(job.title || "Job")}</strong>
                  <span>${esc(item.status || "")}</span>
                </div>
                <time>${esc(JobPortalUI.formatDate(item.appliedAt))}</time>
              </div>`;
          })
          .join("")
      : '<p class="empty-state">No applications yet.</p>';
  }

  async function loadOverview() {
    try {
      const data = await JobPortalAPI.getAdminOverview();
      renderOverview(data);
    } catch (error) {
      toast(error.message || "Unable to load the admin overview.", "error");
    }
  }

  /* ---------------- Users ---------------- */

  async function loadUsers(page = usersState.page) {
    usersState.page = Math.max(1, Number(page) || 1);
    adminUsersSummary.textContent = "Loading users...";
    adminUsersTable.innerHTML = '<tr><td colspan="6" class="empty-cell">Loading users...</td></tr>';
    JobPortalUI.renderPagination(adminUsersPagination, null, () => {});

    const params = { page: usersState.page, limit: USER_PAGE_LIMIT, sort: usersState.sort };
    if (usersState.q) params.q = usersState.q;
    if (usersState.role) params.role = usersState.role;
    if (usersState.status) params.status = usersState.status;

    try {
      const data = await JobPortalAPI.getAdminUsers(params);
      const users = data.users || [];
      const pagination = data.pagination;

      if (!users.length && usersState.page > 1 && pagination && pagination.total > 0) {
        usersState.page = Math.max(1, pagination.totalPages);
        return loadUsers(usersState.page);
      }

      loadedUsers.clear();
      users.forEach((user) => loadedUsers.set(String(user.id), user));

      if (!users.length) {
        adminUsersSummary.textContent = "";
        adminUsersTable.innerHTML =
          '<tr><td colspan="6" class="empty-cell">No users match these filters.</td></tr>';
        return;
      }

      adminUsersSummary.textContent = `${rangeText(pagination, users.length)} user${pagination.total === 1 ? "" : "s"}`;
      adminUsersTable.innerHTML = users
        .map((user) => {
          const isSelf = currentUser && String(currentUser.id) === String(user.id);
          const isAdminTarget = user.role === "admin";
          const activityText =
            user.role === "employer"
              ? `${user.jobCount || 0} job post${user.jobCount === 1 ? "" : "s"}`
              : user.role === "applicant"
                ? `${user.applicationCount || 0} application${user.applicationCount === 1 ? "" : "s"}`
                : "Platform administrator";
          const subLine = user.role === "employer" ? user.companyName || "" : user.title || "";
          const actions = isSelf || isAdminTarget
            ? '<span class="cell-sub">Protected</span>'
            : `
              <div class="table-actions">
                <button type="button" class="secondary-btn" data-action="toggle-user" data-user-id="${esc(user.id)}">
                  ${user.blocked ? "Unblock" : "Block"}
                </button>
                <button type="button" class="danger-btn" data-action="delete-user" data-user-id="${esc(user.id)}">Delete</button>
              </div>`;
          return `
            <tr>
              <td>
                <strong>${esc(user.name || "User")}</strong>
                <span class="cell-sub">${esc(user.email || "")}</span>
              </td>
              <td>${roleBadge(user.role)}</td>
              <td><span class="status ${user.blocked ? "blocked" : "active"}">${user.blocked ? "Blocked" : "Active"}</span></td>
              <td>${esc(JobPortalUI.formatDate(user.createdAt))}</td>
              <td>
                ${esc(activityText)}
                ${subLine ? `<span class="cell-sub">${esc(subLine)}</span>` : ""}
              </td>
              <td>${actions}</td>
            </tr>`;
        })
        .join("");
      JobPortalUI.renderPagination(adminUsersPagination, pagination, (nextPage) => loadUsers(nextPage));
    } catch (error) {
      adminUsersSummary.textContent = "";
      adminUsersTable.innerHTML = `<tr><td colspan="6" class="empty-cell">${esc(
        error.message || "Unable to load users."
      )}</td></tr>`;
      toast(error.message || "Unable to load users.", "error");
    }
  }

  adminUsersTable.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;
    const userId = button.dataset.userId;
    const user = loadedUsers.get(String(userId));
    if (!user) return;

    const action = button.dataset.action;
    if (action === "toggle-user") {
      const nextBlocked = !user.blocked;
      if (nextBlocked && !window.confirm(`Block ${user.name || user.email}? They will not be able to log in.`)) {
        return;
      }
      JobPortalUI.setButtonBusy(button, true, nextBlocked ? "Blocking..." : "Unblocking...");
      try {
        const data = await JobPortalAPI.blockAdminUser(userId, nextBlocked);
        toast(data.message || (nextBlocked ? "User blocked." : "User unblocked."), "success");
        await Promise.allSettled([loadUsers(usersState.page), loadOverview()]);
      } catch (error) {
        JobPortalUI.setButtonBusy(button, false);
        toast(error.message || "Unable to update this user.", "error");
      }
    } else if (action === "delete-user") {
      if (
        !window.confirm(
          `Delete ${user.name || user.email} (${user.email || "no email"})? Related jobs, applications and saved jobs will also be removed.`
        )
      ) {
        return;
      }
      JobPortalUI.setButtonBusy(button, true, "Deleting...");
      try {
        const data = await JobPortalAPI.deleteAdminUser(userId);
        toast(data.message || "User deleted successfully.", "success");
        await Promise.allSettled([loadUsers(usersState.page), loadOverview()]);
      } catch (error) {
        JobPortalUI.setButtonBusy(button, false);
        toast(error.message || "Unable to delete this user.", "error");
      }
    }
  });

  /* ---------------- Jobs ---------------- */

  async function loadJobs(page = jobsState.page) {
    jobsState.page = Math.max(1, Number(page) || 1);
    adminJobsSummary.textContent = "Loading jobs...";
    adminJobsTable.innerHTML = '<tr><td colspan="6" class="empty-cell">Loading jobs...</td></tr>';
    JobPortalUI.renderPagination(adminJobsPagination, null, () => {});

    const params = { page: jobsState.page, limit: JOB_PAGE_LIMIT, sort: jobsState.sort };
    if (jobsState.q) params.q = jobsState.q;
    if (jobsState.status && jobsState.status !== "all") params.status = jobsState.status;

    try {
      const data = await JobPortalAPI.getAdminJobs(params);
      const jobs = data.jobs || [];
      const pagination = data.pagination;

      if (!jobs.length && jobsState.page > 1 && pagination && pagination.total > 0) {
        jobsState.page = Math.max(1, pagination.totalPages);
        return loadJobs(jobsState.page);
      }

      loadedJobs.clear();
      jobs.forEach((job) => loadedJobs.set(String(job.id), job));

      if (!jobs.length) {
        adminJobsSummary.textContent = "";
        adminJobsTable.innerHTML = '<tr><td colspan="6" class="empty-cell">No jobs match these filters.</td></tr>';
        return;
      }

      adminJobsSummary.textContent = `${rangeText(pagination, jobs.length)} job${pagination.total === 1 ? "" : "s"}`;
      adminJobsTable.innerHTML = jobs
        .map((job) => {
          const employer = job.employer || {};
          const badges = [
            `<span class="${JobPortalUI.statusClass(job.status)}">${esc(job.status)}</span>`,
            job.flagged ? '<span class="status flagged">Flagged</span>' : "",
            job.featured ? '<span class="status featured">Featured</span>' : ""
          ]
            .filter(Boolean)
            .join(" ");
          return `
            <tr>
              <td>
                <strong>${esc(job.title || "Job")}</strong>
                <span class="cell-sub">${esc(job.category || "")}${job.type ? ` \u00b7 ${esc(job.type)}` : ""}</span>
              </td>
              <td>
                ${esc(employer.name || employer.companyName || "Employer")}
                <span class="cell-sub">${esc(employer.email || "")}</span>
              </td>
              <td>${badges}</td>
              <td>${esc(job.applicantsCount ?? 0)}</td>
              <td>${esc(JobPortalUI.formatDate(job.createdAt))}</td>
              <td>
                <div class="table-actions">
                  <button type="button" class="secondary-btn" data-action="toggle-flag" data-job-id="${esc(job.id)}">
                    ${job.flagged ? "Unflag" : "Flag"}
                  </button>
                  <button type="button" class="secondary-btn" data-action="toggle-feature" data-job-id="${esc(job.id)}">
                    ${job.featured ? "Unfeature" : "Feature"}
                  </button>
                  <button type="button" class="danger-btn" data-action="delete-job" data-job-id="${esc(job.id)}">Delete</button>
                </div>
              </td>
            </tr>`;
        })
        .join("");
      JobPortalUI.renderPagination(adminJobsPagination, pagination, (nextPage) => loadJobs(nextPage));
    } catch (error) {
      adminJobsSummary.textContent = "";
      adminJobsTable.innerHTML = `<tr><td colspan="6" class="empty-cell">${esc(
        error.message || "Unable to load jobs."
      )}</td></tr>`;
      toast(error.message || "Unable to load jobs.", "error");
    }
  }

  adminJobsTable.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;
    const jobId = button.dataset.jobId;
    const job = loadedJobs.get(String(jobId));
    if (!job) return;

    const action = button.dataset.action;
    try {
      if (action === "toggle-flag") {
        const nextFlagged = !job.flagged;
        if (
          nextFlagged &&
          !window.confirm(`Flag "${job.title}"? It will be hidden from public job listings until unflagged.`)
        ) {
          return;
        }
        JobPortalUI.setButtonBusy(button, true, "Saving...");
        const data = await JobPortalAPI.moderateAdminJob(jobId, { flagged: nextFlagged });
        toast(data.message || "Job updated.", "success");
        await Promise.allSettled([loadJobs(jobsState.page), loadOverview()]);
      } else if (action === "toggle-feature") {
        JobPortalUI.setButtonBusy(button, true, "Saving...");
        const data = await JobPortalAPI.moderateAdminJob(jobId, { featured: !job.featured });
        toast(data.message || "Job updated.", "success");
        await Promise.allSettled([loadJobs(jobsState.page), loadOverview()]);
      } else if (action === "delete-job") {
        if (!window.confirm(`Delete "${job.title}"? Applications and saved entries for this job will also be removed.`)) {
          return;
        }
        JobPortalUI.setButtonBusy(button, true, "Deleting...");
        const data = await JobPortalAPI.deleteAdminJob(jobId);
        toast(data.message || "Job deleted successfully.", "success");
        await Promise.allSettled([loadJobs(jobsState.page), loadOverview()]);
      }
    } catch (error) {
      JobPortalUI.setButtonBusy(button, false);
      toast(error.message || "Unable to update this job.", "error");
    }
  });

  /* ---------------- Applications ---------------- */

  async function loadApplications(page = applicationsState.page) {
    applicationsState.page = Math.max(1, Number(page) || 1);
    adminApplicationsSummary.textContent = "Loading applications...";
    adminApplicationsTable.innerHTML = '<tr><td colspan="4" class="empty-cell">Loading applications...</td></tr>';
    JobPortalUI.renderPagination(adminApplicationsPagination, null, () => {});

    const params = { page: applicationsState.page, limit: APPLICATION_PAGE_LIMIT };
    if (applicationsState.status) params.status = applicationsState.status;
    if (applicationsState.q) params.q = applicationsState.q;

    try {
      const data = await JobPortalAPI.getAdminApplications(params);
      const applications = data.applications || [];
      const pagination = data.pagination;

      if (!applications.length && applicationsState.page > 1 && pagination && pagination.total > 0) {
        applicationsState.page = Math.max(1, pagination.totalPages);
        return loadApplications(applicationsState.page);
      }

      if (!applications.length) {
        adminApplicationsSummary.textContent = "";
        adminApplicationsTable.innerHTML =
          '<tr><td colspan="4" class="empty-cell">No applications match these filters.</td></tr>';
        return;
      }

      adminApplicationsSummary.textContent = `${rangeText(pagination, applications.length)} application${
        pagination.total === 1 ? "" : "s"
      }`;
      adminApplicationsTable.innerHTML = applications
        .map((item) => {
          const applicant = item.applicant || {};
          const job = item.job || {};
          return `
            <tr>
              <td>
                <strong>${esc(applicant.name || "Applicant")}</strong>
                <span class="cell-sub">${esc(applicant.email || "")}</span>
              </td>
              <td>
                ${esc(job.title || "Job")}
                <span class="cell-sub">${esc(job.companyName || "")}</span>
              </td>
              <td><span class="${JobPortalUI.statusClass(item.status)}">${esc(item.status)}</span></td>
              <td>${esc(JobPortalUI.formatDate(item.appliedAt))}</td>
            </tr>`;
        })
        .join("");
      JobPortalUI.renderPagination(adminApplicationsPagination, pagination, (nextPage) =>
        loadApplications(nextPage)
      );
    } catch (error) {
      adminApplicationsSummary.textContent = "";
      adminApplicationsTable.innerHTML = `<tr><td colspan="4" class="empty-cell">${esc(
        error.message || "Unable to load applications."
      )}</td></tr>`;
      toast(error.message || "Unable to load applications.", "error");
    }
  }

  /* ---------------- Reports ---------------- */

  async function loadReports(page = reportsState.page) {
    reportsState.page = Math.max(1, Number(page) || 1);
    adminReportsSummary.textContent = "Loading reports...";
    adminReportsList.innerHTML = '<div class="empty-state">Loading reports...</div>';
    JobPortalUI.renderPagination(adminReportsPagination, null, () => {});

    try {
      const data = await JobPortalAPI.getAdminReports({
        page: reportsState.page,
        limit: REPORT_PAGE_LIMIT,
        ...(reportsState.status ? { status: reportsState.status } : {})
      });
      const reports = data.reports || [];
      const pagination = data.pagination;

      if (!reports.length && reportsState.page > 1 && pagination && pagination.total > 0) {
        reportsState.page = Math.max(1, pagination.totalPages);
        return loadReports(reportsState.page);
      }

      loadedReports.clear();
      reports.forEach((report) => loadedReports.set(String(report.id), report));

      if (!reports.length) {
        adminReportsSummary.textContent = "";
        adminReportsList.innerHTML =
          '<div class="empty-state">No reports match this filter. The moderation queue is clear.</div>';
        return;
      }

      adminReportsSummary.textContent = `${rangeText(pagination, reports.length)} report${
        pagination.total === 1 ? "" : "s"
      }`;
      adminReportsList.innerHTML = reports
        .map((report) => {
          const job = report.job || {};
          const reporter = report.reporter || {};
          const resolvedBy = report.resolvedBy || {};
          const statusClass =
            report.status === "Resolved" ? "status-resolved" : report.status === "Dismissed" ? "status-dismissed" : "status-open";
          const actions =
            report.status === "Open"
              ? `
                <div class="report-actions">
                  <button type="button" class="primary-btn" data-action="resolve-report" data-report-id="${esc(report.id)}">Mark resolved</button>
                  <button type="button" class="secondary-btn" data-action="dismiss-report" data-report-id="${esc(report.id)}">Dismiss</button>
                  <button type="button" class="secondary-btn" data-action="flag-report-job" data-job-id="${esc(job.id || "")}">
                    ${job.flagged ? "Unflag job" : "Flag job"}
                  </button>
                </div>`
              : `
                <div class="report-meta">
                  ${
                    resolvedBy.name
                      ? `<span>Handled by ${esc(resolvedBy.name)}</span>`
                      : ""
                  }
                  ${report.resolvedAt ? `<span>${esc(JobPortalUI.formatDateTime(report.resolvedAt))}</span>` : ""}
                  ${report.resolutionNote ? `<span>Note: ${esc(report.resolutionNote)}</span>` : ""}
                </div>`;

          return `
            <article class="report-card ${statusClass}">
              <div class="report-head">
                <div>
                  <h3>${esc(job.title || "Deleted job")}</h3>
                  <span class="cell-sub">${esc(job.companyName || "")}${job.location ? ` \u00b7 ${esc(job.location)}` : ""}</span>
                </div>
                ${reportStatusBadge(report.status)}
              </div>
              <p class="report-reason">${esc(report.reason || "")}</p>
              <div class="report-meta">
                <span>Reported by ${esc(reporter.name || "User")} (${esc(reporter.email || "")})</span>
                <span>${esc(JobPortalUI.formatDateTime(report.createdAt))}</span>
                ${job.id ? `<span>Job status: ${esc(job.status || "Unknown")}${job.flagged ? " \u00b7 Flagged" : ""}</span>` : ""}
              </div>
              ${actions}
            </article>`;
        })
        .join("");
      JobPortalUI.renderPagination(adminReportsPagination, pagination, (nextPage) => loadReports(nextPage));
    } catch (error) {
      adminReportsSummary.textContent = "";
      adminReportsList.innerHTML = `<div class="empty-state">${esc(error.message || "Unable to load reports.")}</div>`;
      toast(error.message || "Unable to load reports.", "error");
    }
  }

  adminReportsList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;
    const action = button.dataset.action;

    if (action === "flag-report-job") {
      const jobId = button.dataset.jobId;
      if (!jobId) return;
      const report = Array.from(loadedReports.values()).find((item) => item.job && String(item.job.id) === String(jobId));
      const job = report && report.job ? report.job : null;
      const nextFlagged = !(job && job.flagged);
      JobPortalUI.setButtonBusy(button, true, "Saving...");
      try {
        const data = await JobPortalAPI.moderateAdminJob(jobId, { flagged: nextFlagged });
        toast(data.message || "Job updated.", "success");
        await Promise.allSettled([loadReports(reportsState.page), loadOverview()]);
      } catch (error) {
        JobPortalUI.setButtonBusy(button, false);
        toast(error.message || "Unable to update this job.", "error");
      }
      return;
    }

    const reportId = button.dataset.reportId;
    const report = loadedReports.get(String(reportId));
    if (!report) return;
    const nextStatus = action === "resolve-report" ? "Resolved" : "Dismissed";
    const noteInput = window.prompt(
      `${nextStatus === "Resolved" ? "Resolve" : "Dismiss"} report for "${report.job ? report.job.title : "this job"}". Add an optional note (max 500 characters):`,
      ""
    );
    if (noteInput === null) return;
    const note = noteInput.trim();
    if (note.length > 500) {
      toast("Note cannot exceed 500 characters.", "error");
      return;
    }

    JobPortalUI.setButtonBusy(button, true, "Saving...");
    try {
      const data = await JobPortalAPI.updateAdminReport(reportId, { status: nextStatus, note });
      toast(data.message || `Report ${nextStatus.toLowerCase()}.`, "success");
      await Promise.allSettled([loadReports(reportsState.page), loadOverview()]);
    } catch (error) {
      JobPortalUI.setButtonBusy(button, false);
      toast(error.message || "Unable to update this report.", "error");
    }
  });

  /* ---------------- Newsletter ---------------- */

  async function loadNewsletter(page = newsletterState.page) {
    newsletterState.page = Math.max(1, Number(page) || 1);
    adminNewsletterSummary.textContent = "Loading subscribers...";
    adminNewsletterTable.innerHTML = '<tr><td colspan="2" class="empty-cell">Loading subscribers...</td></tr>';
    JobPortalUI.renderPagination(adminNewsletterPagination, null, () => {});

    const params = { page: newsletterState.page, limit: NEWSLETTER_PAGE_LIMIT };
    if (newsletterState.q) params.q = newsletterState.q;

    try {
      const data = await JobPortalAPI.getAdminNewsletter(params);
      const subscribers = data.subscribers || [];
      const pagination = data.pagination;

      if (!subscribers.length && newsletterState.page > 1 && pagination && pagination.total > 0) {
        newsletterState.page = Math.max(1, pagination.totalPages);
        return loadNewsletter(newsletterState.page);
      }

      if (!subscribers.length) {
        adminNewsletterSummary.textContent = "";
        adminNewsletterTable.innerHTML =
          '<tr><td colspan="2" class="empty-cell">No newsletter subscribers yet.</td></tr>';
        return;
      }

      adminNewsletterSummary.textContent = `${rangeText(pagination, subscribers.length)} subscriber${
        pagination.total === 1 ? "" : "s"
      }`;
      adminNewsletterTable.innerHTML = subscribers
        .map(
          (subscriber) => `
            <tr>
              <td>${esc(subscriber.email || "")}</td>
              <td>${esc(JobPortalUI.formatDate(subscriber.createdAt))}</td>
            </tr>`
        )
        .join("");
      JobPortalUI.renderPagination(adminNewsletterPagination, pagination, (nextPage) =>
        loadNewsletter(nextPage)
      );
    } catch (error) {
      adminNewsletterSummary.textContent = "";
      adminNewsletterTable.innerHTML = `<tr><td colspan="2" class="empty-cell">${esc(
        error.message || "Unable to load subscribers."
      )}</td></tr>`;
      toast(error.message || "Unable to load subscribers.", "error");
    }
  }

  /* ---------------- Audit log ---------------- */

  async function loadAuditLogs(page = auditState.page) {
    auditState.page = Math.max(1, Number(page) || 1);
    adminAuditSummary.textContent = "Loading audit log...";
    adminAuditTable.innerHTML = '<tr><td colspan="4" class="empty-cell">Loading audit log...</td></tr>';
    JobPortalUI.renderPagination(adminAuditPagination, null, () => {});

    const params = { page: auditState.page, limit: AUDIT_PAGE_LIMIT };
    if (auditState.action) params.action = auditState.action;
    if (auditState.q) params.q = auditState.q;

    try {
      const data = await JobPortalAPI.getAdminAuditLogs(params);
      const logs = data.logs || [];
      const pagination = data.pagination;

      if (!logs.length && auditState.page > 1 && pagination && pagination.total > 0) {
        auditState.page = Math.max(1, pagination.totalPages);
        return loadAuditLogs(auditState.page);
      }

      if (!logs.length) {
        adminAuditSummary.textContent = "";
        adminAuditTable.innerHTML = '<tr><td colspan="4" class="empty-cell">No audit log entries yet.</td></tr>';
        return;
      }

      adminAuditSummary.textContent = `${rangeText(pagination, logs.length)} audit entr${
        pagination.total === 1 ? "y" : "ies"
      }`;
      adminAuditTable.innerHTML = logs
        .map((log) => {
          const actor = log.actor || {};
          return `
            <tr>
              <td>${esc(JobPortalUI.formatDateTime(log.createdAt))}</td>
              <td>
                ${esc(actor.name || "Admin")}
                <span class="cell-sub">${esc(actor.email || "")}</span>
              </td>
              <td><span class="audit-action">${esc(log.action || "")}</span></td>
              <td>${esc(log.description || "")}</td>
            </tr>`;
        })
        .join("");
      JobPortalUI.renderPagination(adminAuditPagination, pagination, (nextPage) =>
        loadAuditLogs(nextPage)
      );
    } catch (error) {
      adminAuditSummary.textContent = "";
      adminAuditTable.innerHTML = `<tr><td colspan="4" class="empty-cell">${esc(
        error.message || "Unable to load audit log."
      )}</td></tr>`;
      toast(error.message || "Unable to load audit log.", "error");
    }
  }

  /* ---------------- Filter bindings ---------------- */

  adminUsersApplyBtn.addEventListener("click", () => {
    usersState.q = adminUserSearch.value.trim();
    usersState.role = adminUserRole.value;
    usersState.status = adminUserStatus.value;
    usersState.sort = adminUserSort.value;
    usersState.page = 1;
    loadUsers(1);
  });
  adminUsersResetBtn.addEventListener("click", () => {
    adminUserSearch.value = "";
    adminUserRole.value = "";
    adminUserStatus.value = "";
    adminUserSort.value = "newest";
    Object.assign(usersState, { page: 1, q: "", role: "", status: "", sort: "newest" });
    loadUsers(1);
  });
  adminUserSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      adminUsersApplyBtn.click();
    }
  });

  adminJobsApplyBtn.addEventListener("click", () => {
    jobsState.q = adminJobSearch.value.trim();
    jobsState.status = adminJobStatus.value;
    jobsState.sort = adminJobSort.value;
    jobsState.page = 1;
    loadJobs(1);
  });
  adminJobsResetBtn.addEventListener("click", () => {
    adminJobSearch.value = "";
    adminJobStatus.value = "all";
    adminJobSort.value = "newest";
    Object.assign(jobsState, { page: 1, q: "", status: "all", sort: "newest" });
    loadJobs(1);
  });
  adminJobSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      adminJobsApplyBtn.click();
    }
  });

  adminApplicationsApplyBtn.addEventListener("click", () => {
    applicationsState.q = adminApplicationSearch.value.trim();
    applicationsState.status = adminApplicationStatus.value;
    applicationsState.page = 1;
    loadApplications(1);
  });
  adminApplicationsResetBtn.addEventListener("click", () => {
    adminApplicationSearch.value = "";
    adminApplicationStatus.value = "";
    Object.assign(applicationsState, { page: 1, q: "", status: "" });
    loadApplications(1);
  });
  adminApplicationSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      adminApplicationsApplyBtn.click();
    }
  });

  adminReportsApplyBtn.addEventListener("click", () => {
    reportsState.status = adminReportStatus.value;
    reportsState.page = 1;
    loadReports(1);
  });
  adminReportsResetBtn.addEventListener("click", () => {
    adminReportStatus.value = "";
    Object.assign(reportsState, { page: 1, status: "" });
    loadReports(1);
  });

  adminNewsletterApplyBtn.addEventListener("click", () => {
    newsletterState.q = adminNewsletterSearch.value.trim();
    newsletterState.page = 1;
    loadNewsletter(1);
  });
  adminNewsletterResetBtn.addEventListener("click", () => {
    adminNewsletterSearch.value = "";
    Object.assign(newsletterState, { page: 1, q: "" });
    loadNewsletter(1);
  });
  adminNewsletterSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      adminNewsletterApplyBtn.click();
    }
  });

  adminAuditApplyBtn.addEventListener("click", () => {
    auditState.action = adminAuditAction.value;
    auditState.q = adminAuditSearch.value.trim();
    auditState.page = 1;
    loadAuditLogs(1);
  });
  adminAuditResetBtn.addEventListener("click", () => {
    adminAuditAction.value = "";
    adminAuditSearch.value = "";
    Object.assign(auditState, { page: 1, action: "", q: "" });
    loadAuditLogs(1);
  });
  adminAuditSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      adminAuditApplyBtn.click();
    }
  });

  /* ---------------- Initialisation ---------------- */

  function renderProfile(user) {
    menuName.textContent = user.name || "Administrator";
    menuRole.textContent = "Administrator";
    profileBtn.textContent = JobPortalUI.getInitials(user.name || "AD");
  }

  async function init() {
    let user = null;
    try {
      user = await JobPortalAPI.fetchCurrentUser();
    } catch (error) {
      const cached = JobPortalAPI.getCurrentUser();
      if (cached) {
        user = cached;
        toast("Unable to reach the server. Some sections may not load.", "error");
      } else {
        toast(error.message || "Unable to verify your session.", "error");
        return;
      }
    }

    if (!user) {
      window.location.replace(JobPortalAPI.loginUrlForCurrentPage());
      return;
    }

    if (user.role !== "admin") {
      window.location.replace(JobPortalStore.getDashboardPath(user));
      return;
    }

    currentUser = user;
    renderProfile(currentUser);

    const rawHash = window.location.hash ? window.location.hash.slice(1) : "overview";
    const initialSection = Array.from(sections).some((section) => section.id === rawHash)
      ? rawHash
      : "overview";
    activateSection(initialSection);

    if (initialSection === "overview") {
      await loadOverview();
    } else {
      await Promise.allSettled([loadOverview(), SECTION_LOADERS[initialSection]()]);
    }
  }

  init();
})();
