(() => {
  const JOB_PAGE_LIMIT = 6;
  const APPLICATION_PAGE_LIMIT = 10;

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

  const overviewHeading = document.getElementById("overviewHeading");
  const overviewStats = document.getElementById("overviewStats");
  const employerWelcomeBanner = document.getElementById("employerWelcomeBanner");
  const employerPipeline = document.getElementById("employerPipeline");
  const recentApplicants = document.getElementById("recentApplicants");

  const jobForm = document.getElementById("jobForm");
  const jobFormHeading = document.getElementById("jobFormHeading");
  const jobSubmitBtn = document.getElementById("jobSubmitBtn");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const jobTitle = document.getElementById("jobTitle");
  const companyName = document.getElementById("companyName");
  const jobLocation = document.getElementById("jobLocation");
  const jobType = document.getElementById("jobType");
  const jobCategory = document.getElementById("jobCategory");
  const jobExperienceLevel = document.getElementById("jobExperienceLevel");
  const jobSalary = document.getElementById("jobSalary");
  const jobDeadline = document.getElementById("jobDeadline");
  const jobDescription = document.getElementById("jobDescription");
  const jobRequirements = document.getElementById("jobRequirements");
  const jobSkills = document.getElementById("jobSkills");

  const jobPreviewAvatar = document.getElementById("jobPreviewAvatar");
  const jobPreviewTitle = document.getElementById("jobPreviewTitle");
  const jobPreviewCompany = document.getElementById("jobPreviewCompany");
  const jobPreviewType = document.getElementById("jobPreviewType");
  const jobPreviewSalary = document.getElementById("jobPreviewSalary");
  const jobPreviewCategory = document.getElementById("jobPreviewCategory");
  const jobPreviewLocation = document.getElementById("jobPreviewLocation");
  const jobPreviewDeadline = document.getElementById("jobPreviewDeadline");
  const jobPreviewDescription = document.getElementById("jobPreviewDescription");
  const jobPreviewRequirements = document.getElementById("jobPreviewRequirements");
  const jobPreviewSkills = document.getElementById("jobPreviewSkills");

  const employerJobSearch = document.getElementById("employerJobSearch");
  const employerJobStatus = document.getElementById("employerJobStatus");
  const employerJobSort = document.getElementById("employerJobSort");
  const employerJobsApplyBtn = document.getElementById("employerJobsApplyBtn");
  const employerJobsResetBtn = document.getElementById("employerJobsResetBtn");
  const postedJobsFilterChips = document.getElementById("postedJobsFilterChips");
  const postedJobsSummary = document.getElementById("postedJobsSummary");
  const postedJobsList = document.getElementById("postedJobsList");
  const postedJobsPagination = document.getElementById("postedJobsPagination");

  const employerStatusTabs = document.getElementById("employerStatusTabs");
  const applicationJobFilter = document.getElementById("applicationJobFilter");
  const applicationStatusFilter = document.getElementById("applicationStatusFilter");
  const clearApplicationFiltersBtn = document.getElementById("clearApplicationFiltersBtn");
  const applicationsSummary = document.getElementById("applicationsSummary");
  const applicationsTable = document.getElementById("applicationsTable");
  const applicationsTablePagination = document.getElementById("applicationsPagination");

  const notificationsSummary = document.getElementById("notificationsSummary");
  const notificationsList = document.getElementById("notificationsList");
  const notificationsPagination = document.getElementById("notificationsPagination");
  const markAllReadBtn = document.getElementById("markAllReadBtn");
  const unreadBadge = document.getElementById("unreadBadge");

  const employerProfileHero = document.getElementById("employerProfileHero");
  const employerProfileChecklist = document.getElementById("employerProfileChecklist");
  const profileForm = document.getElementById("profileForm");
  const profileSubmitBtn = document.getElementById("profileSubmitBtn");
  const nameInput = document.getElementById("name");
  const emailInput = document.getElementById("email");
  const titleInput = document.getElementById("title");
  const companyTitleInput = document.getElementById("companyTitle");
  const locationInput = document.getElementById("location");
  const phoneInput = document.getElementById("phone");
  const websiteInput = document.getElementById("website");
  const bioInput = document.getElementById("bio");

  const applicantModal = document.getElementById("applicantModal");
  const applicantModalTitle = document.getElementById("applicantModalTitle");
  const applicantModalSubtitle = document.getElementById("applicantModalSubtitle");
  const applicantModalBody = document.getElementById("applicantModalBody");
  const applicantModalClose = document.getElementById("applicantModalClose");

  /* ---------------- State ---------------- */

  let currentUser = null;
  let editingJobId = null;
  let submittingJob = false;
  let submittingProfile = false;
  let modalOpen = false;
  let modalRequestToken = 0;
  let modalTrigger = null;
  let latestEmployerStats = null;

  const postedJobsState = { page: 1, q: "", status: "all", sort: "newest" };
  const applicationsState = { page: 1, job: "", status: "" };
  const postedJobsById = new Map();
  const applicationsById = new Map();
  const recentApplicationsById = new Map();

  // Populate job categories from the same list the API validates against.
  JOB_CATEGORIES.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    jobCategory.appendChild(option);
  });
  JOB_EXPERIENCE_LEVELS.forEach((level) => {
    const option = document.createElement("option");
    option.value = level;
    option.textContent = level;
    jobExperienceLevel.appendChild(option);
  });

  function updateNotificationsSummary({ unreadCount, total } = {}) {
    if (!notificationsSummary) return;
    const unread = Number(unreadCount) || 0;
    const totalNumber =
      total === null || total === undefined || Number.isNaN(Number(total)) ? null : Number(total);
    let text;
    if (totalNumber !== null) {
      text =
        unread > 0
          ? `${unread} unread of ${totalNumber} notification${totalNumber === 1 ? "" : "s"}`
          : `All ${totalNumber} notification${totalNumber === 1 ? "" : "s"} read.`;
    } else {
      text =
        unread > 0
          ? `${unread} unread notification${unread === 1 ? "" : "s"}`
          : "You are all caught up.";
    }
    notificationsSummary.textContent = text;
    notificationsSummary.classList.toggle("has-unread", unread > 0);
  }

  const notificationsPanel = JobPortalUI.createNotificationsPanel({
    list: notificationsList,
    pagination: notificationsPagination,
    badge: unreadBadge,
    markAllButton: markAllReadBtn,
    onUpdate: updateNotificationsSummary
  });

  /* ---------------- Section navigation ---------------- */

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

  sidebarLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");
      if (!href || !href.startsWith("#")) return;
      event.preventDefault();
      activateSection(href.slice(1));
      profileMenu.classList.remove("open");
    });
  });

  window.addEventListener("hashchange", () => {
    activateSection(window.location.hash.slice(1) || "overview");
  });

  profileBtn.addEventListener("click", () => {
    profileMenu.classList.toggle("open");
  });

  document.addEventListener("click", (event) => {
    if (!profileBtn.contains(event.target) && !profileMenu.contains(event.target)) {
      profileMenu.classList.remove("open");
    }
  });

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-goto]");
    if (!trigger) return;
    const sectionId = trigger.dataset.goto;
    if (!sectionId) return;
    activateSection(sectionId);
    profileMenu.classList.remove("open");
  });

  logoutBtn.addEventListener("click", async () => {
    logoutBtn.disabled = true;
    await JobPortalAPI.logout();
    window.location.href = "login.html";
  });

  /* ---------------- Profile ---------------- */

  const EMPLOYER_PROFILE_ICONS = {
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/></svg>',
    phone:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    user: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'
  };

  function getEmployerChecklist(user) {
    return [
      { label: "Company name", done: Boolean(String(user.companyName || "").trim()) },
      { label: "Designation", done: Boolean(String(user.title || "").trim()) },
      { label: "Company location", done: Boolean(String(user.location || "").trim()) },
      { label: "Phone number", done: Boolean(String(user.phone || "").trim()) },
      { label: "Company website", done: Boolean(String(user.website || "").trim()) },
      { label: "About company", done: Boolean(String(user.bio || "").trim()) }
    ];
  }

  function renderEmployerChecklist(user) {
    if (!employerProfileChecklist) return;
    const items = getEmployerChecklist(user);
    const doneCount = items.filter((item) => item.done).length;
    const percent = Math.round((doneCount / items.length) * 100);
    const level = Math.round(percent / 10);
    employerProfileChecklist.innerHTML = `
      <div class="checklist-head">
        <div>
          <h3>Company checklist</h3>
          <p class="form-hint">A complete profile helps candidates trust your job posts.</p>
        </div>
        <span class="checklist-score">${doneCount}/${items.length}</span>
      </div>
      <div class="checklist-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Company profile checklist progress">
        <span class="checklist-progress-fill bar-level-${level}"></span>
      </div>
      <ul class="checklist-grid">
        ${items
          .map(
            (item) => `
              <li class="checklist-item ${item.done ? "done" : "missing"}">
                <span class="checklist-icon" aria-hidden="true">${item.done ? "\u2713" : "!"}</span>
                <span>${esc(item.label)}</span>
                ${item.done ? "" : '<span class="checklist-hint">To add</span>'}
              </li>`
          )
          .join("")}
      </ul>`;
  }

  function renderEmployerProfileHero(user) {
    if (!employerProfileHero) return;
    const items = getEmployerChecklist(user);
    const doneCount = items.filter((item) => item.done).length;
    const percent = Math.round((doneCount / items.length) * 100);
    const company = user.companyName || user.name || "Your company";
    const contactName = user.name || "Add a contact name";
    const contactRole = user.title || "Hiring contact";
    const location = user.location || "Company location not added";
    const phone = String(user.phone || "").trim();
    const website = String(user.website || "").trim();
    const safeWebsite = /^https?:\/\/\S+$/i.test(website) ? website : "";
    const displayWebsite = safeWebsite.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    const email = user.email || "";

    employerProfileHero.innerHTML = `
      <div class="profile-hero-cover">
        <span class="profile-cover-badge">Company profile</span>
      </div>
      <div class="profile-hero-main">
        <div class="profile-avatar-large company-avatar-large" aria-hidden="true">${esc(JobPortalUI.getInitials(company))}</div>
        <h2>${esc(company)}</h2>
        <p class="profile-hero-role">${esc(contactName)} &middot; ${esc(contactRole)}</p>
        <p class="profile-hero-location">${EMPLOYER_PROFILE_ICONS.pin}<span>${esc(location)}</span></p>
        <div class="profile-contact-list">
          ${email ? `<span class="profile-contact-item">${EMPLOYER_PROFILE_ICONS.mail}<span>${esc(email)}</span></span>` : ""}
          ${phone ? `<span class="profile-contact-item">${EMPLOYER_PROFILE_ICONS.phone}<span>${esc(phone)}</span></span>` : ""}
          ${
            safeWebsite
              ? `<a class="profile-contact-item profile-contact-link" href="${esc(safeWebsite)}" target="_blank" rel="noopener noreferrer">${EMPLOYER_PROFILE_ICONS.link}<span>${esc(displayWebsite)}</span></a>`
              : `<span class="profile-contact-item muted-contact">${EMPLOYER_PROFILE_ICONS.link}<span>No website added yet</span></span>`
          }
        </div>
        <div class="profile-hero-progress">
          <div class="profile-progress-head">
            <span>Company profile strength</span>
            <strong>${percent}%</strong>
          </div>
          <div class="strength-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Company profile strength">
            <span class="strength-fill strength-${doneCount}"></span>
          </div>
        </div>
        <div class="profile-hero-stats">
          <div><strong>${doneCount}/6</strong><span>Checklist</span></div>
          <div><strong>${safeWebsite ? "Live" : "Add"}</strong><span>Website</span></div>
          <div><strong>${percent}%</strong><span>Complete</span></div>
        </div>
        <a class="secondary-btn profile-hero-link" href="jobs.html?company=${encodeURIComponent(company)}">Preview public job listings</a>
      </div>`;
  }

  function renderProfile(user) {
    menuName.textContent = user.companyName || user.name || "";
    menuRole.textContent = user.title || "Employer";
    overviewHeading.textContent = `${user.companyName || user.name || "Employer"} hiring dashboard`;
    profileBtn.textContent = JobPortalUI.getInitials(user.companyName || user.name || "EM");

    nameInput.value = user.name || "";
    emailInput.value = user.email || "";
    titleInput.value = user.title || "";
    companyTitleInput.value = user.companyName || "";
    locationInput.value = user.location || "";
    phoneInput.value = user.phone || "";
    websiteInput.value = user.website || "";
    bioInput.value = user.bio || "";

    renderEmployerProfileHero(user);
    renderEmployerChecklist(user);
  }

  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submittingProfile || !currentUser) return;

    const values = {
      name: nameInput.value.trim(),
      email: emailInput.value.trim().toLowerCase(),
      title: titleInput.value.trim(),
      companyName: companyTitleInput.value.trim(),
      location: locationInput.value.trim(),
      phone: phoneInput.value.trim(),
      website: websiteInput.value.trim(),
      bio: bioInput.value.trim()
    };

    if (!values.name || !values.email) {
      toast("Contact name and email are required.", "error");
      return;
    }
    if (values.website && !/^https?:\/\/\S+$/i.test(values.website)) {
      toast("Website must be a valid URL starting with http:// or https://.", "error");
      return;
    }

    const previousDefaultCompany = currentUser.companyName || currentUser.name || "";

    submittingProfile = true;
    JobPortalUI.setButtonBusy(profileSubmitBtn, true, "Updating...");
    try {
      const data = await JobPortalAPI.updateProfile(values);
      currentUser = data.user;
      const newDefaultCompany = currentUser.companyName || currentUser.name || "";
      if (
        !editingJobId &&
        (!companyName.value.trim() || companyName.value.trim() === previousDefaultCompany.trim())
      ) {
        companyName.value = newDefaultCompany;
      }
      renderProfile(currentUser);
      updateJobPreview();
      toast(data.message || "Profile updated successfully.", "success");
    } catch (error) {
      toast(error.message || "Unable to update profile.", "error");
    } finally {
      submittingProfile = false;
      JobPortalUI.setButtonBusy(profileSubmitBtn, false);
    }
  });

  /* ---------------- Overview ---------------- */

  const EMPLOYER_STAT_ICONS = {
    jobs: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>',
    open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h5l2 2h11v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 11h18"/></svg>',
    closed: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    expired: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    applications:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    review: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    interview:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>',
    hired: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>'
  };

  function getEmployerPipelineStages(stats) {
    const source = stats || {};
    const byStatus = source.byStatus || {};
    return [
      { status: "Applied", label: "Applied", cls: "pipeline-applied", count: byStatus.Applied ?? 0 },
      {
        status: "Under Review",
        label: "Under review",
        cls: "pipeline-under-review",
        count: source.underReview ?? byStatus["Under Review"] ?? 0
      },
      {
        status: "Shortlisted",
        label: "Shortlisted",
        cls: "pipeline-shortlisted",
        count: source.shortlisted ?? byStatus.Shortlisted ?? 0
      },
      {
        status: "Interview Scheduled",
        label: "Interviews",
        cls: "pipeline-interview",
        count: source.interviews ?? byStatus["Interview Scheduled"] ?? 0
      },
      {
        status: "Selected",
        label: "Selected",
        cls: "pipeline-hired",
        count: source.selected ?? (byStatus.Selected ?? 0) + (byStatus.Hired ?? 0)
      },
      { status: "Rejected", label: "Rejected", cls: "pipeline-rejected", count: byStatus.Rejected ?? 0 }
    ];
  }

  function renderEmployerPipelineAndTabs() {
    const stats = latestEmployerStats || {};

    if (employerPipeline) {
      employerPipeline.innerHTML = getEmployerPipelineStages(stats)
        .map(
          (item) => `
            <button type="button" class="pipeline-card ${item.cls}" data-status="${esc(item.status)}">
              <span class="pipeline-label">${esc(item.label)}</span>
              <span class="pipeline-count">${esc(item.count)}</span>
            </button>`
        )
        .join("");
    }

    if (employerStatusTabs) {
      const total = Number(stats.totalApplications) || 0;
      const pipeline = getEmployerPipelineStages(stats);
      const tabs = [
        { status: "", label: "All", count: total },
        ...pipeline.map((item) => ({ status: item.status, label: item.label, count: item.count }))
      ];
      employerStatusTabs.innerHTML = tabs
        .map((tab) => {
          const active = applicationsState.status === tab.status;
          return `
            <button type="button" class="status-tab${active ? " active" : ""}" role="tab" aria-selected="${active}" data-status="${esc(tab.status)}">
              ${esc(tab.label)} <span class="status-tab-count">${esc(tab.count)}</span>
            </button>`;
        })
        .join("");
    }
  }

  function renderEmployerWelcome(data) {
    if (!employerWelcomeBanner || !currentUser) return;
    const stats = data.stats || {};
    const firstName = String(currentUser.name || "there").trim().split(/\s+/)[0] || "there";
    const company = currentUser.companyName || currentUser.name || "Your company";
    const totalJobs = Number(stats.totalJobs) || 0;
    const openJobs = Number(stats.openJobs) || 0;
    const totalApplications = Number(stats.totalApplications) || 0;
    const underReview = Number(stats.underReview) || 0;
    const interviews = Number(stats.interviews) || 0;

    let message;
    if (!totalJobs) {
      message = "Post your first role to start building your hiring pipeline.";
    } else if (!totalApplications) {
      message = `${openJobs} open role${openJobs === 1 ? " is" : "s are"} live. Share your job posts to start receiving applications.`;
    } else {
      message = `${totalApplications} application${totalApplications === 1 ? "" : "s"} received so far, with ${underReview} awaiting review and ${interviews} interview${interviews === 1 ? "" : "s"} scheduled.`;
    }

    employerWelcomeBanner.innerHTML = `
      <div class="welcome-copy">
        <p class="eyebrow">Employer workspace</p>
        <h2>${esc(company)} hiring hub</h2>
        <p>Welcome back, ${esc(firstName)}. ${esc(message)}</p>
        <div class="welcome-highlights">
          <span class="welcome-highlight"><strong>${esc(openJobs)}</strong> open roles</span>
          <span class="welcome-highlight"><strong>${esc(totalApplications)}</strong> applicants</span>
          <span class="welcome-highlight"><strong>${esc(interviews)}</strong> interviews</span>
        </div>
      </div>
      <div class="employer-welcome-actions">
        <button type="button" class="primary-btn" data-goto="post-job">+ Post a job</button>
        <button type="button" class="secondary-btn" data-goto="applications">Review applicants</button>
      </div>`;
  }

  function renderOverview(data) {
    latestEmployerStats = data.stats || {};
    renderEmployerWelcome(data);

    const stats = latestEmployerStats;
    const cards = [
      { label: "Posted jobs", value: stats.totalJobs, sub: "All roles created", icon: EMPLOYER_STAT_ICONS.jobs, accent: "slate" },
      { label: "Open jobs", value: stats.openJobs, sub: "Accepting applications", icon: EMPLOYER_STAT_ICONS.open, accent: "green" },
      { label: "Closed jobs", value: stats.closedJobs, sub: "Manually closed", icon: EMPLOYER_STAT_ICONS.closed, accent: "red" },
      { label: "Expired jobs", value: stats.expiredJobs, sub: "Past the deadline", icon: EMPLOYER_STAT_ICONS.expired, accent: "amber" },
      { label: "Applications", value: stats.totalApplications, sub: "Total received", icon: EMPLOYER_STAT_ICONS.applications, accent: "blue" },
      { label: "Under review", value: stats.underReview, sub: "Awaiting decision", icon: EMPLOYER_STAT_ICONS.review, accent: "amber" },
      { label: "Interviews", value: stats.interviews, sub: "Scheduled conversations", icon: EMPLOYER_STAT_ICONS.interview, accent: "purple" },
      { label: "Selected", value: stats.selected, sub: "Successful offers", icon: EMPLOYER_STAT_ICONS.hired, accent: "green" }
    ];

    overviewStats.innerHTML = cards
      .map(
        (item) => `
          <div class="stat-card enhanced employer-stat-card stat-accent-${item.accent}">
            <div class="stat-card-top">
              <h3>${esc(item.label)}</h3>
              <span class="stat-icon">${item.icon}</span>
            </div>
            <p>${esc(item.value ?? 0)}</p>
            <span class="stat-sub">${esc(item.sub)}</span>
          </div>`
      )
      .join("");

    renderEmployerPipelineAndTabs();

    const recent = data.recentApplications || [];
    recentApplicationsById.clear();
    recent.forEach((item) => {
      if (item && item.id) recentApplicationsById.set(String(item.id), item);
    });

    if (!recent.length) {
      recentApplicants.className = "stack-list empty-state employer-empty-state";
      recentApplicants.innerHTML = `
        <div class="empty-state-card">
          <span class="empty-state-icon" aria-hidden="true">${EMPLOYER_STAT_ICONS.applications}</span>
          <strong>No applications yet</strong>
          <p>Post a job and share it with candidates to start receiving applications.</p>
          <button type="button" class="primary-btn" data-goto="post-job">Post a job</button>
        </div>`;
      return;
    }

    recentApplicants.className = "activity-timeline employer-activity-timeline";
    recentApplicants.innerHTML = recent
      .map((item) => {
        const applicant = item.applicant || {};
        const job = item.job || {};
        const name = applicant.name || "Applicant";
        return `
          <div class="activity-item">
            <span class="activity-dot" aria-hidden="true"></span>
            <div class="activity-body employer-activity-body">
              <div class="activity-applicant">
                <span class="applicant-avatar" aria-hidden="true">${esc(JobPortalUI.getInitials(name))}</span>
                <div class="activity-applicant-copy">
                  <strong>${esc(name)}</strong>
                  <p>${esc(job.title || "Role")} &middot; ${esc(applicant.title || "Applicant")}</p>
                  ${
                    item.appliedAt
                      ? `<p class="activity-date">Applied ${esc(JobPortalUI.formatDate(item.appliedAt))}</p>`
                      : ""
                  }
                </div>
              </div>
              <div class="activity-meta">
                <span class="${JobPortalUI.statusClass(item.status)}">${esc(item.status)}</span>
                <button type="button" class="link-btn" data-action="view-recent-applicant" data-application-id="${esc(item.id)}">View profile</button>
              </div>
            </div>
          </div>`;
      })
      .join("");
  }

  function goToApplicationsWithStatus(status, { resetJob = false } = {}) {
    const next = status && APPLICATION_STATUSES.includes(status) ? status : "";
    applicationsState.status = next;
    applicationsState.page = 1;
    if (resetJob) {
      applicationsState.job = "";
      if (applicationJobFilter) applicationJobFilter.value = "";
    }
    if (applicationStatusFilter) applicationStatusFilter.value = next;
    renderEmployerPipelineAndTabs();
    activateSection("applications");
    loadApplications(1);
  }

  if (employerPipeline) {
    employerPipeline.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-status]");
      if (!button) return;
      goToApplicationsWithStatus(button.dataset.status, { resetJob: true });
    });
  }

  if (employerStatusTabs) {
    employerStatusTabs.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-status]");
      if (!button) return;
      goToApplicationsWithStatus(button.dataset.status);
    });
  }

  recentApplicants.addEventListener("click", (event) => {
    const button = event.target.closest('button[data-action="view-recent-applicant"]');
    if (!button) return;
    openApplicantModal(button.dataset.applicationId, button);
  });

  async function loadOverview() {
    try {
      const data = await JobPortalAPI.getEmployerDashboard();
      renderOverview(data);
    } catch (error) {
      toast(error.message || "Unable to load the dashboard overview.", "error");
    }
  }

  /* ---------------- Job form (create / edit) ---------------- */

  function rangeText(pagination, count) {
    const from = (pagination.page - 1) * pagination.limit + 1;
    const to = from + count - 1;
    return `Showing ${from}\u2013${to} of ${pagination.total}`;
  }

  function toDateInputValue(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function updateJobPreview() {
    if (!jobPreviewTitle) return;

    const title = jobTitle.value.trim();
    const company = companyName.value.trim();
    const location = jobLocation.value.trim();
    const type = jobType.value.trim();
    const category = jobCategory.value;
    const salary = jobSalary.value.trim();
    const deadline = jobDeadline.value;
    const description = jobDescription.value.trim();
    const requirements = jobRequirements.value.trim();
    const skills = jobSkills.value
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);

    jobPreviewAvatar.textContent = JobPortalUI.getInitials(company || "Job");
    jobPreviewTitle.textContent = title || "Job title";
    jobPreviewCompany.textContent = company || "Company name";
    jobPreviewType.textContent = type || "Job type";
    jobPreviewSalary.textContent = salary || "Salary not shared";
    jobPreviewCategory.textContent = category || "Category";
    jobPreviewLocation.textContent = location || "Location";
    jobPreviewDeadline.textContent = deadline
      ? `Apply by: ${JobPortalUI.formatDate(deadline)}`
      : "Open until filled";
    jobPreviewDescription.textContent = description || "Add a description to see a preview.";
    jobPreviewRequirements.textContent = requirements || "Add requirements to see a preview.";
    jobPreviewSkills.innerHTML = skills.length
      ? `<span class="profile-section-label">Skills</span><div class="skill-chips">${skills
          .map((skill) => `<span class="skill-chip">${esc(skill)}</span>`)
          .join("")}</div>`
      : "";
  }

  function resetJobForm() {
    jobForm.reset();
    editingJobId = null;
    jobFormHeading.textContent = "Create a new job post";
    jobSubmitBtn.textContent = "Post Job";
    cancelEditBtn.hidden = true;
    if (currentUser) companyName.value = currentUser.companyName || currentUser.name || "";
    updateJobPreview();
  }

  function startEditingJob(jobId) {
    const job = postedJobsById.get(String(jobId));
    if (!job) {
      toast("That job is no longer available. Refresh the list and try again.", "error");
      return;
    }

    editingJobId = job.id;
    jobTitle.value = job.title || "";
    companyName.value = job.companyName || currentUser.companyName || currentUser.name || "";
    jobLocation.value = job.location || "";
    jobType.value = job.type || "";
    jobCategory.value = JOB_CATEGORIES.includes(job.category) ? job.category : "";
    jobExperienceLevel.value = JOB_EXPERIENCE_LEVELS.includes(job.experienceLevel)
      ? job.experienceLevel
      : "";
    jobSalary.value = job.salary || "";
    jobDeadline.value = toDateInputValue(job.deadline);
    jobDescription.value = job.description || "";
    jobRequirements.value = job.requirements || "";
    jobSkills.value = Array.isArray(job.skills) ? job.skills.join(", ") : "";

    jobFormHeading.textContent = "Edit job post";
    jobSubmitBtn.textContent = "Update Job";
    cancelEditBtn.hidden = false;
    updateJobPreview();
    activateSection("post-job");
  }

  [
    jobTitle,
    companyName,
    jobLocation,
    jobType,
    jobCategory,
    jobExperienceLevel,
    jobSalary,
    jobDeadline,
    jobDescription,
    jobRequirements,
    jobSkills
  ].forEach((field) => {
    field.addEventListener("input", updateJobPreview);
    field.addEventListener("change", updateJobPreview);
  });

  cancelEditBtn.addEventListener("click", () => {
    resetJobForm();
  });

  jobForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submittingJob) return;

    const isEditing = Boolean(editingJobId);
    const values = {
      title: jobTitle.value.trim(),
      companyName: companyName.value.trim(),
      location: jobLocation.value.trim(),
      type: jobType.value.trim(),
      category: jobCategory.value,
      experienceLevel: jobExperienceLevel.value,
      salary: jobSalary.value.trim(),
      description: jobDescription.value.trim(),
      requirements: jobRequirements.value.trim()
    };

    const deadline = jobDeadline.value;
    if (deadline) values.deadline = deadline;

    const skills = jobSkills.value.trim();
    if (skills) values.skills = skills;

    submittingJob = true;
    JobPortalUI.setButtonBusy(jobSubmitBtn, true, isEditing ? "Saving..." : "Posting...");

    let success = false;
    try {
      const data = isEditing
        ? await JobPortalAPI.updateJob(editingJobId, values)
        : await JobPortalAPI.createJob(values);
      toast(
        data.message || (isEditing ? "Job updated successfully." : "Job posted successfully."),
        "success"
      );
      success = true;
    } catch (error) {
      toast(error.message || "Unable to save the job post.", "error");
    } finally {
      submittingJob = false;
      JobPortalUI.setButtonBusy(jobSubmitBtn, false);
    }

    if (!success) return;

    resetJobForm();
    activateSection("posted-jobs");
    await Promise.allSettled([loadPostedJobs(1), loadJobFilterOptions(), loadOverview()]);
  });

  /* ---------------- Posted jobs ---------------- */

  function renderPostedJobFilterChips() {
    if (!postedJobsFilterChips) return;
    const chips = [];
    if (postedJobsState.q) {
      chips.push({ key: "q", label: `Search: "${postedJobsState.q}"` });
    }
    if (postedJobsState.status && postedJobsState.status !== "all") {
      const statusLabel = postedJobsState.status.charAt(0).toUpperCase() + postedJobsState.status.slice(1);
      chips.push({ key: "status", label: `Status: ${statusLabel}` });
    }
    if (postedJobsState.sort === "oldest") {
      chips.push({ key: "sort", label: "Sort: Oldest first" });
    }

    if (!chips.length) {
      postedJobsFilterChips.innerHTML = "";
      return;
    }

    postedJobsFilterChips.innerHTML = `
      <span class="filter-chips-label">Active filters</span>
      ${chips
        .map(
          (chip) => `
            <button type="button" class="filter-chip" data-clear="${esc(chip.key)}">
              ${esc(chip.label)} <span aria-hidden="true">&times;</span>
            </button>`
        )
        .join("")}
      <button type="button" class="filter-chip filter-chip-clear" data-clear="all">Clear all</button>`;
  }

  function applyPostedJobFilters() {
    postedJobsState.q = employerJobSearch.value.trim();
    postedJobsState.status = employerJobStatus.value || "all";
    postedJobsState.sort = employerJobSort.value === "oldest" ? "oldest" : "newest";
    postedJobsState.page = 1;
    loadPostedJobs(1);
  }

  employerJobsApplyBtn.addEventListener("click", applyPostedJobFilters);
  employerJobsResetBtn.addEventListener("click", () => {
    employerJobSearch.value = "";
    employerJobStatus.value = "all";
    employerJobSort.value = "newest";
    applyPostedJobFilters();
  });
  employerJobSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyPostedJobFilters();
    }
  });
  employerJobStatus.addEventListener("change", applyPostedJobFilters);
  employerJobSort.addEventListener("change", applyPostedJobFilters);

  if (postedJobsFilterChips) {
    postedJobsFilterChips.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-clear]");
      if (!button) return;
      const key = button.dataset.clear;
      if (key === "q" || key === "all") employerJobSearch.value = "";
      if (key === "status" || key === "all") employerJobStatus.value = "all";
      if (key === "sort" || key === "all") employerJobSort.value = "newest";
      applyPostedJobFilters();
    });
  }

  async function loadPostedJobs(page = postedJobsState.page) {
    postedJobsState.page = Math.max(1, Number(page) || 1);
    renderPostedJobFilterChips();
    postedJobsList.innerHTML = JobPortalUI.skeletonCards(3);
    postedJobsSummary.textContent = "Loading job posts...";

    try {
      const params = {
        page: postedJobsState.page,
        limit: JOB_PAGE_LIMIT,
        sort: postedJobsState.sort
      };
      if (postedJobsState.q) params.q = postedJobsState.q;
      if (postedJobsState.status && postedJobsState.status !== "all") {
        params.status = postedJobsState.status;
      }

      const data = await JobPortalAPI.getEmployerJobs(params);
      const jobs = data.jobs || [];
      const pagination = data.pagination;

      postedJobsById.clear();
      jobs.forEach((job) => postedJobsById.set(String(job.id), job));

      if (!jobs.length && postedJobsState.page > 1 && pagination && pagination.total > 0) {
        postedJobsState.page = Math.max(1, pagination.totalPages);
        return loadPostedJobs(postedJobsState.page);
      }

      if (!jobs.length) {
        const filtered =
          Boolean(postedJobsState.q) ||
          (postedJobsState.status && postedJobsState.status !== "all");
        postedJobsSummary.textContent = "";
        postedJobsList.innerHTML = `
          <div class="empty-state card-span employer-empty-state">
            <div class="empty-state-card">
              <span class="empty-state-icon" aria-hidden="true">${EMPLOYER_STAT_ICONS.jobs}</span>
              <strong>${filtered ? "No job posts match these filters" : "No jobs posted yet"}</strong>
              <p>${
                filtered
                  ? "Try adjusting or clearing your search and filters."
                  : "Create your first job post to start receiving applications."
              }</p>
              ${
                filtered
                  ? '<button type="button" class="secondary-btn" data-action="clear-job-filters">Clear filters</button>'
                  : '<button type="button" class="primary-btn" data-goto="post-job">Post a job</button>'
              }
            </div>
          </div>`;
        JobPortalUI.renderPagination(postedJobsPagination, null, () => {});
        return;
      }

      postedJobsSummary.textContent = `${rangeText(pagination, jobs.length)} job post${
        pagination.total === 1 ? "" : "s"
      }`;
      postedJobsList.innerHTML = jobs
        .map((job) => JobPortalUI.renderJobCard(job, { mode: "employer" }))
        .join("");
      JobPortalUI.renderPagination(postedJobsPagination, pagination, (nextPage) =>
        loadPostedJobs(nextPage)
      );
    } catch (error) {
      postedJobsById.clear();
      postedJobsSummary.textContent = "";
      postedJobsList.innerHTML = `
        <div class="empty-state card-span employer-empty-state">
          <div class="empty-state-card">
            <strong>Unable to load job posts</strong>
            <p>${esc(error.message || "Unable to load your job posts right now.")}</p>
          </div>
        </div>`;
      JobPortalUI.renderPagination(postedJobsPagination, null, () => {});
      toast(error.message || "Unable to load your job posts right now.", "error");
    }
  }

  async function toggleJobStatus(button, jobId, nextStatus) {
    JobPortalUI.setButtonBusy(button, true, "Updating...");
    try {
      const data = await JobPortalAPI.updateJob(jobId, { status: nextStatus });
      toast(data.message || `Job marked as ${nextStatus}.`, "success");
      await Promise.allSettled([
        loadPostedJobs(postedJobsState.page),
        loadJobFilterOptions(),
        loadOverview()
      ]);
    } catch (error) {
      JobPortalUI.setButtonBusy(button, false);
      toast(error.message || "Unable to update job status.", "error");
      if (nextStatus === "Open" && /deadline/i.test(error.message || "")) {
        startEditingJob(jobId);
        toast("Update the deadline to a future date and save to reopen this job.", "info");
      }
    }
  }

  async function deleteJobPost(button, jobId) {
    const job = postedJobsById.get(String(jobId));
    const title = job ? job.title : "this job";
    if (
      !window.confirm(
        `Delete "${title}"? This also removes its applications, saved entries, and related notifications.`
      )
    ) {
      return;
    }

    JobPortalUI.setButtonBusy(button, true, "Deleting...");
    try {
      const data = await JobPortalAPI.deleteJob(jobId);
      toast(data.message || "Job deleted successfully.", "success");
      if (editingJobId === jobId) resetJobForm();
      if (applicationsState.job === jobId) {
        applicationsState.job = "";
        applicationsState.page = 1;
      }
      await Promise.allSettled([
        loadPostedJobs(postedJobsState.page),
        loadJobFilterOptions(),
        loadOverview(),
        loadApplications(applicationsState.page)
      ]);
    } catch (error) {
      JobPortalUI.setButtonBusy(button, false);
      toast(error.message || "Unable to delete the job post.", "error");
    }
  }

  postedJobsList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;

    const action = button.dataset.action;
    const jobId = button.dataset.jobId;

    if (action === "edit-job") {
      startEditingJob(jobId);
    } else if (action === "toggle-job") {
      await toggleJobStatus(button, jobId, button.dataset.nextStatus);
    } else if (action === "delete-job") {
      await deleteJobPost(button, jobId);
    } else if (action === "clear-job-filters") {
      employerJobSearch.value = "";
      employerJobStatus.value = "all";
      employerJobSort.value = "newest";
      applyPostedJobFilters();
    }
  });

  /* ---------------- Applications ---------------- */

  async function loadJobFilterOptions() {
    try {
      const data = await JobPortalAPI.getEmployerJobs({ limit: 50, sort: "newest" });
      const current = applicationJobFilter.value;
      const options = (data.jobs || [])
        .map((job) => `<option value="${esc(job.id)}">${esc(job.title)}</option>`)
        .join("");
      applicationJobFilter.innerHTML = `<option value="">All jobs</option>${options}`;

      const stillExists = Array.from(applicationJobFilter.options).some(
        (option) => option.value === current
      );
      if (current && stillExists) {
        applicationJobFilter.value = current;
      } else {
        applicationJobFilter.value = "";
        if (applicationsState.job) {
          applicationsState.job = "";
          applicationsState.page = 1;
        }
      }
    } catch (error) {
      // Keep the existing filter options if this auxiliary request fails.
    }
  }

  function resetApplicationFilters() {
    applicationsState.job = "";
    applicationsState.status = "";
    applicationsState.page = 1;
    applicationJobFilter.value = "";
    applicationStatusFilter.value = "";
    renderEmployerPipelineAndTabs();
    loadApplications(1);
  }

  applicationJobFilter.addEventListener("change", () => {
    applicationsState.job = applicationJobFilter.value;
    applicationsState.page = 1;
    loadApplications(1);
  });

  applicationStatusFilter.addEventListener("change", () => {
    applicationsState.status = applicationStatusFilter.value;
    applicationsState.page = 1;
    renderEmployerPipelineAndTabs();
    loadApplications(1);
  });

  if (clearApplicationFiltersBtn) {
    clearApplicationFiltersBtn.addEventListener("click", resetApplicationFilters);
  }

  async function loadApplications(page = applicationsState.page) {
    applicationsState.page = Math.max(1, Number(page) || 1);
    const params = { page: applicationsState.page, limit: APPLICATION_PAGE_LIMIT };
    if (applicationsState.job) params.job = applicationsState.job;
    if (applicationsState.status) params.status = applicationsState.status;

    applicationsSummary.textContent = "Loading applications...";
    applicationsTable.innerHTML = `
      <tr>
        <td colspan="5" class="empty-cell">Loading applications...</td>
      </tr>`;
    JobPortalUI.renderPagination(applicationsTablePagination, null, () => {});

    try {
      const data = await JobPortalAPI.getEmployerApplications(params);
      const applications = data.applications || [];
      const pagination = data.pagination;

      applicationsById.clear();
      applications.forEach((item) => applicationsById.set(String(item.id), item));

      if (!applications.length && applicationsState.page > 1 && pagination && pagination.total > 0) {
        applicationsState.page = Math.max(1, pagination.totalPages);
        return loadApplications(applicationsState.page);
      }

      if (!applications.length) {
        const filtered = Boolean(applicationsState.job || applicationsState.status);
        applicationsSummary.textContent = "";
        applicationsTable.innerHTML = `
          <tr>
            <td colspan="5" class="empty-cell">
              <div class="table-empty-state">
                <span class="empty-state-icon" aria-hidden="true">${EMPLOYER_STAT_ICONS.applications}</span>
                <strong>${filtered ? "No applications match these filters" : "No applications yet"}</strong>
                <p>${
                  filtered
                    ? "Try a different job or status filter."
                    : "Once candidates apply to your jobs, they will appear here."
                }</p>
                ${
                  filtered
                    ? '<button type="button" class="secondary-btn" data-action="clear-application-filters">Clear filters</button>'
                    : ""
                }
              </div>
            </td>
          </tr>`;
        JobPortalUI.renderPagination(applicationsTablePagination, null, () => {});
        return;
      }

      applicationsSummary.textContent = `${rangeText(pagination, applications.length)} application${
        pagination.total === 1 ? "" : "s"
      }`;

      applicationsTable.innerHTML = applications
        .map((item) => {
          const applicant = item.applicant || {};
          const job = item.job || {};
          const name = applicant.name || "Applicant";
          return `
            <tr>
              <td class="applicant-cell">
                <div class="applicant-cell-inner">
                  <span class="applicant-avatar" aria-hidden="true">${esc(JobPortalUI.getInitials(name))}</span>
                  <div class="applicant-details">
                    <strong>${esc(name)}</strong>
                    <span>${esc(applicant.email || "")}</span>
                    <button type="button" class="link-btn" data-action="view-applicant" data-application-id="${esc(item.id)}">View profile</button>
                  </div>
                </div>
              </td>
              <td class="job-cell">
                <strong>${esc(job.title || "Role")}</strong>
                ${job.location ? `<span>${esc(job.location)}</span>` : ""}
              </td>
              <td>${esc(JobPortalUI.formatDate(item.appliedAt))}</td>
              <td><span class="${JobPortalUI.statusClass(item.status)}">${esc(item.status)}</span></td>
              <td>
                <select class="status-select" data-application-id="${esc(item.id)}" data-previous="${esc(item.status)}" aria-label="Update status for ${esc(name)}">
                  ${(APPLICATION_STATUSES.includes(item.status)
                    ? APPLICATION_STATUSES
                    : [...APPLICATION_STATUSES, item.status]
                  )
                    .map(
                      (status) =>
                        `<option value="${esc(status)}" ${status === item.status ? "selected" : ""}>${esc(status)}</option>`
                    )
                    .join("")}
                </select>
              </td>
            </tr>`;
        })
        .join("");

      JobPortalUI.renderPagination(applicationsTablePagination, pagination, (nextPage) =>
        loadApplications(nextPage)
      );
    } catch (error) {
      applicationsById.clear();
      applicationsSummary.textContent = "";
      applicationsTable.innerHTML = `
        <tr>
          <td colspan="5" class="empty-cell">
            <div class="table-empty-state">
              <strong>Unable to load applications</strong>
              <p>${esc(error.message || "Unable to load applications.")}</p>
            </div>
          </td>
        </tr>`;
      JobPortalUI.renderPagination(applicationsTablePagination, null, () => {});
      toast(error.message || "Unable to load applications.", "error");
    }
  }

  applicationsTable.addEventListener("click", (event) => {
    const clearButton = event.target.closest('button[data-action="clear-application-filters"]');
    if (clearButton) {
      resetApplicationFilters();
      return;
    }
    const button = event.target.closest('button[data-action="view-applicant"]');
    if (!button) return;
    openApplicantModal(button.dataset.applicationId, button);
  });

  applicationsTable.addEventListener("change", async (event) => {
    const select = event.target.closest("select.status-select");
    if (!select || select.disabled) return;

    const applicationId = select.dataset.applicationId;
    const nextStatus = select.value;
    const previous = select.dataset.previous || "";
    if (nextStatus === previous) return;

    select.disabled = true;
    try {
      const data = await JobPortalAPI.updateApplicationStatus(applicationId, nextStatus);
      toast(data.message || "Application status updated successfully.", "success");
      await Promise.allSettled([loadApplications(applicationsState.page), loadOverview()]);
    } catch (error) {
      select.value = previous;
      select.disabled = false;
      toast(error.message || "Unable to update application status.", "error");
    }
  });

  /* ---------------- Applicant profile modal ---------------- */

  function closeApplicantModal() {
    if (!modalOpen) return;
    modalOpen = false;
    modalRequestToken += 1;
    applicantModal.hidden = true;
    document.body.classList.remove("modal-open");
    if (modalTrigger && typeof modalTrigger.focus === "function") {
      modalTrigger.focus();
    }
    modalTrigger = null;
  }

  function renderApplicantModal(profile, application, note) {
    const fields = [
      ["Email", profile.email],
      ["Phone", profile.phone || "Not provided"],
      ["Location", profile.location || "Not provided"],
      ["Current role", profile.title || "Not provided"],
      ["Experience", profile.experience || "Not provided"],
      ["Applied for", application.job ? application.job.title : "Job removed"],
      ["Applied on", JobPortalUI.formatDateTime(application.appliedAt) || "Not available"]
    ];

    const skillsList = Array.isArray(profile.skills)
      ? profile.skills.map((skill) => String(skill).trim()).filter(Boolean)
      : [];
    const timeline = Array.isArray(application.timeline) ? application.timeline : [];
    const resume = profile.resume;
    const initials = JobPortalUI.getInitials(profile.name || "Applicant");

    applicantModalTitle.textContent = profile.name || "Applicant";
    applicantModalSubtitle.textContent = application.job ? `Applied for ${application.job.title}` : "";

    applicantModalBody.innerHTML = `
      ${note ? `<p class="modal-subtitle modal-note">${esc(note)}</p>` : ""}
      <div class="applicant-modal-hero">
        <span class="applicant-avatar large" aria-hidden="true">${esc(initials)}</span>
        <div class="applicant-modal-summary">
          <strong>${esc(profile.name || "Applicant")}</strong>
          <p>${esc(profile.title || "Applicant")}${
            profile.location ? ` &middot; ${esc(profile.location)}` : ""
          }</p>
        </div>
        <span class="${JobPortalUI.statusClass(application.status)}">${esc(application.status)}</span>
      </div>
      <div class="modal-grid applicant-detail-grid">
        ${fields
          .map(
            ([label, value]) =>
              `<div class="modal-field"><strong>${esc(label)}</strong>${esc(value || "Not provided")}</div>`
          )
          .join("")}
      </div>
      <div class="modal-block">
        <h4>Skills</h4>
        ${
          skillsList.length
            ? `<div class="skill-chips modal-skill-chips">${skillsList
                .map((skill) => `<span class="skill-chip">${esc(skill)}</span>`)
                .join("")}</div>`
            : "<p>No skills listed.</p>"
        }
      </div>
      <div class="modal-block">
        <h4>About</h4>
        <p>${esc(profile.bio || "No summary added.")}</p>
      </div>
      <div class="modal-block resume-block">
        <h4>Resume</h4>
        ${
          resume
            ? `<div class="modal-resume-card">
                 <span class="modal-resume-icon" aria-hidden="true">
                   <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/></svg>
                 </span>
                 <div class="modal-resume-details">
                   <strong>${esc(resume.originalName || "resume")}</strong>
                   <span>${
                     resume.size ? `${Math.max(1, Math.round(resume.size / 1024))} KB &middot; ` : ""
                   }Ready to view</span>
                 </div>
                 <button type="button" class="primary-btn" data-action="open-applicant-resume" data-user-id="${esc(
                   profile.id
                 )}" data-file-name="${esc(resume.originalName || "resume")}">View Resume</button>
               </div>`
            : "<p>No resume uploaded.</p>"
        }
      </div>
      ${
        timeline.length
          ? `<div class="modal-block timeline-block">
               <h4>Application timeline</h4>
               <div class="modal-timeline">
                 ${timeline
                   .map(
                     (entry) => `
                       <div class="modal-timeline-item">
                         <span class="modal-timeline-dot" aria-hidden="true"></span>
                         <div class="modal-timeline-copy">
                           <span class="${JobPortalUI.statusClass(entry.status)}">${esc(entry.status)}</span>
                           <span class="modal-timeline-date">${esc(JobPortalUI.formatDateTime(entry.changedAt))}${
                             entry.note ? ` &middot; ${esc(entry.note)}` : ""
                           }</span>
                         </div>
                       </div>`
                   )
                   .join("")}
               </div>
             </div>`
          : ""
      }
    `;
  }

  function openApplicantModal(applicationId, trigger) {
    const application =
      applicationsById.get(String(applicationId)) || recentApplicationsById.get(String(applicationId));
    if (!application) {
      toast("Application not found. Refresh the list and try again.", "error");
      return;
    }

    const applicant = application.applicant || {};
    modalTrigger = trigger || null;
    modalOpen = true;
    const token = ++modalRequestToken;

    applicantModalTitle.textContent = applicant.name || "Applicant";
    applicantModalSubtitle.textContent = application.job
      ? `Applied for ${application.job.title}`
      : "";
    applicantModalBody.innerHTML = '<p class="modal-subtitle">Loading profile...</p>';
    applicantModal.hidden = false;
    document.body.classList.add("modal-open");
    applicantModalClose.focus();

    JobPortalAPI.getApplicantProfile(application.applicantId)
      .then((data) => {
        if (token !== modalRequestToken || !modalOpen) return;
        renderApplicantModal(data.user, application);
      })
      .catch((error) => {
        if (token !== modalRequestToken || !modalOpen) return;
        toast(error.message || "Unable to load the full applicant profile.", "error");
        renderApplicantModal(
          applicant,
          application,
          "Showing the profile details saved with this application."
        );
      });
  }

  applicantModalClose.addEventListener("click", closeApplicantModal);

  applicantModal.addEventListener("click", (event) => {
    if (event.target === applicantModal) closeApplicantModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modalOpen) closeApplicantModal();
  });

  applicantModalBody.addEventListener("click", async (event) => {
    const button = event.target.closest('[data-action="open-applicant-resume"]');
    if (!button || button.disabled) return;

    JobPortalUI.setButtonBusy(button, true, "Opening...");
    try {
      await JobPortalAPI.openResume(button.dataset.userId, button.dataset.fileName || "resume");
    } catch (error) {
      toast(error.message || "Unable to open the resume.", "error");
    } finally {
      JobPortalUI.setButtonBusy(button, false);
    }
  });

  /* ---------------- Initialisation ---------------- */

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

    if (user.role !== "employer") {
      window.location.replace(user.role === "admin" ? "admin-dashboard.html" : "Applicant-dashboard.html");
      return;
    }

    currentUser = user;
    renderProfile(currentUser);
    companyName.value = currentUser.companyName || currentUser.name || "";
    updateJobPreview();
    activateSection(window.location.hash ? window.location.hash.slice(1) : "overview");

    await Promise.allSettled([
      loadOverview(),
      loadPostedJobs(1),
      loadJobFilterOptions().then(() => loadApplications(1)),
      notificationsPanel.load(1)
    ]);
  }

  init();
})();
