const currentUser = JobPortalStore.getCurrentUser();
const jobsActionBtn = document.getElementById("jobsActionBtn");
const jobsList = document.getElementById("jobsList");

if (currentUser) {
  jobsActionBtn.textContent = "Dashboard";
  jobsActionBtn.addEventListener("click", () => {
    window.location.href = JobPortalStore.getDashboardPath(currentUser);
  });
} else {
  jobsActionBtn.addEventListener("click", () => {
    window.location.href = "login.html";
  });
}

function renderJobs() {
  const jobs = JobPortalStore.getJobs().filter((job) => job.status === "Open");
  const applications = currentUser && currentUser.role === "applicant"
    ? JobPortalStore.getApplicantApplications(currentUser.id)
    : [];
  const appliedIds = new Set(applications.map((item) => item.jobId));

  if (!jobs.length) {
    jobsList.innerHTML = '<div class="empty-state card-span">No open jobs yet.</div>';
    return;
  }

  jobsList.innerHTML = jobs
    .map((job) => {
      const applicantView = currentUser && currentUser.role === "applicant";
      const alreadyApplied = applicantView && appliedIds.has(job.id);
      const buttonLabel = !currentUser
        ? "Login to apply"
        : currentUser.role === "employer"
          ? "Employer view"
          : alreadyApplied
            ? "Applied"
            : "Apply now";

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
          <button class="primary-btn job-apply-btn" data-job-id="${job.id}" ${alreadyApplied || (currentUser && currentUser.role === "employer") ? "disabled" : ""}>
            ${buttonLabel}
          </button>
        </article>
      `;
    })
    .join("");

  jobsList.querySelectorAll(".job-apply-btn").forEach((button) => {
    button.addEventListener("click", () => {
      if (!currentUser) {
        window.location.href = "login.html";
        return;
      }

      const result = JobPortalStore.applyToJob(button.dataset.jobId, currentUser.id);
      alert(result.message);
      renderJobs();
    });
  });
}

renderJobs();
