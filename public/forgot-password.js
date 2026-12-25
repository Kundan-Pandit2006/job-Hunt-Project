(() => {
  const form = document.getElementById("forgotPasswordForm");
  if (!form) return;

  const emailInput = document.getElementById("email");
  const messageEl = document.getElementById("formMessage");
  const submitBtn = form.querySelector('button[type="submit"]');
  let submitting = false;

  function showMessage(text, type) {
    messageEl.textContent = text;
    messageEl.className = `auth-message ${type}`;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;

    const email = emailInput.value.trim();
    if (!email) {
      showMessage("Please enter your email address.", "error");
      return;
    }

    submitting = true;
    JobPortalUI.setButtonBusy(submitBtn, true, "Sending...");
    showMessage("", "");

    try {
      const data = await JobPortalAPI.forgotPassword(email);
      showMessage(
        (data && data.message) || "If an account with that email exists, a password reset link has been sent.",
        "success"
      );
    } catch (error) {
      showMessage(error.message || "Unable to send the reset email. Please try again.", "error");
    } finally {
      submitting = false;
      JobPortalUI.setButtonBusy(submitBtn, false);
    }
  });
})();
