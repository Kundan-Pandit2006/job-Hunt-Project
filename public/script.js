// =========================
// GUEST EXPLORE PROMPT
// =========================
const JobHuntGuestGate = (() => {
  const backdrop = document.getElementById("guestGate");
  const closeBtn = document.getElementById("guestGateClose");
  const registerLink = document.getElementById("guestGateRegister");
  const loginLink = document.getElementById("guestGateLogin");
  const continueLink = document.getElementById("guestGateContinue");
  let pendingUrl = "jobs.html";
  let lastTrigger = null;

  function isGuest() {
    return !window.JobPortalAPI || !JobPortalAPI.getToken();
  }

  function closeMobileNav() {
    const navToggle = document.getElementById("navToggle");
    const primaryNav = document.getElementById("primaryNav");
    if (!primaryNav || !navToggle) return;
    primaryNav.classList.remove("open");
    navToggle.classList.remove("active");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Open navigation");
  }

  function focusElement(element) {
    if (element && typeof element.focus === "function") element.focus();
  }

  function open(url = "jobs.html", trigger = null) {
    if (!backdrop) return;
    pendingUrl = url || "jobs.html";
    lastTrigger =
      trigger instanceof HTMLElement
        ? trigger
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

    if (loginLink) {
      loginLink.href = `login.html?next=${encodeURIComponent(pendingUrl)}`;
    }
    if (registerLink) registerLink.href = "register.html";
    if (continueLink) continueLink.href = pendingUrl;

    closeMobileNav();
    backdrop.hidden = false;
    document.body.classList.add("modal-open");
    focusElement(registerLink || closeBtn);
  }

  function close() {
    if (!backdrop || backdrop.hidden) return;
    backdrop.hidden = true;
    document.body.classList.remove("modal-open");
    const trigger = lastTrigger;
    lastTrigger = null;
    if (trigger && document.contains(trigger)) focusElement(trigger);
  }

  if (!backdrop) return { isGuest, open, close };

  closeBtn?.addEventListener("click", close);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) close();
  });

  document.addEventListener("keydown", (event) => {
    if (backdrop.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = Array.from(
      backdrop.querySelectorAll('a[href], button:not([disabled])')
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  function jobsDestination(href) {
    if (!href) return null;
    try {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return null;
      const page = url.pathname.split("/").pop();
      if (page !== "jobs.html" && page !== "jobs") return null;
      return `${page}${url.search}${url.hash}`;
    } catch (error) {
      return null;
    }
  }

  document.addEventListener(
    "click",
    (event) => {
      if (!isGuest() || event.defaultPrevented) return;
      if (event.button !== undefined && event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target instanceof Element ? event.target : null;
      const link = target ? target.closest("a[href]") : null;
      if (!link || backdrop.contains(link)) return;
      if (link.target && link.target !== "_self") return;

      const destination = jobsDestination(link.getAttribute("href"));
      if (!destination) return;

      event.preventDefault();
      open(destination, link);
    },
    true
  );

  return { isGuest, open, close };
})();

// =========================
// MOBILE NAVIGATION & FOOTER YEAR
// =========================
(() => {
  const navToggle = document.getElementById("navToggle");
  const primaryNav = document.getElementById("primaryNav");
  const footerYear = document.getElementById("footerYear");

  if (footerYear) footerYear.textContent = String(new Date().getFullYear());

  if (!navToggle || !primaryNav) return;

  function closeNav() {
    primaryNav.classList.remove("open");
    navToggle.classList.remove("active");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Open navigation");
  }

  navToggle.addEventListener("click", () => {
    const isOpen = primaryNav.classList.toggle("open");
    navToggle.classList.toggle("active", isOpen);
    navToggle.setAttribute("aria-expanded", String(isOpen));
    navToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });

  primaryNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeNav);
  });

  document.addEventListener("click", (event) => {
    if (!primaryNav.classList.contains("open")) return;
    if (primaryNav.contains(event.target) || navToggle.contains(event.target)) return;
    closeNav();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNav();
  });
})();

