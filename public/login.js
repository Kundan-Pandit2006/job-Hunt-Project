(() => {
  const loginForm = document.getElementById("loginForm");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const submitBtn = loginForm ? loginForm.querySelector('button[type="submit"]') : null;

  function getSafeNext() {
    const next = new URLSearchParams(window.location.search).get("next");
    if (!next) return null;
    try {
      const url = new URL(next, window.location.href);
      // Only allow same-origin HTML pages with an optional query string / hash.
      if (url.origin !== window.location.origin) return null;
      if (!/^\/[A-Za-z0-9_-]+\.html$/.test(url.pathname)) return null;
      const page = url.pathname.slice(1);
      if (page === "login.html" || page === "register.html") return null;
      return `${page}${url.search}${url.hash}`;
    } catch (error) {
      return null;
    }
  }

  // Redirect users who already have a valid session.
  (async () => {
    try {
      if (!JobPortalAPI.getToken()) return;
      const existing = await JobPortalAPI.fetchCurrentUser();
      if (existing) {
        window.location.href = getSafeNext() || JobPortalStore.getDashboardPath(existing);
      }
    } catch (error) {
      // Stay on the login page when the session check fails.
    }
  })();

  let submitting = false;

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      JobPortalUI.toast("Please fill all fields.", "error");
      return;
    }

    submitting = true;
    JobPortalUI.setButtonBusy(submitBtn, true, "Logging in...");

    try {
      const data = await JobPortalAPI.login({ email, password });
      window.location.href = getSafeNext() || JobPortalStore.getDashboardPath(data.user);
    } catch (error) {
      submitting = false;
      JobPortalUI.setButtonBusy(submitBtn, false);
      JobPortalUI.toast(error.message || "Unable to log in. Please try again.", "error");
    }
  });
})();
