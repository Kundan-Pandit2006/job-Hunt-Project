// =========================
// TESTIMONIAL SLIDER
// =========================
const testimonialContainer =
    document.getElementById("testimonialContainer");

function slideRight() {
    testimonialContainer.scrollBy({
        left: testimonialContainer.offsetWidth / 3,
        behavior: "smooth"
    });
}

function slideLeft() {
    testimonialContainer.scrollBy({
        left: -(testimonialContainer.offsetWidth / 3),
        behavior: "smooth"
    });
}

// =========================
// CATEGORY SLIDER
// =========================
const categoryContainer =
    document.getElementById("categoryContainer");

function slideCategoryRight() {
    categoryContainer.scrollBy({
        left: categoryContainer.offsetWidth / 3,
        behavior: "smooth"
    });
}

function slideCategoryLeft() {
    categoryContainer.scrollBy({
        left: -(categoryContainer.offsetWidth / 3),
        behavior: "smooth"
    });
}

const navLinks = document.querySelectorAll(".nav-links a");

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
  });
});

const sessionUser = window.JobPortalStore ? JobPortalStore.getCurrentUser() : null;
const loginLink = document.querySelector("#loginBtn a");
const dashboardLink = document.getElementById("dashboardLink");
const employerLink = document.getElementById("employerLink");
const postedJobsLink = document.getElementById("postedJobsLink");
const historyLink = document.getElementById("historyLink");

if (sessionUser && loginLink) {
  loginLink.textContent = "Dashboard";
  loginLink.href = JobPortalStore.getDashboardPath(sessionUser);
}

if (dashboardLink) {
  dashboardLink.href = sessionUser ? JobPortalStore.getDashboardPath(sessionUser) : "login.html";
}

if (employerLink) {
  employerLink.href = sessionUser && sessionUser.role === "employer"
    ? "employer-dashboard.html"
    : sessionUser
      ? "Applicant-dashboard.html#open-jobs"
      : "login.html";
}

if (postedJobsLink) {
  postedJobsLink.href = sessionUser ? JobPortalStore.getDashboardPath(sessionUser) : "login.html";
}

if (historyLink) {
  historyLink.href = sessionUser ? JobPortalStore.getDashboardPath(sessionUser) : "login.html";
}




