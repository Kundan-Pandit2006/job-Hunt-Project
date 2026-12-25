(() => {
  const form = document.getElementById("resetPasswordForm");
  if (!form) return;

  const passwordInput = document.getElementById("password");
  const confirmInput = document.getElementById("confirmPassword");
  const messageEl = document.getElementById("formMessage");
  const submitBtn = form.querySelector('button[type="submit"]');
  const token = new URLSearchParams(window.location.search).get("token") || "";
  let submitting = false;

  function showMessage(text, type) {
    messageEl.textContent = text;
    messageEl.className = `auth-message ${type}`;
  }

  if (!token) {
    showMessage("This password reset link is invalid or incomplete. Please request a new one.", "error");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;

    if (!token) {
      showMessage("This password reset link is invalid or incomplete. Please request a new one.", "error");
      return;
    }

    const password = passwordInput.value;
    const confirmPassword = confirmInput.value;

    if (password.length < 6) {
      showMessage("Password must be between 6 and 72 characters.", "error");
      return;
    }
    if (password !== confirmPassword) {
      showMessage("Passwords do not match.", "error");
      return;
    }

    submitting = true;
    JobPortalUI.setButtonBusy(submitBtn, true, "Resetting...");
    showMessage("", "");

    try {
      const data = await JobPortalAPI.resetPassword({ token, password });
      window.history.replaceState({}, document.title, "reset-password.html");
      showMessage((data && data.message) || "Password reset successfully.", "success");
      window.setTimeout(() => {
        window.location.href = "login.html?reset=1";
      }, 1200);
    } catch (error) {
      submitting = false;
      JobPortalUI.setButtonBusy(submitBtn, false);
      showMessage(error.message || "Unable to reset your password. Please try again.", "error");
    }
  });
})();
