const applicant = JobPortalStore.getCurrentUser();

if (!applicant || applicant.role !== "applicant") {
  window.location.href = "login.html";
} else {
  const profileBtn = document.getElementById("profileBtn");
  const profileMenu = document.getElementById("profileMenu");
  const sidebarLinks = document.querySelectorAll(".sidebar a, .nav-links a[href^='#']");
  const sections = document.querySelectorAll(".section");
  const profileForm = document.getElementById("profileForm");

  function formatDate(value) {
    return new Date(value).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function getInitials(name) {
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
  }

  function activateSection(sectionId) {
    sections.forEach((section) => {
      section.classList.toggle("active", section.id === sectionId);
    });

    sidebarLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === `#${sectionId}`);
    });
  }

  function statusClass(status) {
    return `status ${status.toLowerCase().replace(/\s+/g, "-")}`;
  }

  function renderProfile(user) {
    document.getElementById("menuName").textContent = user.name;
    document.getElementById("menuRole").textContent = user.title || "Applicant";
    document.getElementById("overviewHeading").textContent = `Welcome, ${user.name}`;
    profileBtn.textContent = getInitials(user.name || "AP");

    document.getElementById("name").value = user.name || "";
    document.getElementById("email").value = user.email || "";
    document.getElementById("title").value = user.title || "";
    document.getElementById("location").value = user.location || "";
    document.getElementById("phone").value = user.phone || "";
    document.getElementById("experience").value = user.experience || "";
    document.getElementById("skills").value = user.skills || "";
    document.getElementById("bio").value = user.bio || "";
  }

  function renderOverview(applications, jobs) {
    const interviews = applications.filter((item) => item.status === "Interview Scheduled").length;
    const stats = [
      { label: "Applications", value: applications.length },
      { label: "Interviews", value: interviews },
      { label: "Open jobs", value: jobs.length }
    ];

    document.getElementById("overviewStats").innerHTML = stats
      .map((item) => `
        <div class="stat-card">
          <h3>${item.label}</h3>
          <p>${item.value}</p>
        </div>
      `)
      .join("");

    const recentApplications = document.getElementById("recentApplications");
    if (!applications.length) {
      recentApplications.className = "stack-list empty-state";
      recentApplications.textContent = "No applications yet. Start with the Open Jobs section.";
      return;
    }

    recentApplications.className = "stack-list";
    recentApplications.innerHTML = applications
      .slice(0, 3)
      .map((item) => `
        <div class="list-row">
          <div>
            <strong>${item.job.title}</strong>
            <p>${item.job.companyName} - ${item.job.location}</p>
          </div>
          <span class="${statusClass(item.status)}">${item.status}</span>
        </div>
      `)
      .join("");
  }

  function renderOpenJobs(user, applications) {
    const jobs = JobPortalStore.getJobs().filter((job) => job.status === "Open");
    const appliedIds = new Set(applications.map((item) => item.jobId));
    document.getElementById("openJobsCount").textContent = jobs.length;

    const container = document.getElementById("openJobsList");
    if (!jobs.length) {
      container.innerHTML = '<div class="empty-state card-span">No jobs have been posted yet.</div>';
      return;
    }

    container.innerHTML = jobs
      .map((job) => {
        const alreadyApplied = appliedIds.has(job.id);
        return `
          <article class="job-card">
            <div class="job-topline">
              <span class="pill">${job.type}</span>
              <span class="pill muted">${job.salary || "Salary not shared"}</span>
            </div>
            <h3>${job.title}</h3>
            <p class="company-line">${job.companyName} - ${job.location}</p>
            <p>${job.description}</p>
            <div class="detail-block">
              <strong>Requirements</strong>
              <p>${job.requirements}</p>
            </div>
            <button class="primary-btn apply-btn" data-job-id="${job.id}" ${alreadyApplied ? "disabled" : ""}>
              ${alreadyApplied ? "Applied" : "Apply now"}
            </button>
          </article>
        `;
      })
      .join("");

    container.querySelectorAll(".apply-btn").forEach((button) => {
      button.addEventListener("click", () => {
        const result = JobPortalStore.applyToJob(button.dataset.jobId, user.id);
        alert(result.message);
        renderDashboard();
      });
    });
  }

  function renderApplications(applications) {
    const table = document.getElementById("applicationsTable");
    if (!applications.length) {
      table.innerHTML = '<tr><td colspan="4" class="empty-cell">No applications found.</td></tr>';
      return;
    }

    table.innerHTML = applications
      .map((item) => `
        <tr>
          <td>${item.job.title}</td>
          <td>${item.job.companyName}</td>
          <td>${formatDate(item.appliedAt)}</td>
          <td><span class="${statusClass(item.status)}">${item.status}</span></td>
        </tr>
      `)
      .join("");
  }

  function renderDashboard() {
    const user = JobPortalStore.getCurrentUser();
    const applications = JobPortalStore.getApplicantApplications(user.id);
    const jobs = JobPortalStore.getJobs().filter((job) => job.status === "Open");

    renderProfile(user);
    renderOverview(applications, jobs);
    renderOpenJobs(user, applications);
    renderApplications(applications);
  }

  profileBtn.addEventListener("click", () => {
    profileMenu.classList.toggle("open");
  });

  document.addEventListener("click", (event) => {
    if (!profileBtn.contains(event.target) && !profileMenu.contains(event.target)) {
      profileMenu.classList.remove("open");
    }
  });

  sidebarLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");
      if (!href.startsWith("#")) {
        return;
      }

      event.preventDefault();
      activateSection(href.slice(1));
      profileMenu.classList.remove("open");
    });
  });

  document.getElementById("logoutBtn").addEventListener("click", () => {
    JobPortalStore.logoutUser();
    window.location.href = "login.html";
  });

  profileForm.addEventListener("submit", (event) => {
    event.preventDefault();
    JobPortalStore.updateUserProfile(applicant.id, {
      name: document.getElementById("name").value.trim(),
      email: document.getElementById("email").value.trim().toLowerCase(),
      title: document.getElementById("title").value.trim(),
      location: document.getElementById("location").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      experience: document.getElementById("experience").value.trim(),
      skills: document.getElementById("skills").value.trim(),
      bio: document.getElementById("bio").value.trim()
    });
    alert("Profile updated successfully.");
    renderDashboard();
  });

  const defaultSection = window.location.hash ? window.location.hash.slice(1) : "overview";
  activateSection(defaultSection);
  renderDashboard();
}
