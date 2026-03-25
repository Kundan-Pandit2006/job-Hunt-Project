const currentUser = JobPortalStore.getCurrentUser();
if (currentUser) {
  window.location.href = JobPortalStore.getDashboardPath(currentUser);
}

document.getElementById("loginForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value.trim();

  if (!email || !password) {
    alert("Please fill all fields.");
    return;
  }

  const result = JobPortalStore.loginUser(email, password);
  if (!result.ok) {
    alert(`${result.message}\nUse demo accounts: applicant@jobhunt.com / 123456 or employer@jobhunt.com / 123456`);
    return;
  }

  window.location.href = JobPortalStore.getDashboardPath(result.user);
});