// =========================
// TESTIMONIAL & CATEGORY SLIDERS
// =========================
(() => {
  const testimonialContainer = document.getElementById("testimonialContainer");
  const categoryContainer = document.getElementById("categoryContainer");

  function scrollContainer(container, direction) {
    if (!container) return;
    const card = container.querySelector(".category-card, .testimonial-card");
    const amount = card
      ? card.getBoundingClientRect().width + 24
      : container.offsetWidth / 3;
    container.scrollBy({
      left: direction * amount,
      behavior: "smooth"
    });
  }

  document.getElementById("testimonialNext")?.addEventListener("click", () => {
    scrollContainer(testimonialContainer, 1);
  });
  document.getElementById("testimonialPrev")?.addEventListener("click", () => {
    scrollContainer(testimonialContainer, -1);
  });
  document.getElementById("categoryNext")?.addEventListener("click", () => {
    scrollContainer(categoryContainer, 1);
  });
  document.getElementById("categoryPrev")?.addEventListener("click", () => {
    scrollContainer(categoryContainer, -1);
  });

  // Category cards link to the jobs page filtered by category.
  document.querySelectorAll(".category-card[data-category]").forEach((card) => {
    const openCategory = () => {
      const category = card.dataset.category;
      const url = `jobs.html?category=${encodeURIComponent(category)}`;
      if (JobHuntGuestGate.isGuest()) {
        JobHuntGuestGate.open(url, card);
        return;
      }
      window.location.href = url;
    };
    card.addEventListener("click", openCategory);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openCategory();
      }
    });
  });
})();

// =========================
// HERO SEARCH
// =========================
(() => {
  const heroTitle = document.getElementById("heroTitle");
  const heroLocation = document.getElementById("heroLocation");
  const heroCategory = document.getElementById("heroCategory");
  const heroSearchBtn = document.getElementById("heroSearchBtn");

  if (heroCategory && typeof JOB_CATEGORIES !== "undefined") {
    JOB_CATEGORIES.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      heroCategory.appendChild(option);
    });
  }

  function searchJobs(options = {}) {
    const params = new URLSearchParams();
    const title = heroTitle ? heroTitle.value.trim() : "";
    const location = heroLocation ? heroLocation.value.trim() : "";
    const category = heroCategory ? heroCategory.value : "";
    if (title) params.set("title", title);
    if (location) params.set("location", location);
    if (category) params.set("category", category);
    const query = params.toString();
    const targetUrl = `jobs.html${query ? `?${query}` : ""}`;
    const isGeneralExplore = !title && !location && !category;

    if (JobHuntGuestGate.isGuest() && (isGeneralExplore || options.requireAuth)) {
      JobHuntGuestGate.open(targetUrl, options.trigger || heroSearchBtn);
      return;
    }

    window.location.href = targetUrl;
  }

  if (heroSearchBtn) heroSearchBtn.addEventListener("click", () => searchJobs());
  [heroTitle, heroLocation, heroCategory].forEach((field) => {
    if (!field) return;
    field.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        searchJobs();
      }
    });
  });

  document.querySelectorAll(".search-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (heroTitle) heroTitle.value = chip.dataset.searchTitle || "";
      if (heroLocation) heroLocation.value = chip.dataset.searchLocation || "";
      if (heroCategory) heroCategory.value = chip.dataset.searchCategory || "";
      searchJobs({ requireAuth: true, trigger: chip });
    });
  });
})();

// =========================
// NAVBAR LINKS & SESSION STATE
// =========================
(() => {
  const navLinks = document.querySelectorAll(".nav-links a");
  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
    });
  });

  const loginLink = document.querySelector("#loginBtn a");
  const employerLink = document.getElementById("employerLink");
  const postedJobsLink = document.getElementById("postedJobsLink");
  const historyLink = document.getElementById("historyLink");
  const heroPostJobLink = document.getElementById("heroPostJobLink");

  function loginUrl(next) {
    return `login.html?next=${encodeURIComponent(next)}`;
  }

  function applyUser(user) {
    if (user) {
      const dashboardPath = JobPortalStore.getDashboardPath(user);
      if (loginLink) {
        loginLink.textContent = "Dashboard";
        loginLink.href = dashboardPath;
      }
      if (employerLink) {
        employerLink.href =
          user.role === "admin"
            ? "admin-dashboard.html#jobs"
            : user.role === "employer"
              ? "employer-dashboard.html#post-job"
              : "Applicant-dashboard.html#open-jobs";
      }
      if (postedJobsLink) {
        postedJobsLink.href =
          user.role === "admin"
            ? "admin-dashboard.html#jobs"
            : user.role === "employer"
              ? "employer-dashboard.html#posted-jobs"
              : "Applicant-dashboard.html";
      }
      if (historyLink) {
        historyLink.href =
          user.role === "admin"
            ? "admin-dashboard.html#applications"
            : user.role === "employer"
              ? "employer-dashboard.html#applications"
              : "Applicant-dashboard.html#applications";
      }
      if (heroPostJobLink) {
        if (user.role === "employer") {
          heroPostJobLink.textContent = "Post a job";
          heroPostJobLink.href = "employer-dashboard.html#post-job";
        } else if (user.role === "admin") {
          heroPostJobLink.textContent = "Manage jobs";
          heroPostJobLink.href = "admin-dashboard.html#jobs";
        } else {
          heroPostJobLink.textContent = "Open job dashboard";
          heroPostJobLink.href = "Applicant-dashboard.html#open-jobs";
        }
      }
    } else {
      if (loginLink) {
        loginLink.textContent = "Login";
        loginLink.href = "login.html";
      }
      if (employerLink) employerLink.href = loginUrl("employer-dashboard.html#post-job");
      if (postedJobsLink) postedJobsLink.href = loginUrl("employer-dashboard.html#posted-jobs");
      if (historyLink) historyLink.href = loginUrl("Applicant-dashboard.html#applications");
      if (heroPostJobLink) {
        heroPostJobLink.textContent = "Post a job";
        heroPostJobLink.href = loginUrl("employer-dashboard.html#post-job");
      }
    }
  }

  applyUser(JobPortalAPI.getToken() ? JobPortalAPI.getCurrentUser() : null);

  // Re-validate the cached session with the server (clears stale tokens).
  JobPortalAPI.fetchCurrentUser()
    .then((user) => applyUser(user))
    .catch(() => {
      // Network errors leave the cached state in place.
    });
})();

