(() => {
  const PAGE_LIMIT = 6;

  const jobsList = document.getElementById("jobsList");
  const jobsSummary = document.getElementById("jobsSummary");
  const jobsPagination = document.getElementById("jobsPagination");
  const jobsFilters = document.getElementById("jobsFilters");
  const jobsFilterChips = document.getElementById("jobsFilterChips");
  const jobsActionBtn = document.getElementById("jobsActionBtn");

  let currentUser = null;

  function readUrlState() {
    const params = new URLSearchParams(window.location.search);
    return {
      filters: {
        title: params.get("title") || "",
        company: params.get("company") || "",
        location: params.get("location") || "",
        type: params.get("type") || "",
        category: params.get("category") || "",
        experienceLevel: params.get("experienceLevel") || "",
        minSalary: params.get("minSalary") || "",
        maxSalary: params.get("maxSalary") || "",
        sort: params.get("sort") || "newest"
      },
      page: Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1)
    };
  }

  const state = readUrlState();

  function hasActiveFilters() {
    return Object.entries(state.filters).some(([key, value]) => {
      const text = String(value ?? "").trim();
      if (!text) return false;
      if (key === "sort" && text === "newest") return false;
      return true;
    });
  }

  function syncUrl() {
    const params = new URLSearchParams();
    Object.entries(state.filters).forEach(([key, value]) => {
      const text = String(value ?? "").trim();
      if (!text) return;
      if (key === "sort" && text === "newest") return;
      params.set(key, text);
    });
    if (state.page > 1) params.set("page", String(state.page));
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }

  async function resolveUser() {
    if (!JobPortalAPI.getToken()) return null;
    try {
      return await JobPortalAPI.fetchCurrentUser();
    } catch (error) {
      // Network issues: fall back to the cached session for rendering.
      return JobPortalAPI.getCurrentUser();
    }
  }

  function renderSummary(pagination, count) {
    if (!pagination || !pagination.total || !count) {
      jobsSummary.textContent = "";
      return;
    }
    const from = (pagination.page - 1) * pagination.limit + 1;
    const to = from + count - 1;
    jobsSummary.textContent = `Showing ${from}\u2013${to} of ${pagination.total} open job${pagination.total === 1 ? "" : "s"}`;
  }

  async function loadJobs() {
    syncUrl();
    JobPortalUI.renderFilterChips(jobsFilterChips, state.filters);
    jobsSummary.textContent = "Loading jobs...";
    jobsList.innerHTML = JobPortalUI.skeletonCards(3);
    JobPortalUI.renderPagination(jobsPagination, null, () => {});

    try {
      const data = await JobPortalAPI.listJobs({
        ...state.filters,
        page: state.page,
        limit: PAGE_LIMIT
      });
      const jobs = data.jobs || [];
      const pagination = data.pagination;

      if (!jobs.length && state.page > 1 && pagination && pagination.total > 0) {
        state.page = Math.max(1, pagination.totalPages);
        return loadJobs();
      }

      renderSummary(pagination, jobs.length);

      if (!jobs.length) {
        jobsList.innerHTML = `<div class="empty-state card-span">${
          hasActiveFilters()
            ? "No open jobs match your search. Try changing or clearing the filters."
            : "No open jobs yet. Check back soon."
        }</div>`;
        return;
      }

      let mode = "guest";
      if (currentUser) mode = currentUser.role === "applicant" ? "applicant" : "viewer";

      jobsList.innerHTML = jobs.map((job) => JobPortalUI.renderJobCard(job, { mode })).join("");
      JobPortalUI.renderPagination(jobsPagination, pagination, (page) => {
        state.page = page;
        loadJobs();
      });
    } catch (error) {
      jobsList.innerHTML = `<div class="empty-state card-span">${JobPortalUI.escapeHtml(
        error.message || "Unable to load jobs right now."
      )}</div>`;
      JobPortalUI.toast(error.message || "Unable to load jobs right now.", "error");
    }
  }

  function setupFilters() {
    jobsFilters.innerHTML = JobPortalUI.jobFilterBarMarkup("jobsFilter");
    JobPortalUI.fillJobFilters("jobsFilter", state.filters);

    const applyBtn = jobsFilters.querySelector('[data-filter-role="apply"]');
    const resetBtn = jobsFilters.querySelector('[data-filter-role="reset"]');

    const applyFilters = () => {
      state.filters = JobPortalUI.readJobFilters("jobsFilter");
      state.page = 1;
      loadJobs();
    };

    applyBtn.addEventListener("click", applyFilters);
    resetBtn.addEventListener("click", () => {
      state.filters = { sort: "newest" };
      state.page = 1;
      JobPortalUI.fillJobFilters("jobsFilter", state.filters);
      loadJobs();
    });

    jobsFilterChips.addEventListener("click", (event) => {
      const chip = event.target.closest("button[data-filter-key]");
      if (!chip) return;
      const key = chip.dataset.filterKey;
      state.filters =
        key === "all"
          ? { sort: "newest" }
          : { ...state.filters, [key]: key === "sort" ? "newest" : "" };
      state.page = 1;
      JobPortalUI.fillJobFilters("jobsFilter", state.filters);
      loadJobs();
    });

    jobsFilters.querySelectorAll("input").forEach((input) => {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          applyFilters();
        }
      });
    });
  }

  jobsActionBtn.addEventListener("click", () => {
    if (currentUser) {
      window.location.href = JobPortalStore.getDashboardPath(currentUser);
    } else {
      window.location.href = "login.html";
    }
  });

  jobsList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;

    const action = button.dataset.action;

    if (action === "login-apply" || action === "login-save") {
      window.location.href = JobPortalAPI.loginUrlForCurrentPage();
      return;
    }

    if (!currentUser) return;

    if (action === "apply") {
      JobPortalUI.setButtonBusy(button, true, "Applying...");
      try {
        const data = await JobPortalAPI.applyToJob(button.dataset.jobId);
        JobPortalUI.toast(data.message || "Application submitted successfully.", "success");
        await loadJobs();
      } catch (error) {
        JobPortalUI.setButtonBusy(button, false);
        JobPortalUI.toast(error.message || "Unable to apply for this job.", "error");
        if (error.status === 400 && /resume/i.test(error.message || "")) {
          if (window.confirm("Please upload a resume in your profile before applying. Open your profile now?")) {
            window.location.href = "Applicant-dashboard.html#profile";
          }
        }
      }
      return;
    }

    if (action === "toggle-save") {
      const jobId = button.dataset.jobId;
      const isSaved = button.getAttribute("aria-pressed") === "true";
      JobPortalUI.setButtonBusy(button, true, isSaved ? "Removing..." : "Saving...");
      try {
        const data = isSaved ? await JobPortalAPI.unsaveJob(jobId) : await JobPortalAPI.saveJob(jobId);
        JobPortalUI.toast(
          data.message || (data.saved ? "Job saved successfully." : "Job removed from saved jobs."),
          "success"
        );
        await loadJobs();
      } catch (error) {
        JobPortalUI.setButtonBusy(button, false);
        JobPortalUI.toast(error.message || "Unable to update saved jobs.", "error");
      }
      return;
    }

    if (action === "report-job") {
      const card = button.closest(".job-card");
      const title = card && card.querySelector("h3") ? card.querySelector("h3").textContent : "this job";
      JobPortalUI.openReportModal({
        jobId: button.dataset.jobId,
        jobTitle: title,
        onSubmit: (reason) => JobPortalAPI.reportJob(button.dataset.jobId, { reason })
      });
    }
  });

  (async function init() {
    currentUser = await resolveUser();
    jobsActionBtn.textContent = currentUser ? "Dashboard" : "Login";
    setupFilters();
    await loadJobs();
  })();
})();
