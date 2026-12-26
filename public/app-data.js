/*
 * JobHunt frontend API client + shared UI helpers.
 * All data is persisted by the Express/MongoDB backend under /api.
 * Authentication uses a JWT stored in localStorage and sent as a Bearer token.
 */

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

const JobPortalAPI = (() => {
  function normalizeApiBase(value) {
    const base = String(value || "").trim().replace(/\/+$/, "");
    if (!base) return "/api";
    return /\/api$/i.test(base) ? base : `${base}/api`;
  }

  const API_BASE = normalizeApiBase(window.JOBHUNT_API_BASE);
  const TOKEN_KEY = "jobhunt_token";
  const USER_KEY = "jobhunt_user";
  const PUBLIC_PAGES = [
    "login.html",
    "register.html",
    "forgot-password.html",
    "reset-password.html",
    "verify-email.html"
  ];

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch (error) {
      return null;
    }
  }

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function updateStoredUser(user) {
    try {
      if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(USER_KEY);
      }
    } catch (error) {
      // Storage can be unavailable in private mode; ignore.
    }
    return user;
  }

  function setSession(token, user) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (error) {
      // ignore
    }
  }

  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch (error) {
      // ignore
    }
  }

  function currentPage() {
    return window.location.pathname.split("/").pop() || "index.html";
  }

  function loginUrlForCurrentPage() {
    const next = encodeURIComponent(currentPage() + window.location.search + window.location.hash);
    return `login.html?next=${next}`;
  }

  function buildQuery(params = {}) {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      const text = String(value).trim();
      if (text !== "") search.set(key, text);
    });
    const query = search.toString();
    return query ? `?${query}` : "";
  }

  async function request(path, options = {}) {
    const { method = "GET", body, formData, auth = true, redirectOn401 = true } = options;
    const headers = {};
    const token = getToken();

    if (auth && token) headers.Authorization = `Bearer ${token}`;

    let payload;
    if (formData) {
      payload = formData;
    } else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, { method, headers, body: payload });
    } catch (networkError) {
      const error = new Error("Unable to reach the server. Please check your connection and try again.");
      error.status = 0;
      throw error;
    }

    let data = null;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      try {
        data = await response.json();
      } catch (parseError) {
        data = null;
      }
    }

    if (!response.ok) {
      const fieldError = data && Array.isArray(data.errors) && data.errors.length
        ? data.errors[0].message
        : null;
      const error = new Error(
        (data && data.message) || fieldError || `Request failed with status ${response.status}.`
      );
      error.status = response.status;
      error.code = (data && data.code) || null;
      error.errors = (data && data.errors) || [];
      error.data = data;

      if (response.status === 401 && auth && redirectOn401 && !PUBLIC_PAGES.includes(currentPage())) {
        clearSession();
        window.location.href = loginUrlForCurrentPage();
      }

      if (
        response.status === 403 &&
        error.code === "EMAIL_NOT_VERIFIED" &&
        auth &&
        !PUBLIC_PAGES.includes(currentPage())
      ) {
        const user = getCurrentUser();
        const email = (user && user.email) || "";
        window.location.href = `verify-email.html${email ? `?email=${encodeURIComponent(email)}` : ""}`;
      }

      throw error;
    }

    return data;
  }

  function triggerDownload(url, fileName) {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName || "resume";
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  /* ---------------- Auth ---------------- */

  async function register(values) {
    // Registration now requires email verification before a session is issued.
    return request("/auth/register", {
      method: "POST",
      body: values,
      auth: false
    });
  }

  async function verifyEmail(token) {
    return request("/auth/verify-email", {
      method: "POST",
      body: { token },
      auth: false
    });
  }

  async function resendVerification(email) {
    return request("/auth/resend-verification", {
      method: "POST",
      body: { email },
      auth: false
    });
  }

  async function forgotPassword(email) {
    return request("/auth/forgot-password", {
      method: "POST",
      body: { email },
      auth: false
    });
  }

  async function resetPassword(values) {
    return request("/auth/reset-password", {
      method: "POST",
      body: values,
      auth: false
    });
  }

  async function login(values) {
    const data = await request("/auth/login", {
      method: "POST",
      body: values,
      auth: false
    });
    setSession(data.token, data.user);
    return data;
  }

  async function logout() {
    try {
      if (getToken()) {
        await request("/auth/logout", { method: "POST", redirectOn401: false });
      }
    } catch (error) {
      // Clear local session even if the server call fails.
    } finally {
      clearSession();
    }
  }

  async function fetchCurrentUser() {
    if (!getToken()) return null;
    try {
      const data = await request("/auth/me", { redirectOn401: false });
      return updateStoredUser(data.user);
    } catch (error) {
      if (error.status === 401) {
        clearSession();
        return null;
      }
      throw error;
    }
  }

  /* ---------------- Users & resumes ---------------- */

  async function updateProfile(values) {
    const data = await request("/users/me", { method: "PUT", body: values });
    updateStoredUser(data.user);
    return data;
  }

  async function uploadResume(file) {
    const formData = new FormData();
    formData.append("resume", file);
    const data = await request("/users/me/resume", { method: "POST", formData });
    updateStoredUser(data.user);
    return data;
  }

  async function deleteResume() {
    const data = await request("/users/me/resume", { method: "DELETE" });
    updateStoredUser(data.user);
    return data;
  }

  function getApplicantProfile(userId) {
    return request(`/users/${encodeURIComponent(userId)}`);
  }

  async function fetchResumeBlob(userId) {
    const headers = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
      response = await fetch(`${API_BASE}/users/${encodeURIComponent(userId)}/resume`, { headers });
    } catch (error) {
      throw new Error("Unable to reach the server. Please try again.");
    }

    if (!response.ok) {
      let message = "Unable to load the resume.";
      try {
        const data = await response.json();
        if (data && data.message) message = data.message;
      } catch (error) {
        // ignore non JSON response
      }
      throw new Error(message);
    }

    return response.blob();
  }

  async function openResume(userId, fileName) {
    // Open the tab while we still have the user gesture so popup blockers allow it.
    const newTab = window.open("about:blank", "_blank");
    try {
      const blob = await fetchResumeBlob(userId);
      const url = URL.createObjectURL(blob);
      const displayName = fileName || "resume";

      if (blob.type === "application/pdf") {
        if (newTab) {
          try {
            newTab.opener = null;
          } catch (error) {
            // ignore
          }
          newTab.location.href = url;
        } else {
          triggerDownload(url, displayName);
        }
      } else {
        if (newTab) newTab.close();
        triggerDownload(url, displayName);
      }

      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      if (newTab) {
        try {
          newTab.close();
        } catch (closeError) {
          // ignore
        }
      }
      throw error;
    }
  }

  /* ---------------- Jobs ---------------- */

  function listJobs(params) {
    return request(`/jobs${buildQuery(params)}`);
  }

  function getRecommendedJobs(params) {
    return request(`/jobs/recommended${buildQuery(params)}`);
  }

  function getEmployerJobs(params) {
    return request(`/jobs/employer/me${buildQuery(params)}`);
  }

  function createJob(values) {
    return request("/jobs", { method: "POST", body: values });
  }

  function updateJob(jobId, values) {
    return request(`/jobs/${encodeURIComponent(jobId)}`, { method: "PUT", body: values });
  }

  function deleteJob(jobId) {
    return request(`/jobs/${encodeURIComponent(jobId)}`, { method: "DELETE" });
  }

  /* ---------------- Applications ---------------- */

  function applyToJob(jobId, values = {}) {
    return request(`/jobs/${encodeURIComponent(jobId)}/apply`, { method: "POST", body: values });
  }

  function getMyApplications(params) {
    return request(`/applications/me${buildQuery(params)}`);
  }

  function getEmployerApplications(params) {
    return request(`/applications/employer${buildQuery(params)}`);
  }

  function updateApplicationStatus(applicationId, status, note) {
    return request(`/applications/${encodeURIComponent(applicationId)}/status`, {
      method: "PATCH",
      body: { status, note }
    });
  }

  /* ---------------- Saved jobs ---------------- */

  function getSavedJobs(params) {
    return request(`/saved-jobs${buildQuery(params)}`);
  }

  function saveJob(jobId) {
    return request(`/saved-jobs/${encodeURIComponent(jobId)}`, { method: "POST" });
  }

  function unsaveJob(jobId) {
    return request(`/saved-jobs/${encodeURIComponent(jobId)}`, { method: "DELETE" });
  }

  /* ---------------- Notifications & dashboard ---------------- */

  function getNotifications(params) {
    return request(`/notifications${buildQuery(params)}`);
  }

  function markNotificationRead(notificationId) {
    return request(`/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: "PATCH"
    });
  }

  function markAllNotificationsRead() {
    return request("/notifications/read-all", { method: "PATCH" });
  }

  function getApplicantDashboard() {
    return request("/dashboard/applicant");
  }

  function getEmployerDashboard() {
    return request("/dashboard/employer");
  }

  function subscribeNewsletter(email) {
    return request("/newsletter", { method: "POST", body: { email }, auth: false });
  }

  function reportJob(jobId, values) {
    return request(`/jobs/${encodeURIComponent(jobId)}/report`, {
      method: "POST",
      body: values
    });
  }

  /* ---------------- Admin ---------------- */

  function getAdminOverview() {
    return request("/admin/overview");
  }

  function getAdminUsers(params) {
    return request(`/admin/users${buildQuery(params)}`);
  }

  function blockAdminUser(userId, blocked) {
    return request(`/admin/users/${encodeURIComponent(userId)}/block`, {
      method: "PATCH",
      body: { blocked }
    });
  }

  function deleteAdminUser(userId) {
    return request(`/admin/users/${encodeURIComponent(userId)}`, { method: "DELETE" });
  }

  function getAdminJobs(params) {
    return request(`/admin/jobs${buildQuery(params)}`);
  }

  function moderateAdminJob(jobId, values) {
    return request(`/admin/jobs/${encodeURIComponent(jobId)}`, {
      method: "PATCH",
      body: values
    });
  }

  function deleteAdminJob(jobId) {
    return request(`/admin/jobs/${encodeURIComponent(jobId)}`, { method: "DELETE" });
  }

  function getAdminApplications(params) {
    return request(`/admin/applications${buildQuery(params)}`);
  }

  function getAdminReports(params) {
    return request(`/admin/reports${buildQuery(params)}`);
  }

  function updateAdminReport(reportId, values) {
    return request(`/admin/reports/${encodeURIComponent(reportId)}`, {
      method: "PATCH",
      body: values
    });
  }

  function getAdminNewsletter(params) {
    return request(`/admin/newsletter${buildQuery(params)}`);
  }

  function getAdminAuditLogs(params) {
    return request(`/admin/audit-logs${buildQuery(params)}`);
  }

  return {
    getToken,
    getCurrentUser,
    updateStoredUser,
    clearSession,
    loginUrlForCurrentPage,
    register,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetPassword,
    login,
    logout,
    fetchCurrentUser,
    updateProfile,
    uploadResume,
    deleteResume,
    getApplicantProfile,
    openResume,
    listJobs,
    getRecommendedJobs,
    getEmployerJobs,
    createJob,
    updateJob,
    deleteJob,
    applyToJob,
    getMyApplications,
    getEmployerApplications,
    updateApplicationStatus,
    getSavedJobs,
    saveJob,
    unsaveJob,
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    getApplicantDashboard,
    getEmployerDashboard,
    subscribeNewsletter,
    reportJob,
    getAdminOverview,
    getAdminUsers,
    blockAdminUser,
    deleteAdminUser,
    getAdminJobs,
    moderateAdminJob,
    deleteAdminJob,
    getAdminApplications,
    getAdminReports,
    updateAdminReport,
    getAdminNewsletter,
    getAdminAuditLogs
  };
})();

/* Backwards compatible helpers used for navigation/session checks. */
const JobPortalStore = {
  getDashboardPath(user) {
    if (!user) return "login.html";
    if (user.role === "admin") return "admin-dashboard.html";
    return user.role === "employer" ? "employer-dashboard.html" : "Applicant-dashboard.html";
  }
};

const JobPortalUI = (() => {
  const PROFILE_ICONS = Object.freeze({
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/></svg>',
    phone:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'
  });

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
      switch (character) {
        case "&":
          return "&amp;";
        case "<":
          return "&lt;";
        case ">":
          return "&gt;";
        case '"':
          return "&quot;";
        case "'":
          return "&#39;";
        default:
          return character;
      }
    });
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function formatDateTime(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function getInitials(name) {
    return String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
  }

  function statusClass(status, prefix = "status") {
    return `${prefix} ${String(status || "").toLowerCase().replace(/\s+/g, "-")}`;
  }

  let toastContainer = null;

  function toast(message, type = "info") {
    if (!message) return;
    if (!toastContainer) {
      toastContainer = document.createElement("div");
      toastContainer.className = "toast-container";
      toastContainer.setAttribute("aria-live", "polite");
      document.body.appendChild(toastContainer);
    }

    const element = document.createElement("div");
    element.className = `toast ${type === "error" ? "error" : type === "success" ? "success" : "info"}`;
    element.setAttribute("role", type === "error" ? "alert" : "status");
    element.textContent = message;
    element.addEventListener("click", () => element.remove());
    toastContainer.appendChild(element);

    window.setTimeout(() => {
      if (element.isConnected) element.remove();
    }, type === "error" ? 5500 : 3800);
  }

  function setButtonBusy(button, busy, busyText) {
    if (!button) return;
    if (busy) {
      if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
      button.disabled = true;
      if (busyText) button.textContent = busyText;
    } else {
      button.disabled = false;
      if (button.dataset.originalText) {
        button.textContent = button.dataset.originalText;
        delete button.dataset.originalText;
      }
    }
  }

  function jobFilterBarMarkup(prefix) {
    const options = JOB_CATEGORIES.map(
      (category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`
    ).join("");
    const experienceOptions = JOB_EXPERIENCE_LEVELS.map(
      (level) => `<option value="${escapeHtml(level)}">${escapeHtml(level)}</option>`
    ).join("");

    return `
      <div class="filter-bar panel" data-filter-prefix="${escapeHtml(prefix)}">
        <input id="${prefix}Title" type="search" placeholder="Job title" aria-label="Search by job title" />
        <input id="${prefix}Company" type="search" placeholder="Company" aria-label="Search by company" />
        <input id="${prefix}Location" type="search" placeholder="Location" aria-label="Search by location" />
        <input id="${prefix}Type" type="search" placeholder="Job type" aria-label="Filter by job type" />
        <select id="${prefix}Category" aria-label="Filter by category">
          <option value="">All categories</option>
          ${options}
        </select>
        <select id="${prefix}ExperienceLevel" aria-label="Filter by experience level">
          <option value="">All experience levels</option>
          ${experienceOptions}
        </select>
        <input id="${prefix}MinSalary" type="number" min="0" step="0.5" placeholder="Min salary (LPA)" aria-label="Minimum salary in LPA" />
        <input id="${prefix}MaxSalary" type="number" min="0" step="0.5" placeholder="Max salary (LPA)" aria-label="Maximum salary in LPA" />
        <select id="${prefix}Sort" aria-label="Sort jobs">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="salary-high">Salary: High to Low</option>
          <option value="salary-low">Salary: Low to High</option>
          <option value="title-asc">Title: A to Z</option>
        </select>
        <button type="button" class="primary-btn" data-filter-role="apply">Search</button>
        <button type="button" class="secondary-btn" data-filter-role="reset">Reset</button>
      </div>
    `;
  }

  function readJobFilters(prefix) {
    const value = (id) => {
      const element = document.getElementById(`${prefix}${id}`);
      return element ? element.value.trim() : "";
    };
    return {
      title: value("Title"),
      company: value("Company"),
      location: value("Location"),
      type: value("Type"),
      category: value("Category"),
      experienceLevel: value("ExperienceLevel"),
      minSalary: value("MinSalary"),
      maxSalary: value("MaxSalary"),
      sort: value("Sort") || "newest"
    };
  }

  function fillJobFilters(prefix, values = {}) {
    const setValue = (id, value) => {
      const element = document.getElementById(`${prefix}${id}`);
      if (!element) return;
      if (id === "Category") {
        const match = JOB_CATEGORIES.find((category) => category === value);
        element.value = match || "";
      } else if (id === "ExperienceLevel") {
        const match = JOB_EXPERIENCE_LEVELS.find((level) => level === value);
        element.value = match || "";
      } else {
        element.value = value || "";
      }
    };
    setValue("Title", values.title);
    setValue("Company", values.company);
    setValue("Location", values.location);
    setValue("Type", values.type);
    setValue("Category", values.category);
    setValue("ExperienceLevel", values.experienceLevel);
    setValue("MinSalary", values.minSalary);
    setValue("MaxSalary", values.maxSalary);
    setValue("Sort", values.sort || "newest");
  }

  function hasActiveJobFilters(filters = {}) {
    return Object.entries(filters).some(([key, value]) => {
      const text = String(value ?? "").trim();
      if (!text) return false;
      if (key === "sort" && text === "newest") return false;
      return true;
    });
  }

  function initJobFilters({ container, chipsContainer, prefix, state, onChange }) {
    container.innerHTML = jobFilterBarMarkup(prefix);
    fillJobFilters(prefix, state.filters);

    const applyBtn = container.querySelector('[data-filter-role="apply"]');
    const resetBtn = container.querySelector('[data-filter-role="reset"]');

    const applyFilters = () => {
      state.filters = readJobFilters(prefix);
      state.page = 1;
      onChange();
    };

    applyBtn.addEventListener("click", applyFilters);
    resetBtn.addEventListener("click", () => {
      state.filters = { sort: "newest" };
      state.page = 1;
      fillJobFilters(prefix, state.filters);
      onChange();
    });

    chipsContainer.addEventListener("click", (event) => {
      const chip = event.target.closest("button[data-filter-key]");
      if (!chip) return;
      const key = chip.dataset.filterKey;
      state.filters =
        key === "all"
          ? { sort: "newest" }
          : { ...state.filters, [key]: key === "sort" ? "newest" : "" };
      state.page = 1;
      fillJobFilters(prefix, state.filters);
      onChange();
    });

    container.querySelectorAll("input").forEach((input) => {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          applyFilters();
        }
      });
    });
  }

  function renderJobCard(job, options = {}) {
    const mode = options.mode || "applicant";
    const id = escapeHtml(job.id);
    const isOpen = job.status === "Open";
    const isEmployerView = mode === "employer";
    const showStatusPill = !isOpen && !isEmployerView;
    const canReport = ["applicant", "recommended", "saved"].includes(mode);
    const createdAtMs = job.createdAt ? new Date(job.createdAt).getTime() : 0;
    const isNew = createdAtMs && Date.now() - createdAtMs < 3 * 24 * 60 * 60 * 1000;

    let matchBlock = "";
    if (mode === "recommended" && Array.isArray(job.matchedSkills) && job.matchedSkills.length) {
      const score = Number(job.matchScore) || 0;
      const level = Math.max(1, Math.min(5, Math.ceil(score)));
      matchBlock = `
        <div class="match-block">
          <div class="match-head">
            <strong>Skill match</strong>
            <span class="match-score">${escapeHtml(job.matchScore ?? score)}</span>
          </div>
          <div class="match-meter match-level-${level}" aria-hidden="true"><span></span></div>
          <div class="skill-chips">
            ${job.matchedSkills
              .map((skill) => `<span class="skill-chip">${escapeHtml(skill)}</span>`)
              .join("")}
          </div>
        </div>`;
    }

    const deadlineLine = job.deadline
      ? `Apply by: ${escapeHtml(formatDate(job.deadline))}`
      : "Open until filled";

    const metaLine = `
      <p class="job-meta">
        ${job.category ? `Category: ${escapeHtml(job.category)} &middot; ` : ""}${deadlineLine}
      </p>
    `;

    let actionsMarkup = "";

    if (mode === "viewer") {
      // Employers browsing the public jobs page do not get apply/save/manage buttons here.
      actionsMarkup = "";
    } else if (isEmployerView) {
      const count = Number(job.applicantsCount || 0);
      actionsMarkup = `
        <div class="detail-block">
          <strong>Applicants</strong>
          <p>${count} candidate(s)</p>
        </div>
        <div class="job-actions">
          <div class="job-actions-group">
            <button type="button" class="secondary-btn" data-action="edit-job" data-job-id="${id}">Edit</button>
            ${
              job.status !== "Expired"
                ? `<button type="button" class="secondary-btn" data-action="toggle-job" data-job-id="${id}" data-next-status="${job.status === "Open" ? "Closed" : "Open"}">
                    Mark as ${job.status === "Open" ? "Closed" : "Open"}
                  </button>`
                : ""
            }
            <button type="button" class="danger-btn" data-action="delete-job" data-job-id="${id}">Delete</button>
          </div>
          <span class="${statusClass(job.status)}">${escapeHtml(job.status)}</span>
        </div>
      `;
    } else if (mode === "guest") {
      actionsMarkup = `
        <div class="job-actions">
          <div class="job-actions-group">
            <button type="button" class="primary-btn apply-btn" data-action="login-apply">Login to apply</button>
            <button type="button" class="secondary-btn save-job-btn" data-action="login-save">Login to save</button>
          </div>
        </div>
      `;
    } else {
      let applyLabel = "Apply now";
      let applyDisabled = false;

      if (job.hasApplied) {
        applyLabel = "Applied";
        applyDisabled = true;
      } else if (!isOpen) {
        applyLabel = "Not accepting applications";
        applyDisabled = true;
      }

      const saveLabel =
        mode === "saved" ? "Remove" : job.isSaved ? "Saved \u2713" : "Save job";

      actionsMarkup = `
        ${matchBlock}
        <div class="job-actions">
          <div class="job-actions-group">
            <button type="button" class="primary-btn apply-btn" data-action="apply" data-job-id="${id}" ${applyDisabled ? "disabled" : ""}>
              ${escapeHtml(applyLabel)}
            </button>
            <button type="button" class="secondary-btn save-job-btn" data-action="toggle-save" data-job-id="${id}" aria-pressed="${job.isSaved ? "true" : "false"}">
              ${escapeHtml(saveLabel)}
            </button>
          </div>
          ${
            canReport
              ? `<button type="button" class="link-btn report-job-btn" data-action="report-job" data-job-id="${id}">Report job</button>`
              : ""
          }
        </div>
      `;
    }

    const experience = job.experienceLevel && job.experienceLevel !== "Not Specified"
      ? `<span class="pill muted">${escapeHtml(job.experienceLevel)}</span>`
      : "";
    return `
      <article class="job-card${job.featured ? " featured-card" : ""}${isEmployerView ? " employer-job-card" : ""}" data-job-id="${id}">
        <div class="job-topline">
          <div class="job-pills">
            <span class="pill">${escapeHtml(job.type)}</span>
            ${experience}
            <span class="pill muted">${escapeHtml(job.salary || "Salary not shared")}</span>
            ${job.featured ? '<span class="pill featured-pill">Featured</span>' : ""}
            ${isNew ? '<span class="pill new-pill">New</span>' : ""}
          </div>
          ${
            isEmployerView && job.flagged
              ? '<span class="status expired">Flagged</span>'
              : showStatusPill
                ? `<span class="${statusClass(job.status)}">${escapeHtml(job.status)}</span>`
                : ""
          }
        </div>
        <div class="job-card-head">
          <div class="company-avatar" aria-hidden="true">${escapeHtml(getInitials(job.companyName || "Job"))}</div>
          <div class="job-card-title">
            <h3>${escapeHtml(job.title)}</h3>
            <p class="company-line">${escapeHtml(job.companyName)} - ${escapeHtml(job.location)}</p>
          </div>
        </div>
        <p>${escapeHtml(job.description)}</p>
        ${metaLine}
        <div class="detail-block">
          <strong>Requirements</strong>
          <p>${escapeHtml(job.requirements)}</p>
        </div>
        ${actionsMarkup}
      </article>
    `;
  }

  function skeletonCards(count = 3) {
    const card = `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton sk-line sk-short"></div>
        <div class="skeleton sk-line sk-title"></div>
        <div class="skeleton sk-line"></div>
        <div class="skeleton sk-line"></div>
        <div class="skeleton sk-line sk-medium"></div>
        <div class="skeleton sk-block"></div>
      </div>`;
    return Array.from({ length: count }, () => card).join("");
  }

  const FILTER_NAMES = {
    title: "Title",
    company: "Company",
    location: "Location",
    type: "Type",
    category: "Category",
    experienceLevel: "Experience",
    minSalary: "Min salary",
    maxSalary: "Max salary"
  };

  function renderFilterChips(container, filters = {}) {
    if (!container) return;
    const chips = [];
    Object.entries(FILTER_NAMES).forEach(([key, label]) => {
      const value = String(filters[key] ?? "").trim();
      if (value) {
        const suffix =
          key === "minSalary" ? `${value} LPA+` : key === "maxSalary" ? `up to ${value} LPA` : value;
        chips.push({ key, label: `${label}: ${suffix}` });
      }
    });
    const sort = String(filters.sort ?? "").trim();
    if (sort && sort !== "newest") {
      const sortLabels = {
        oldest: "Oldest first",
        "salary-high": "Salary high to low",
        "salary-low": "Salary low to high",
        "title-asc": "Title A-Z"
      };
      chips.push({ key: "sort", label: `Sort: ${sortLabels[sort] || sort}` });
    }

    if (!chips.length) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = `
      <span class="filter-chips-label">Active filters:</span>
      ${chips
        .map(
          (chip) =>
            `<button type="button" class="filter-chip" data-filter-key="${escapeHtml(chip.key)}">${escapeHtml(chip.label)} <span aria-hidden="true">&times;</span></button>`
        )
        .join("")}
      <button type="button" class="filter-chip filter-chip-clear" data-filter-key="all">Clear all</button>
    `;
  }

  function openReportModal({ jobId, jobTitle, onSubmit }) {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "reportModalTitle");
    backdrop.innerHTML = `
      <div class="modal-card report-modal-card" role="document">
        <div class="modal-head">
          <div>
            <p class="eyebrow">Community safety</p>
            <h3 id="reportModalTitle">Report job</h3>
            <p class="modal-subtitle">Tell us what looks wrong with &ldquo;${escapeHtml(jobTitle || "this job")}&rdquo;.</p>
          </div>
          <button type="button" class="secondary-btn" data-report-close aria-label="Close report form">Close</button>
        </div>
        <form class="report-form">
          <label for="reportReason">Reason for reporting</label>
          <textarea id="reportReason" name="reason" minlength="5" maxlength="500" placeholder="e.g. Fake company, asking for payment, misleading salary..." required></textarea>
          <p class="form-hint">Reports are confidential and reviewed by our moderation team.</p>
          <div class="modal-actions">
            <button type="submit" class="primary-btn" data-report-submit>Submit report</button>
            <button type="button" class="secondary-btn" data-report-close>Cancel</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(backdrop);
    document.body.classList.add("modal-open");

    const reasonInput = backdrop.querySelector("#reportReason");
    const form = backdrop.querySelector(".report-form");
    const submitBtn = backdrop.querySelector("[data-report-submit]");

    function close() {
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      document.body.classList.remove("modal-open");
    }

    function onKey(event) {
      if (event.key === "Escape") close();
    }

    document.addEventListener("keydown", onKey);
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop || event.target.closest("[data-report-close]")) close();
    });

    reasonInput.focus();

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const reason = reasonInput.value.trim();
      if (reason.length < 5) {
        toast("Please enter at least 5 characters describing the issue.", "error");
        reasonInput.focus();
        return;
      }

      setButtonBusy(submitBtn, true, "Submitting...");
      try {
        const data = await onSubmit(reason);
        toast(
          (data && data.message) || "Report submitted. Thank you for helping keep JobHunt safe.",
          "success"
        );
        close();
      } catch (error) {
        setButtonBusy(submitBtn, false);
        toast(error.message || "Unable to submit your report.", "error");
      }
    });

    return { close };
  }

  function openJobReportDialog(button) {
    const card = button.closest(".job-card");
    const title = card && card.querySelector("h3") ? card.querySelector("h3").textContent : "this job";
    openReportModal({
      jobId: button.dataset.jobId,
      jobTitle: title,
      onSubmit: (reason) => JobPortalAPI.reportJob(button.dataset.jobId, { reason })
    });
  }

  function renderPagination(container, pagination, onPage) {
    if (!container) return;
    if (!pagination || !pagination.totalPages || pagination.totalPages <= 1) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = `
      <button type="button" class="secondary-btn" data-page="${pagination.page - 1}" ${pagination.hasPrevPage ? "" : "disabled"}>&#8592; Prev</button>
      <span>Page ${escapeHtml(pagination.page)} of ${escapeHtml(pagination.totalPages)} &middot; ${escapeHtml(pagination.total)} result${pagination.total === 1 ? "" : "s"}</span>
      <button type="button" class="secondary-btn" data-page="${pagination.page + 1}" ${pagination.hasNextPage ? "" : "disabled"}>Next &#8594;</button>
    `;

    container.querySelectorAll("button[data-page]").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.disabled) return;
        onPage(Number(button.dataset.page));
      });
    });
  }

  function rangeText(pagination, count) {
    const from = (pagination.page - 1) * pagination.limit + 1;
    const to = from + count - 1;
    return `Showing ${from}\u2013${to} of ${pagination.total}`;
  }

  function notificationGroupLabel(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Earlier";
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const diffDays = Math.round((startOfToday - startOfDate) / (24 * 60 * 60 * 1000));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    return formatDate(value);
  }

  function renderNotificationList(container, notifications) {
    if (!container) return;
    if (!notifications.length) {
      container.innerHTML =
        '<div class="empty-state notification-empty"><span class="notification-empty-icon" aria-hidden="true">&#10003;</span><p>No notifications yet. You are all caught up.</p></div>';
      return;
    }

    const groups = [];
    notifications.forEach((notification) => {
      const label = notificationGroupLabel(notification.createdAt);
      let group = groups[groups.length - 1];
      if (!group || group.label !== label) {
        group = { label, items: [] };
        groups.push(group);
      }
      group.items.push(notification);
    });

    container.innerHTML = groups
      .map(
        (group) => `
          <div class="notification-group">
            <h4 class="notification-group-title">${escapeHtml(group.label)}</h4>
            <div class="notification-list">
              ${group.items
                .map((notification) => {
                  const typeKey = ["application_submitted", "application_status", "job_removed"].includes(
                    notification.type
                  )
                    ? notification.type
                    : "default";
                  return `
                    <div class="notification-item ${notification.read ? "" : "unread"}">
                      <span class="notification-icon type-${typeKey}" aria-hidden="true"></span>
                      <div class="notification-copy">
                        <strong>${escapeHtml(notification.title)}</strong>
                        <p>${escapeHtml(notification.message)}</p>
                        <small>${escapeHtml(formatDateTime(notification.createdAt))}</small>
                      </div>
                      ${
                        notification.read
                          ? '<span class="notification-read-tag">Read</span>'
                          : `<button type="button" class="secondary-btn mark-read-btn" data-notification-id="${escapeHtml(notification.id)}">Mark read</button>`
                      }
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `
      )
      .join("");
  }

  function createNotificationsPanel({ list, pagination, badge, markAllButton, onUpdate }) {
    let currentPage = 1;
    let unreadCount = 0;
    let totalCount = null;

    function emitUpdate() {
      if (typeof onUpdate === "function") {
        onUpdate({ unreadCount, total: totalCount });
      }
    }

    function updateBadge(count) {
      unreadCount = Number(count) || 0;
      if (badge) {
        if (unreadCount > 0) {
          badge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
          badge.hidden = false;
        } else {
          badge.textContent = "";
          badge.hidden = true;
        }
      }
      if (markAllButton) markAllButton.disabled = unreadCount === 0;
      emitUpdate();
    }

    async function load(page = currentPage) {
      currentPage = Math.max(1, Number(page) || 1);
      try {
        const data = await JobPortalAPI.getNotifications({ page: currentPage, limit: 10 });

        if (currentPage > 1 && !data.notifications.length && data.pagination.total > 0) {
          return load(currentPage - 1);
        }

        totalCount =
          data.pagination && typeof data.pagination.total === "number"
            ? data.pagination.total
            : null;
        updateBadge(data.unreadCount);
        renderNotificationList(list, data.notifications);
        renderPagination(pagination, data.pagination, (nextPage) => load(nextPage));
      } catch (error) {
        toast(error.message || "Unable to load notifications.", "error");
        if (list) {
          list.innerHTML = '<div class="empty-state">Unable to load notifications right now.</div>';
        }
      }
    }

    if (list) {
      list.addEventListener("click", async (event) => {
        const button = event.target.closest(".mark-read-btn");
        if (!button || button.disabled) return;
        setButtonBusy(button, true, "Marking...");
        try {
          const data = await JobPortalAPI.markNotificationRead(button.dataset.notificationId);
          updateBadge(data.unreadCount);
          await load(currentPage);
        } catch (error) {
          setButtonBusy(button, false);
          toast(error.message || "Unable to update the notification.", "error");
        }
      });
    }

    if (markAllButton) {
      markAllButton.addEventListener("click", async () => {
        if (markAllButton.disabled) return;
        setButtonBusy(markAllButton, true, "Marking all...");
        try {
          const data = await JobPortalAPI.markAllNotificationsRead();
          updateBadge(0);
          toast(
            data.modifiedCount ? "All notifications marked as read." : "You are all caught up.",
            "success"
          );
          await load(1);
        } catch (error) {
          toast(error.message || "Unable to update notifications.", "error");
        } finally {
          setButtonBusy(markAllButton, false);
          markAllButton.disabled = unreadCount === 0;
        }
      });
    }

    return {
      load,
      reload: () => load(currentPage),
      updateBadge
    };
  }

  function initDashboardShell({ onNavigate } = {}) {
    const profileBtn = document.getElementById("profileBtn");
    const profileMenu = document.getElementById("profileMenu");
    const logoutBtn = document.getElementById("logoutBtn");
    const sidebarLinks = document.querySelectorAll(".sidebar a, .nav-links a[href^='#']");
    const sections = document.querySelectorAll(".section");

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

      return target;
    }

    sidebarLinks.forEach((link) => {
      link.addEventListener("click", (event) => {
        const href = link.getAttribute("href");
        if (!href || !href.startsWith("#")) return;
        event.preventDefault();
        const target = activateSection(href.slice(1));
        if (onNavigate) onNavigate(target);
        profileMenu.classList.remove("open");
      });
    });

    window.addEventListener("hashchange", () => {
      const target = activateSection(window.location.hash.slice(1) || "overview");
      if (onNavigate) onNavigate(target);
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

    return { activateSection, sections };
  }

  async function requireDashboardUser(requiredRole, getRedirectPath) {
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
        return null;
      }
    }

    if (!user) {
      window.location.replace(JobPortalAPI.loginUrlForCurrentPage());
      return null;
    }

    if (user.role !== requiredRole) {
      window.location.replace(getRedirectPath(user));
      return null;
    }

    return user;
  }

  return {
    PROFILE_ICONS,
    escapeHtml,
    formatDate,
    formatDateTime,
    getInitials,
    statusClass,
    toast,
    setButtonBusy,
    jobFilterBarMarkup,
    readJobFilters,
    fillJobFilters,
    hasActiveJobFilters,
    initJobFilters,
    renderJobCard,
    skeletonCards,
    renderFilterChips,
    openReportModal,
    openJobReportDialog,
    renderPagination,
    rangeText,
    createNotificationsPanel,
    initDashboardShell,
    requireDashboardUser
  };
})();

window.JobPortalAPI = JobPortalAPI;
window.JobPortalStore = JobPortalStore;
window.JobPortalUI = JobPortalUI;