// =========================
// NEWSLETTER
// =========================
(() => {
  const newsletterForm = document.getElementById("newsletterForm");
  if (!newsletterForm) return;

  const emailInput = document.getElementById("newsletterEmail");
  const newsletterBtn = document.getElementById("newsletterBtn");
  const statusBox = document.getElementById("newsletterStatus");

  function setStatus(message, type) {
    if (!statusBox) return;
    statusBox.textContent = message;
    statusBox.className = `newsletter-status${type ? ` ${type}` : ""}`;
  }

  newsletterForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = emailInput ? emailInput.value.trim() : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus("Please enter a valid email address.", "error");
      return;
    }

    JobPortalUI.setButtonBusy(newsletterBtn, true, "Subscribing...");
    setStatus("Subscribing...", "");
    try {
      const data = await JobPortalAPI.subscribeNewsletter(email);
      setStatus(data.message, "success");
      newsletterForm.reset();
    } catch (error) {
      setStatus(error.message, "error");
    } finally {
      JobPortalUI.setButtonBusy(newsletterBtn, false);
    }
  });
})();

// =========================
// HOME PAGE LIVE DATA
// =========================
(() => {
  const featuredGrid = document.getElementById("featuredJobsGrid");
  if (!featuredGrid || !window.JobPortalAPI || !window.JobPortalUI) return;

  const api = window.JobPortalAPI;
  const ui = window.JobPortalUI;
  const esc = ui.escapeHtml;

  const companyTrack = document.getElementById("companyTrack");
  const statOpenJobs = document.getElementById("statOpenJobs");
  const statCompanies = document.getElementById("statCompanies");
  const statCategories = document.getElementById("statCategories");
  const categoryCountNodes = Array.from(document.querySelectorAll("[data-category-count]"));
  const initialSkeleton = featuredGrid.innerHTML;

  function formatNumber(value) {
    return (Number(value) || 0).toLocaleString("en-US");
  }

  function renderCompanies(companyMap) {
    if (!companyTrack) return;
    if (!companyMap.size) {
      companyTrack.innerHTML = `
        <div class="companies-empty">
          <span>No open roles yet &mdash; new opportunities are added regularly.</span>
          <a class="companies-empty-link" href="jobs.html">Browse jobs</a>
        </div>`;
      return;
    }

    const companies = Array.from(companyMap.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 12);

    companyTrack.innerHTML = companies
      .map(([name, count]) => {
        const href = `jobs.html?company=${encodeURIComponent(name)}`;
        return `
          <a class="hiring-company" href="${esc(href)}">
            <span class="hiring-company-avatar" aria-hidden="true">${esc(ui.getInitials(name))}</span>
            <span class="hiring-company-info">
              <strong>${esc(name)}</strong>
              <small>${count} open role${count === 1 ? "" : "s"}</small>
            </span>
          </a>`;
      })
      .join("");
  }

  function updateCategoryCounts(categoryMap) {
    categoryCountNodes.forEach((node) => {
      const card = node.closest(".category-card");
      const category = card ? card.dataset.category : node.dataset.categoryCount;
      const count = categoryMap.get(category) || 0;
      node.textContent = count > 0
        ? `${formatNumber(count)} open role${count === 1 ? "" : "s"}`
        : "No open roles yet";
      node.classList.toggle("has-openings", count > 0);
    });
  }

  function renderFeaturedJobCard(job) {
    const skills = Array.isArray(job.skills) ? job.skills.filter(Boolean).slice(0, 4) : [];
    const titleQuery = encodeURIComponent(job.title || "");
    const deadlineText = job.deadline
      ? `Apply by ${esc(ui.formatDate(job.deadline))}`
      : "Open until filled";

    return `
      <article class="featured-job-card${job.featured ? " is-featured" : ""}">
        <div class="featured-job-head">
          <span class="featured-job-avatar" aria-hidden="true">${esc(ui.getInitials(job.companyName || "Job"))}</span>
          <div class="featured-job-heading">
            <h3>${esc(job.title || "Untitled role")}</h3>
            <p>${esc(job.companyName || "Company")}${job.location ? ` &middot; ${esc(job.location)}` : ""}</p>
          </div>
          ${job.featured ? '<span class="job-badge">Featured</span>' : ""}
        </div>
        <div class="job-tag-row">
          <span class="job-tag">${esc(job.type || "Job")}</span>
          ${job.category ? `<span class="job-tag">${esc(job.category)}</span>` : ""}
          <span class="job-tag salary">${esc(job.salary || "Salary not shared")}</span>
        </div>
        <p class="job-desc">${esc(job.description || "No description provided.")}</p>
        ${
          skills.length
            ? `<div class="job-skill-row">${skills
                .map((skill) => `<span class="job-skill">${esc(skill)}</span>`)
                .join("")}</div>`
            : ""
        }
        <div class="featured-job-footer">
          <span class="job-deadline">${deadlineText}</span>
          <a class="job-view-link" href="jobs.html?title=${esc(titleQuery)}">View role <span aria-hidden="true">&rarr;</span></a>
        </div>
      </article>`;
  }

  function renderFeaturedJobs(jobs) {
    if (!jobs.length) {
      featuredGrid.innerHTML = `
        <div class="featured-jobs-empty">
          <span class="featured-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="7" width="18" height="13" rx="2"></rect>
              <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              <path d="M3 13h18"></path>
            </svg>
          </span>
          <h3>No open roles yet</h3>
          <p>New opportunities are posted regularly. Check back soon or post the first role as an employer.</p>
          <a class="outline-link" href="jobs.html">Browse jobs</a>
        </div>`;
      return;
    }

    const sorted = [...jobs]
      .sort((a, b) => {
        const featuredDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        if (featuredDiff) return featuredDiff;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      })
      .slice(0, 6);

    featuredGrid.innerHTML = sorted.map(renderFeaturedJobCard).join("");
  }

  function renderLoadError() {
    if (statOpenJobs) statOpenJobs.textContent = "\u2014";
    if (statCompanies) statCompanies.textContent = "\u2014";
    if (statCategories) statCategories.textContent = "\u2014";

    if (companyTrack) {
      companyTrack.innerHTML = '<span class="company-placeholder">Unable to load hiring teams right now.</span>';
    }

    categoryCountNodes.forEach((node) => {
      node.textContent = "Explore roles";
      node.classList.remove("has-openings");
    });

    featuredGrid.innerHTML = `
      <div class="featured-jobs-empty">
        <h3>Unable to load jobs right now</h3>
        <p>Please check your connection and try again in a moment.</p>
        <button type="button" class="outline-link retry-jobs-btn" data-action="retry-home-jobs">Try again</button>
      </div>`;
  }

  async function loadHomeJobs() {
    featuredGrid.innerHTML = initialSkeleton;
    featuredGrid.setAttribute("aria-busy", "true");

    try {
      const data = await api.listJobs({ page: 1, limit: 50, sort: "newest" });
      const jobs = Array.isArray(data.jobs) ? data.jobs : [];
      const total =
        data.pagination && typeof data.pagination.total === "number"
          ? data.pagination.total
          : jobs.length;
      const sampled = total > jobs.length;

      const companyMap = new Map();
      const categoryMap = new Map();

      jobs.forEach((job) => {
        const company = String(job.companyName || "").trim();
        if (company) companyMap.set(company, (companyMap.get(company) || 0) + 1);
        const category = String(job.category || "").trim();
        if (category) categoryMap.set(category, (categoryMap.get(category) || 0) + 1);
      });

      if (statOpenJobs) statOpenJobs.textContent = formatNumber(total);
      if (statCompanies) {
        statCompanies.textContent = `${formatNumber(companyMap.size)}${sampled && companyMap.size ? "+" : ""}`;
      }
      if (statCategories) {
        statCategories.textContent = `${formatNumber(categoryMap.size)}${sampled && categoryMap.size ? "+" : ""}`;
      }

      renderCompanies(companyMap);
      updateCategoryCounts(categoryMap);
      renderFeaturedJobs(jobs);
    } catch (error) {
      renderLoadError();
    } finally {
      featuredGrid.setAttribute("aria-busy", "false");
    }
  }

  featuredGrid.addEventListener("click", (event) => {
    const retryButton = event.target.closest('[data-action="retry-home-jobs"]');
    if (!retryButton) return;
    loadHomeJobs();
  });

  loadHomeJobs();
})();
