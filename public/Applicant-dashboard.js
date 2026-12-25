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
  const applicantWelcomeBanner = document.getElementById("applicantWelcomeBanner");
  const applicantPipeline = document.getElementById("applicantPipeline");
  const recentApplications = document.getElementById("recentApplications");
  const openJobsCount = document.getElementById("openJobsCount");

  const applicantJobsFilters = document.getElementById("applicantJobsFilters");
  const applicantJobsFilterChips = document.getElementById("applicantJobsFilterChips");
  const openJobsList = document.getElementById("openJobsList");
  const openJobsSummary = document.getElementById("openJobsSummary");
  const openJobsPagination = document.getElementById("openJobsPagination");

  const recommendedList = document.getElementById("recommendedList");
  const recommendedSummary = document.getElementById("recommendedSummary");
  const recommendedPagination = document.getElementById("recommendedPagination");

  const savedJobsList = document.getElementById("savedJobsList");
  const savedJobsSummary = document.getElementById("savedJobsSummary");
  const savedJobsPagination = document.getElementById("savedJobsPagination");

  const applicationsTable = document.getElementById("applicationsTable");
  const applicationStatusFilter = document.getElementById("applicationStatusFilter");
  const applicationStatusTabs = document.getElementById("applicationStatusTabs");
  const applicationsSummary = document.getElementById("applicationsSummary");
  const applicationsPagination = document.getElementById("applicationsPagination");

  const notificationsList = document.getElementById("notificationsList");
  const notificationsPagination = document.getElementById("notificationsPagination");
  const markAllReadBtn = document.getElementById("markAllReadBtn");
  const unreadBadge = document.getElementById("unreadBadge");

  const profileForm = document.getElementById("profileForm");
  const profileSubmitBtn = document.getElementById("profileSubmitBtn");
  const nameInput = document.getElementById("name");
  const emailInput = document.getElementById("email");
  const titleInput = document.getElementById("title");
  const locationInput = document.getElementById("location");
  const phoneInput = document.getElementById("phone");
  const experienceInput = document.getElementById("experience");
  const skillsInput = document.getElementById("skills");
  const bioInput = document.getElementById("bio");
  const applicantProfileHero = document.getElementById("applicantProfileHero");
  const profileChecklist = document.getElementById("profileChecklist");

  const resumeFile = document.getElementById("resumeFile");
  const uploadResumeBtn = document.getElementById("uploadResumeBtn");
  const viewResumeBtn = document.getElementById("viewResumeBtn");
  const deleteResumeBtn = document.getElementById("deleteResumeBtn");
  const resumeStatus = document.getElementById("resumeStatus");

  /* ---------------- State ---------------- */

  let currentUser = null;
  const openJobsState = { page: 1, filters: { sort: "newest" } };
  const recommendedState = { page: 1 };
  const savedJobsState = { page: 1 };
  const applicationsState = { page: 1, status: "" };

  const notificationsPanel = JobPortalUI.createNotificationsPanel({
    list: notificationsList,
    pagination: notificationsPagination,
    badge: unreadBadge,
    markAllButton: markAllReadBtn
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

  logoutBtn.addEventListener("click", async () => {
    logoutBtn.disabled = true;
    await JobPortalAPI.logout();
    window.location.href = "login.html";
  });

  /* ---------------- Profile & resume ---------------- */

  function renderResume(user) {
    const resume = user.resume;
    if (!resume) {
      resumeStatus.textContent = "No resume uploaded yet.";
      resumeStatus.classList.remove("has-file");
      viewResumeBtn.hidden = true;
      deleteResumeBtn.hidden = true;
      return;
    }

    const sizeKb = resume.size ? `${Math.max(1, Math.round(resume.size / 1024))} KB` : "";
    const uploaded = resume.uploadedAt ? ` \u00b7 uploaded ${JobPortalUI.formatDate(resume.uploadedAt)}` : "";
    resumeStatus.textContent = `Current resume: ${resume.originalName || "resume"}${sizeKb ? ` (${sizeKb})` : ""}${uploaded}`;
    resumeStatus.classList.add("has-file");
    viewResumeBtn.hidden = false;
    deleteResumeBtn.hidden = false;
  }

  function getProfileChecklist(user) {
    const skills = Array.isArray(user.skills) ? user.skills : [];
    return [
      { label: "Resume uploaded", done: Boolean(user.resume), field: "resume" },
      { label: "Skills added", done: skills.length > 0, field: "skills" },
      { label: "Current role", done: Boolean(String(user.title || "").trim()), field: "title" },
      { label: "Location", done: Boolean(String(user.location || "").trim()), field: "location" },
      { label: "Phone number", done: Boolean(String(user.phone || "").trim()), field: "phone" },
      { label: "About section", done: Boolean(String(user.bio || "").trim()), field: "bio" }
    ];
  }

  const PROFILE_ICONS = {
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/></svg>',
    phone:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    user: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'
  };

  function renderProfileChecklist(user) {
    if (!profileChecklist) return;
    const items = getProfileChecklist(user);
    const doneCount = items.filter((item) => item.done).length;
    const percent = Math.round((doneCount / items.length) * 100);
    const level = Math.round(percent / 10);
    profileChecklist.innerHTML = `
      <div class="checklist-head">
        <div>
          <h3>Profile checklist</h3>
          <p class="form-hint">Complete these details to stand out to employers.</p>
        </div>
        <span class="checklist-score">${doneCount}/${items.length}</span>
      </div>
      <div class="checklist-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Profile checklist progress">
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

  function renderApplicantProfileHero(user) {
    if (!applicantProfileHero) return;
    const items = getProfileChecklist(user);
    const doneCount = items.filter((item) => item.done).length;
    const percent = Math.round((doneCount / items.length) * 100);
    const skills = Array.isArray(user.skills) ? user.skills : [];
    const name = user.name || "Your profile";
    const title = user.title || "Add your current role";
    const location = user.location || "Location not added yet";
    const phone = String(user.phone || "").trim();
    const email = user.email || "";

    applicantProfileHero.innerHTML = `
      <div class="profile-hero-cover">
        <span class="profile-cover-badge">Applicant profile</span>
      </div>
      <div class="profile-hero-main">
        <div class="profile-avatar-large" aria-hidden="true">${esc(JobPortalUI.getInitials(name))}</div>
        <h2>${esc(name)}</h2>
        <p class="profile-hero-role">${esc(title)}</p>
        <p class="profile-hero-location">${PROFILE_ICONS.pin}<span>${esc(location)}</span></p>
        <div class="profile-contact-list">
          ${email ? `<span class="profile-contact-item">${PROFILE_ICONS.mail}<span>${esc(email)}</span></span>` : ""}
          ${phone ? `<span class="profile-contact-item">${PROFILE_ICONS.phone}<span>${esc(phone)}</span></span>` : ""}
        </div>
        <div class="profile-hero-progress">
          <div class="profile-progress-head">
            <span>Profile strength</span>
            <strong>${percent}%</strong>
          </div>
          <div class="strength-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Profile strength">
            <span class="strength-fill strength-${doneCount}"></span>
          </div>
        </div>
        <div class="profile-hero-skills">
          <span class="profile-section-label">Skills preview</span>
          <div class="skill-chips">
            ${
              skills.length
                ? skills
                    .slice(0, 8)
                    .map((skill) => `<span class="skill-chip">${esc(skill)}</span>`)
                    .join("")
                : '<span class="cell-sub">Add skills so employers can find your strengths.</span>'
            }
          </div>
          ${skills.length > 8 ? `<span class="cell-sub">+${skills.length - 8} more skill${skills.length - 8 === 1 ? "" : "s"}</span>` : ""}
        </div>
        <div class="profile-hero-stats">
          <div><strong>${skills.length}</strong><span>Skills</span></div>
          <div><strong>${user.resume ? "Ready" : "Pending"}</strong><span>Resume</span></div>
          <div><strong>${percent}%</strong><span>Complete</span></div>
        </div>
      </div>`;
  }

  function renderWelcomeBanner(user) {
    if (!applicantWelcomeBanner) return;
    const items = getProfileChecklist(user);
    const doneCount = items.filter((item) => item.done).length;
    const percent = Math.round((doneCount / items.length) * 100);
    const missing = items.filter((item) => !item.done);
    const firstName = String(user.name || "there").trim().split(/\s+/)[0] || "there";

    const message = missing.length
      ? `Welcome back, ${firstName}! Add ${missing
          .slice(0, 2)
          .map((item) => item.label.toLowerCase())
          .join(" and ")}${missing.length > 2 ? " and more" : ""} to strengthen your profile.`
      : `Great work, ${firstName}! Your profile is complete and ready for employers.`;

    applicantWelcomeBanner.innerHTML = `
      <div class="welcome-copy">
        <p class="eyebrow">Applicant workspace</p>
        <h2>${doneCount === items.length ? "Your profile is 100% complete" : `You're ${percent}% ready for employers`}</h2>
        <p>${esc(message)}</p>
      </div>
      <div class="profile-strength">
        <div class="strength-head">
          <span>Profile completeness</span>
          <strong>${doneCount}/${items.length} completed</strong>
        </div>
        <div class="strength-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Profile completeness">
          <span class="strength-fill strength-${doneCount}"></span>
        </div>
        <div class="strength-items">
          ${items
            .map((item) =>
              item.done
                ? `<span class="strength-item done">\u2713 ${esc(item.label)}</span>`
                : `<button type="button" class="strength-item missing" data-focus="${esc(item.field)}">+ ${esc(item.label)}</button>`
            )
            .join("")}
        </div>
      </div>`;
  }

  function renderProfile(user, { fillForm = true } = {}) {
    menuName.textContent = user.name || "";
    menuRole.textContent = user.title || "Applicant";
    overviewHeading.textContent = `Welcome, ${user.name || "there"}`;
    profileBtn.textContent = JobPortalUI.getInitials(user.name || "AP");

    if (fillForm) {
      nameInput.value = user.name || "";
      emailInput.value = user.email || "";
      titleInput.value = user.title || "";
      locationInput.value = user.location || "";
      phoneInput.value = user.phone || "";
      experienceInput.value = user.experience || "";
      skillsInput.value = Array.isArray(user.skills) ? user.skills.join(", ") : user.skills || "";
      bioInput.value = user.bio || "";
    }

    renderResume(user);
    renderApplicantProfileHero(user);
    renderProfileChecklist(user);
    renderWelcomeBanner(user);
  }

  applicantWelcomeBanner.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-focus]");
    if (!button) return;
    activateSection("profile");
    const field = button.dataset.focus;
    if (field === "resume") {
      resumeStatus.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const target = document.getElementById(field);
    if (target) {
      target.focus();
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentUser) return;

    const values = {
      name: nameInput.value.trim(),
      email: emailInput.value.trim().toLowerCase(),
      title: titleInput.value.trim(),
      location: locationInput.value.trim(),
      phone: phoneInput.value.trim(),
      experience: experienceInput.value.trim(),
      skills: skillsInput.value.trim(),
      bio: bioInput.value.trim()
    };

    if (!values.name || !values.email) {
      toast("Name and email are required.", "error");
      return;
    }

    JobPortalUI.setButtonBusy(profileSubmitBtn, true, "Updating...");
    try {
      const data = await JobPortalAPI.updateProfile(values);
      currentUser = data.user;
      renderProfile(currentUser);
      toast(data.message || "Profile updated successfully.", "success");
      // Skills drive recommendations, so refresh them with the updated profile.
      loadRecommendations(1);
    } catch (error) {
      toast(error.message || "Unable to update profile.", "error");
    } finally {
      JobPortalUI.setButtonBusy(profileSubmitBtn, false);
    }
  });

  uploadResumeBtn.addEventListener("click", async () => {
    if (!currentUser) return;
    const file = resumeFile.files && resumeFile.files[0];
    if (!file) {
      toast("Please choose a resume file to upload.", "error");
      return;
    }

    const extension = (file.name.split(".").pop() || "").toLowerCase();
    if (!["pdf", "doc", "docx"].includes(extension)) {
      toast("Only PDF, DOC, and DOCX files are allowed.", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast("Resume file size cannot exceed 5 MB.", "error");
      return;
    }

    JobPortalUI.setButtonBusy(uploadResumeBtn, true, "Uploading...");
    try {
      const data = await JobPortalAPI.uploadResume(file);
      currentUser = data.user;
      renderProfile(currentUser, { fillForm: false });
      resumeFile.value = "";
      toast(data.message || "Resume uploaded successfully.", "success");
    } catch (error) {
      toast(error.message || "Unable to upload resume.", "error");
    } finally {
      JobPortalUI.setButtonBusy(uploadResumeBtn, false);
    }
  });

  viewResumeBtn.addEventListener("click", async () => {
    if (!currentUser || !currentUser.resume) return;
    JobPortalUI.setButtonBusy(viewResumeBtn, true, "Opening...");
    try {
      await JobPortalAPI.openResume(currentUser.id, currentUser.resume.originalName);
    } catch (error) {
      toast(error.message || "Unable to open your resume.", "error");
    } finally {
      JobPortalUI.setButtonBusy(viewResumeBtn, false);
    }
  });

  deleteResumeBtn.addEventListener("click", async () => {
    if (!currentUser || !currentUser.resume) return;
    if (
      !window.confirm(
        "Remove your uploaded resume? You will not be able to apply to jobs until you upload a new one."
      )
    ) {
      return;
    }

    JobPortalUI.setButtonBusy(deleteResumeBtn, true, "Removing...");
    try {
      const data = await JobPortalAPI.deleteResume();
      currentUser = data.user;
      renderProfile(currentUser, { fillForm: false });
      resumeFile.value = "";
      toast(data.message || "Resume removed successfully.", "success");
    } catch (error) {
      toast(error.message || "Unable to remove resume.", "error");
    } finally {
      JobPortalUI.setButtonBusy(deleteResumeBtn, false);
      deleteResumeBtn.hidden = !(currentUser && currentUser.resume);
    }
  });

  /* ---------------- Overview ---------------- */

  const STAT_ICONS = {
    applications:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/></svg>',
    review:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    interview:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 15h3M8 18h6"/></svg>',
    saved:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    jobs:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><path d="M2 12h20"/></svg>'
  };

  function applicationStatusHint(status) {
    const hints = {
      Applied: "Application received",
      "Under Review": "Recruiter is reviewing",
      Shortlisted: "Shortlisted by recruiter",
      "Interview Scheduled": "Interview stage",
      Rejected: "Not selected",
      Selected: "Selected for the role",
      Hired: "Offer extended"
    };
    return hints[status] || "";
  }

  function renderOverview(data) {
    const stats = data.stats || {};
    const cards = [
      { label: "Applications", value: stats.totalApplications, sub: "Total submitted", icon: STAT_ICONS.applications },
      { label: "Under review", value: stats.underReview, sub: "In recruiter review", icon: STAT_ICONS.review },
      { label: "Interviews", value: stats.interviews, sub: "Scheduled conversations", icon: STAT_ICONS.interview },
      { label: "Saved jobs", value: stats.savedJobs, sub: "Shortlisted roles", icon: STAT_ICONS.saved },
      { label: "Open jobs", value: stats.openJobs, sub: "Available right now", icon: STAT_ICONS.jobs }
    ];

    overviewStats.innerHTML = cards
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

    openJobsCount.textContent = String(stats.openJobs ?? 0);

    const byStatus = stats.byStatus || {};
    const pipeline = [
      { status: "Applied", label: "Applied", cls: "pipeline-applied", count: byStatus.Applied ?? 0 },
      { status: "Under Review", label: "Under review", cls: "pipeline-under-review", count: byStatus["Under Review"] ?? 0 },
      {
        status: "Shortlisted",
        label: "Shortlisted",
        cls: "pipeline-shortlisted",
        count: byStatus.Shortlisted ?? 0
      },
      {
        status: "Interview Scheduled",
        label: "Interviews",
        cls: "pipeline-interview",
        count: stats.interviews ?? byStatus["Interview Scheduled"] ?? 0
      },
      {
        status: "Selected",
        label: "Selected",
        cls: "pipeline-hired",
        count: stats.selected ?? (byStatus.Selected ?? 0) + (byStatus.Hired ?? 0)
      },
      { status: "Rejected", label: "Rejected", cls: "pipeline-rejected", count: byStatus.Rejected ?? 0 }
    ];
    applicantPipeline.innerHTML = pipeline
      .map(
        (item) => `
          <button type="button" class="pipeline-card ${item.cls}" data-status="${esc(item.status)}">
            <span class="pipeline-label">${esc(item.label)}</span>
            <span class="pipeline-count">${esc(item.count)}</span>
          </button>`
      )
      .join("");

    const recent = data.recentApplications || [];
    if (!recent.length) {
      recentApplications.className = "stack-list empty-state";
      recentApplications.textContent = "No applications yet. Start with the Open Jobs section.";
      return;
    }

    recentApplications.className = "activity-timeline";
    recentApplications.innerHTML = recent
      .map((item) => {
        const job = item.job || {};
        return `
          <div class="activity-item">
            <span class="activity-dot" aria-hidden="true"></span>
            <div class="activity-body">
              <div>
                <strong>${esc(job.title || "Role")}</strong>
                <p>${esc(job.companyName || "")}${job.companyName && job.location ? " - " : ""}${esc(job.location || "")}</p>
              </div>
              <div class="activity-meta">
                <span class="${JobPortalUI.statusClass(item.status)}">${esc(item.status)}</span>
                ${item.appliedAt ? `<p>Applied ${esc(JobPortalUI.formatDate(item.appliedAt))}</p>` : ""}
              </div>
            </div>
          </div>`;
      })
      .join("");
  }

  applicantPipeline.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-status]");
    if (!button) return;
    const status = button.dataset.status;
    applicationsState.status = status;
    applicationsState.page = 1;
    applicationStatusFilter.value = status;
    syncApplicationTabs();
    activateSection("applications");
    loadApplications(1);
  });

  async function loadOverview() {
    try {
      const data = await JobPortalAPI.getApplicantDashboard();
      renderOverview(data);
    } catch (error) {
      toast(error.message || "Unable to load your dashboard overview.", "error");
    }
  }

  /* ---------------- Job card actions ---------------- */

  async function refreshAfterJobChange({ includeApplications = false } = {}) {
    const tasks = [
      loadOverview(),
      loadOpenJobs(openJobsState.page),
      loadRecommendations(recommendedState.page),
      loadSavedJobs(savedJobsState.page)
    ];
    if (includeApplications) tasks.push(loadApplications(applicationsState.page));
    await Promise.allSettled(tasks);
  }

  async function applyToJob(button) {
    JobPortalUI.setButtonBusy(button, true, "Applying...");
    try {
      const data = await JobPortalAPI.applyToJob(button.dataset.jobId);
      toast(data.message || "Application submitted successfully.", "success");
      await refreshAfterJobChange({ includeApplications: true });
    } catch (error) {
      JobPortalUI.setButtonBusy(button, false);
      toast(error.message || "Unable to apply for this job.", "error");
      if (error.status === 400 && /resume/i.test(error.message || "")) {
        if (window.confirm("Please upload a resume in your profile before applying. Go to Profile now?")) {
          activateSection("profile");
        }
      } else if (error.status === 400 || error.status === 409) {
        // Job may have closed or already been applied to in another tab.
        refreshAfterJobChange();
      }
    }
  }

  async function toggleSavedJob(button) {
    const jobId = button.dataset.jobId;
    const isSaved = button.getAttribute("aria-pressed") === "true";
    JobPortalUI.setButtonBusy(button, true, isSaved ? "Removing..." : "Saving...");
    try {
      const data = isSaved ? await JobPortalAPI.unsaveJob(jobId) : await JobPortalAPI.saveJob(jobId);
      toast(
        data.message || (data.saved ? "Job saved successfully." : "Job removed from saved jobs."),
        "success"
      );
      await refreshAfterJobChange();
    } catch (error) {
      JobPortalUI.setButtonBusy(button, false);
      toast(error.message || "Unable to update saved jobs.", "error");
    }
  }

  function bindJobGrid(container) {
    container.addEventListener("click", async (event) => {
      const button = event.target.closest("button[data-action]");
      if (!button || button.disabled) return;

      const action = button.dataset.action;
      if (action === "goto-profile") {
        activateSection("profile");
      } else if (action === "goto-open-jobs") {
        activateSection("open-jobs");
      } else if (action === "apply") {
        await applyToJob(button);
      } else if (action === "toggle-save") {
        await toggleSavedJob(button);
      } else if (action === "report-job") {
        const card = button.closest(".job-card");
        const title = card && card.querySelector("h3") ? card.querySelector("h3").textContent : "this job";
        JobPortalUI.openReportModal({
          jobId: button.dataset.jobId,
          jobTitle: title,
          onSubmit: (reason) => JobPortalAPI.reportJob(button.dataset.jobId, { reason })
        });
      }
    });
  }

  bindJobGrid(openJobsList);
  bindJobGrid(recommendedList);
  bindJobGrid(savedJobsList);

  /* ---------------- Shared helpers for job lists ---------------- */

  function rangeText(pagination, count) {
    const from = (pagination.page - 1) * pagination.limit + 1;
    const to = from + count - 1;
    return `Showing ${from}\u2013${to} of ${pagination.total}`;
  }

  /* ---------------- Open jobs ---------------- */

  function openJobsHasFilters() {
    return Object.entries(openJobsState.filters).some(([key, value]) => {
      const text = String(value ?? "").trim();
      if (!text) return false;
      if (key === "sort" && text === "newest") return false;
      return true;
    });
  }

  function setupOpenJobsFilters() {
    applicantJobsFilters.innerHTML = JobPortalUI.jobFilterBarMarkup("applicantJobs");
    JobPortalUI.fillJobFilters("applicantJobs", openJobsState.filters);

    const applyBtn = applicantJobsFilters.querySelector('[data-filter-role="apply"]');
    const resetBtn = applicantJobsFilters.querySelector('[data-filter-role="reset"]');

    const applyFilters = () => {
      openJobsState.filters = JobPortalUI.readJobFilters("applicantJobs");
      openJobsState.page = 1;
      loadOpenJobs(1);
    };

    applyBtn.addEventListener("click", applyFilters);
    resetBtn.addEventListener("click", () => {
      openJobsState.filters = { sort: "newest" };
      openJobsState.page = 1;
      JobPortalUI.fillJobFilters("applicantJobs", openJobsState.filters);
      loadOpenJobs(1);
    });

    applicantJobsFilterChips.addEventListener("click", (event) => {
      const chip = event.target.closest("button[data-filter-key]");
      if (!chip) return;
      const key = chip.dataset.filterKey;
      openJobsState.filters =
        key === "all"
          ? { sort: "newest" }
          : { ...openJobsState.filters, [key]: key === "sort" ? "newest" : "" };
      openJobsState.page = 1;
      JobPortalUI.fillJobFilters("applicantJobs", openJobsState.filters);
      loadOpenJobs(1);
    });

    applicantJobsFilters.querySelectorAll("input").forEach((input) => {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          applyFilters();
        }
      });
    });
  }

  async function loadOpenJobs(page = openJobsState.page) {
    openJobsState.page = Math.max(1, Number(page) || 1);
    JobPortalUI.renderFilterChips(applicantJobsFilterChips, openJobsState.filters);
    openJobsList.innerHTML = JobPortalUI.skeletonCards(3);
    openJobsSummary.textContent = "Loading jobs...";
    JobPortalUI.renderPagination(openJobsPagination, null, () => {});

    try {
      const data = await JobPortalAPI.listJobs({
        ...openJobsState.filters,
        page: openJobsState.page,
        limit: JOB_PAGE_LIMIT
      });
      const jobs = data.jobs || [];
      const pagination = data.pagination;

      if (!jobs.length && openJobsState.page > 1 && pagination && pagination.total > 0) {
        openJobsState.page = Math.max(1, pagination.totalPages);
        return loadOpenJobs(openJobsState.page);
      }

      if (!jobs.length) {
        openJobsSummary.textContent = "";
        openJobsList.innerHTML = `<div class="empty-state card-span">${
          openJobsHasFilters()
            ? "No open jobs match your filters. Try changing or clearing them."
            : "No jobs have been posted yet."
        }</div>`;
        JobPortalUI.renderPagination(openJobsPagination, null, () => {});
        return;
      }

      openJobsSummary.textContent = `${rangeText(pagination, jobs.length)} open job${pagination.total === 1 ? "" : "s"}`;
      openJobsList.innerHTML = jobs.map((job) => JobPortalUI.renderJobCard(job, { mode: "applicant" })).join("");
      JobPortalUI.renderPagination(openJobsPagination, pagination, (nextPage) => loadOpenJobs(nextPage));
    } catch (error) {
      openJobsList.innerHTML = `<div class="empty-state card-span">${esc(
        error.message || "Unable to load jobs right now."
      )}</div>`;
      JobPortalUI.renderPagination(openJobsPagination, null, () => {});
      toast(error.message || "Unable to load jobs right now.", "error");
    }
  }

  /* ---------------- Recommended jobs ---------------- */

  async function loadRecommendations(page = recommendedState.page) {
    recommendedState.page = Math.max(1, Number(page) || 1);
    recommendedList.innerHTML = JobPortalUI.skeletonCards(3);
    recommendedSummary.textContent = "Loading recommendations...";
    JobPortalUI.renderPagination(recommendedPagination, null, () => {});

    try {
      const data = await JobPortalAPI.getRecommendedJobs({
        page: recommendedState.page,
        limit: JOB_PAGE_LIMIT
      });
      const jobs = data.jobs || [];
      const pagination = data.pagination;

      if (!jobs.length && recommendedState.page > 1 && pagination && pagination.total > 0) {
        recommendedState.page = Math.max(1, pagination.totalPages);
        return loadRecommendations(recommendedState.page);
      }

      if (!jobs.length) {
        const message =
          data.message || "No recommended jobs yet. Add skills to your profile to get personalized matches.";
        recommendedSummary.textContent = "";
        recommendedList.innerHTML = `
          <div class="empty-state card-span">
            <p>${esc(message)}</p>
            <button type="button" class="primary-btn empty-state-action" data-action="goto-profile">Update skills in Profile</button>
          </div>`;
        JobPortalUI.renderPagination(recommendedPagination, null, () => {});
        return;
      }

      recommendedSummary.textContent = `${rangeText(pagination, jobs.length)} recommended job${pagination.total === 1 ? "" : "s"}`;
      recommendedList.innerHTML = jobs
        .map((job) => JobPortalUI.renderJobCard(job, { mode: "recommended" }))
        .join("");
      JobPortalUI.renderPagination(recommendedPagination, pagination, (nextPage) =>
        loadRecommendations(nextPage)
      );
    } catch (error) {
      recommendedList.innerHTML = `<div class="empty-state card-span">${esc(
        error.message || "Unable to load recommendations right now."
      )}</div>`;
      JobPortalUI.renderPagination(recommendedPagination, null, () => {});
      toast(error.message || "Unable to load recommendations right now.", "error");
    }
  }

  /* ---------------- Saved jobs ---------------- */

  async function loadSavedJobs(page = savedJobsState.page) {
    savedJobsState.page = Math.max(1, Number(page) || 1);
    savedJobsList.innerHTML = JobPortalUI.skeletonCards(3);
    savedJobsSummary.textContent = "Loading saved jobs...";
    JobPortalUI.renderPagination(savedJobsPagination, null, () => {});

    try {
      const data = await JobPortalAPI.getSavedJobs({
        page: savedJobsState.page,
        limit: JOB_PAGE_LIMIT
      });
      const jobs = data.jobs || [];
      const pagination = data.pagination;

      if (!jobs.length && savedJobsState.page > 1 && pagination && pagination.total > 0) {
        savedJobsState.page = Math.max(1, pagination.totalPages);
        return loadSavedJobs(savedJobsState.page);
      }

      if (!jobs.length) {
        savedJobsSummary.textContent = "";
        savedJobsList.innerHTML = `
          <div class="empty-state card-span">
            <p>No saved jobs yet. Use "Save job" on any job card to shortlist it here.</p>
            <button type="button" class="primary-btn empty-state-action" data-action="goto-open-jobs">Browse open jobs</button>
          </div>`;
        JobPortalUI.renderPagination(savedJobsPagination, null, () => {});
        return;
      }

      savedJobsSummary.textContent = `${rangeText(pagination, jobs.length)} saved job${pagination.total === 1 ? "" : "s"}`;
      savedJobsList.innerHTML = jobs.map((job) => JobPortalUI.renderJobCard(job, { mode: "saved" })).join("");
      JobPortalUI.renderPagination(savedJobsPagination, pagination, (nextPage) => loadSavedJobs(nextPage));
    } catch (error) {
      savedJobsList.innerHTML = `<div class="empty-state card-span">${esc(
        error.message || "Unable to load saved jobs right now."
      )}</div>`;
      JobPortalUI.renderPagination(savedJobsPagination, null, () => {});
      toast(error.message || "Unable to load saved jobs right now.", "error");
    }
  }

  /* ---------------- Applications ---------------- */

  const APPLICATION_TABS = [
    { value: "", label: "All" },
    { value: "Applied", label: "Applied" },
    { value: "Under Review", label: "Under review" },
    { value: "Shortlisted", label: "Shortlisted" },
    { value: "Interview Scheduled", label: "Interview" },
    { value: "Rejected", label: "Rejected" },
    { value: "Selected", label: "Selected" },
    { value: "Hired", label: "Hired (legacy)" }
  ];

  function syncApplicationTabs() {
    applicationStatusTabs.querySelectorAll("button[data-status]").forEach((tab) => {
      const active = tab.dataset.status === applicationsState.status;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function setupApplicationTabs() {
    applicationStatusTabs.innerHTML = APPLICATION_TABS.map(
      (tab) =>
        `<button type="button" class="status-tab" role="tab" data-status="${esc(tab.value)}" aria-selected="false">${esc(tab.label)}</button>`
    ).join("");
    applicationStatusTabs.addEventListener("click", (event) => {
      const tab = event.target.closest("button[data-status]");
      if (!tab) return;
      const status = tab.dataset.status;
      applicationsState.status = status;
      applicationsState.page = 1;
      applicationStatusFilter.value = status;
      syncApplicationTabs();
      loadApplications(1);
    });
    syncApplicationTabs();
  }

  function applicationTrackerMarkup(status) {
    const steps = {
      Applied: 1,
      "Under Review": 2,
      Shortlisted: 3,
      "Interview Scheduled": 4,
      Selected: 5,
      Hired: 5
    };
    const isRejected = status === "Rejected";
    const step = steps[status] || 1;
    const trackerClass = isRejected ? "app-tracker rejected" : `app-tracker step-${step}`;
    return `
      <div class="${trackerClass}">
        <div class="app-tracker-bar" aria-hidden="true"><span class="app-tracker-fill"></span></div>
        <div class="app-tracker-labels">
          <span class="${JobPortalUI.statusClass(status)}">${esc(status)}</span>
          <small>${esc(applicationStatusHint(status))}</small>
        </div>
      </div>`;
  }

  function historyStatusClass(status) {
    return `history-status ${String(status || "").toLowerCase().replace(/\s+/g, "-")}`;
  }

  function applicationHistoryMarkup(item) {
    const timeline = Array.isArray(item.timeline) ? item.timeline : [];
    const entries = timeline.length
      ? timeline
      : [
          {
            status: item.status,
            changedAt: item.appliedAt,
            note: "Application submitted."
          }
        ];
    const lastUpdated = item.updatedAt || (entries[entries.length - 1] || {}).changedAt || item.appliedAt;
    const count = entries.length;
    return `
      <details class="application-history">
        <summary>${count} update${count === 1 ? "" : "s"}</summary>
        <div class="history-list">
          ${entries
            .map(
              (entry) => `
                <div class="history-item">
                  <span class="${historyStatusClass(entry.status)}">${esc(entry.status)}</span>
                  <time>${esc(JobPortalUI.formatDateTime(entry.changedAt))}</time>
                  ${entry.note ? `<p>${esc(entry.note)}</p>` : ""}
                </div>`
            )
            .join("")}
        </div>
        <span class="history-updated">Last updated ${esc(JobPortalUI.formatDateTime(lastUpdated))}</span>
      </details>`;
  }

  applicationStatusFilter.addEventListener("change", () => {
    applicationsState.status = applicationStatusFilter.value;
    applicationsState.page = 1;
    syncApplicationTabs();
    loadApplications(1);
  });

  async function loadApplications(page = applicationsState.page) {
    applicationsState.page = Math.max(1, Number(page) || 1);
    const params = { page: applicationsState.page, limit: APPLICATION_PAGE_LIMIT };
    if (applicationsState.status) params.status = applicationsState.status;

    applicationsSummary.textContent = "Loading applications...";
    applicationsTable.innerHTML = `<tr><td colspan="5" class="empty-cell">Loading applications...</td></tr>`;
    JobPortalUI.renderPagination(applicationsPagination, null, () => {});

    try {
      const data = await JobPortalAPI.getMyApplications(params);
      const applications = data.applications || [];
      const pagination = data.pagination;

      if (!applications.length && applicationsState.page > 1 && pagination && pagination.total > 0) {
        applicationsState.page = Math.max(1, pagination.totalPages);
        return loadApplications(applicationsState.page);
      }

      if (!applications.length) {
        applicationsSummary.textContent = "";
        applicationsTable.innerHTML = `<tr><td colspan="5" class="empty-cell">${
          applicationsState.status ? "No applications match this status." : "No applications found."
        }</td></tr>`;
        JobPortalUI.renderPagination(applicationsPagination, null, () => {});
        return;
      }

      applicationsSummary.textContent = `${rangeText(pagination, applications.length)} application${
        pagination.total === 1 ? "" : "s"
      }`;
      applicationsTable.innerHTML = applications
        .map((item) => {
          const job = item.job || {};
          return `
            <tr>
              <td>${esc(job.title || "Role")}</td>
              <td>${esc(job.companyName || "-")}</td>
              <td>${esc(JobPortalUI.formatDate(item.appliedAt))}</td>
              <td>${applicationTrackerMarkup(item.status)}</td>
              <td>${applicationHistoryMarkup(item)}</td>
            </tr>`;
        })
        .join("");
      JobPortalUI.renderPagination(applicationsPagination, pagination, (nextPage) =>
        loadApplications(nextPage)
      );
    } catch (error) {
      applicationsSummary.textContent = "";
      applicationsTable.innerHTML = `<tr><td colspan="5" class="empty-cell">${esc(
        error.message || "Unable to load applications."
      )}</td></tr>`;
      JobPortalUI.renderPagination(applicationsPagination, null, () => {});
      toast(error.message || "Unable to load applications.", "error");
    }
  }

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

    if (user.role !== "applicant") {
      window.location.replace(user.role === "admin" ? "admin-dashboard.html" : "employer-dashboard.html");
      return;
    }

    currentUser = user;
    renderProfile(currentUser);
    setupOpenJobsFilters();
    setupApplicationTabs();
    activateSection(window.location.hash ? window.location.hash.slice(1) : "overview");

    await Promise.allSettled([
      loadOverview(),
      loadOpenJobs(1),
      loadRecommendations(1),
      loadSavedJobs(1),
      loadApplications(1),
      notificationsPanel.load(1)
    ]);
  }

  init();
})();
