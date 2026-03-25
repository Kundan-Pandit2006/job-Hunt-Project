const employer = JobPortalStore.getCurrentUser();

if (!employer || employer.role !== "employer") {
  window.location.href = "login.html";
} else {
  const profileBtn = document.getElementById("profileBtn");
  const profileMenu = document.getElementById("profileMenu");
  const sidebarLinks = document.querySelectorAll(".sidebar a, .nav-links a[href^='#']");
  const sections = document.querySelectorAll(".section");
  const profileForm = document.getElementById("profileForm");
  const jobForm = document.getElementById("jobForm");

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
    document.getElementById("menuName").textContent = user.companyName || user.name;
    document.getElementById("menuRole").textContent = user.title || "Employer";
    document.getElementById("overviewHeading").textContent = `${user.companyName || user.name} hiring dashboard`;
    profileBtn.textContent = getInitials(user.companyName || user.name || "EM");

    document.getElementById("name").value = user.name || "";
    document.getElementById("email").value = user.email || "";
    document.getElementById("title").value = user.title || "";
    document.getElementById("companyTitle").value = user.companyName || "";
    document.getElementById("location").value = user.location || "";
    document.getElementById("phone").value = user.phone || "";
    document.getElementById("website").value = user.website || "";
    document.getElementById("bio").value = user.bio || "";
    document.getElementById("companyName").value = user.companyName || user.name || "";
  }

  function renderOverview(jobs, applications) {
    const openJobs = jobs.filter((job) => job.status === "Open").length;
    const interviews = applications.filter((item) => item.status === "Interview Scheduled").length;
    const stats = [
      { label: "Posted jobs", value: jobs.length },
      { label: "Applications", value: applications.length },
      { label: "Interviews", value: interviews },
      { label: "Open jobs", value: openJobs }
    ];

    document.getElementById("overviewStats").innerHTML = stats
      .map((item) => `
        <div class="stat-card">
          <h3>${item.label}</h3>
          <p>${item.value}</p>
        </div>
      `)
      .join("");

    const recentApplicants = document.getElementById("recentApplicants");
    if (!applications.length) {
      recentApplicants.className = "stack-list empty-state";
      recentApplicants.textContent = "No one has applied yet.";
      return;
    }

    recentApplicants.className = "stack-list";
    recentApplicants.innerHTML = applications
      .slice(0, 4)
      .map((item) => `
        <div class="list-row">
          <div>
            <strong>${item.applicant.name}</strong>
            <p>${item.job.title} - ${item.applicant.title || "Applicant"}</p>
          </div>
          <span class="${statusClass(item.status)}">${item.status}</span>
        </div>
      `)
      .join("");
  }

  function renderPostedJobs(jobs, applications) {
    const container = document.getElementById("postedJobsList");
    if (!jobs.length) {
      container.innerHTML = '<div class="empty-state card-span">No jobs posted yet. Use the Post Job section.</div>';
      return;
    }

    container.innerHTML = jobs
      .map((job) => {
        const totalApplicants = applications.filter((item) => item.job.id === job.id).length;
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
              <strong>Applicants</strong>
              <p>${totalApplicants} candidate(s)</p>
            </div>
            <div class="job-actions">
              <button class="secondary-btn toggle-job-status" data-job-id="${job.id}" data-next-status="${job.status === "Open" ? "Closed" : "Open"}">
                Mark as ${job.status === "Open" ? "Closed" : "Open"}
              </button>
              <span class="${statusClass(job.status)}">${job.status}</span>
            </div>
          </article>
        `;
      })
      .join("");

    container.querySelectorAll(".toggle-job-status").forEach((button) => {
      button.addEventListener("click", () => {
        JobPortalStore.updateJob(button.dataset.jobId, employer.id, {
          status: button.dataset.nextStatus
        });
        renderDashboard();
      });
    });
  }

  function renderApplications(applications) {
    const table = document.getElementById("applicationsTable");
    if (!applications.length) {
      table.innerHTML = '<tr><td colspan="5" class="empty-cell">No applications found.</td></tr>';
      return;
    }

    table.innerHTML = applications
      .map((item) => `
        <tr>
          <td>${item.applicant.name}</td>
          <td>${item.job.title}</td>
          <td>${formatDate(item.appliedAt)}</td>
          <td><span class="${statusClass(item.status)}">${item.status}</span></td>
          <td>
            <select class="status-select" data-application-id="${item.id}">
              ${["Applied", "Under Review", "Interview Scheduled", "Rejected", "Hired"]
                .map((status) => `<option value="${status}" ${status === item.status ? "selected" : ""}>${status}</option>`)
                .join("")}
            </select>
          </td>
        </tr>
      `)
      .join("");

    table.querySelectorAll(".status-select").forEach((select) => {
      select.addEventListener("change", () => {
        JobPortalStore.updateApplicationStatus(select.dataset.applicationId, employer.id, select.value);
        renderDashboard();
      });
    });
  }

  function renderDashboard() {
    const user = JobPortalStore.getCurrentUser();
    const jobs = JobPortalStore.getEmployerJobs(user.id);
    const applications = JobPortalStore.getEmployerApplications(user.id);

    renderProfile(user);
    renderOverview(jobs, applications);
    renderPostedJobs(jobs, applications);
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
    JobPortalStore.updateUserProfile(employer.id, {
      name: document.getElementById("name").value.trim(),
      email: document.getElementById("email").value.trim().toLowerCase(),
      title: document.getElementById("title").value.trim(),
      companyName: document.getElementById("companyTitle").value.trim(),
      location: document.getElementById("location").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      website: document.getElementById("website").value.trim(),
      bio: document.getElementById("bio").value.trim()
    });
    alert("Employer profile updated successfully.");
    renderDashboard();
  });

  jobForm.addEventListener("submit", (event) => {
    event.preventDefault();
    JobPortalStore.createJob(employer.id, {
      title: document.getElementById("jobTitle").value,
      companyName: document.getElementById("companyName").value,
      location: document.getElementById("jobLocation").value,
      type: document.getElementById("jobType").value,
      salary: document.getElementById("jobSalary").value,
      description: document.getElementById("jobDescription").value,
      requirements: document.getElementById("jobRequirements").value
    });
    jobForm.reset();
    document.getElementById("companyName").value = JobPortalStore.getCurrentUser().companyName || "";
    alert("Job posted successfully.");
    renderDashboard();
    activateSection("posted-jobs");
  });

  const defaultSection = window.location.hash ? window.location.hash.slice(1) : "overview";
  activateSection(defaultSection);
  renderDashboard();
}
