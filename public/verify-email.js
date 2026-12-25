(() => {
  const form = document.getElementById("resendForm");
  if (!form) return;

  const params = new URLSearchParams(window.location.search);
  const token = params.get("token") || "";
  const sentParam = params.get("sent");
  const emailInput = document.getElementById("email");
  const introEl = document.getElementById("verifyIntro");
  const messageEl = document.getElementById("formMessage");
  const resendBtn = document.getElementById("resendBtn");
  let submitting = false;

  if (emailInput && params.get("email")) {
    emailInput.value = params.get("email");
  }

  function showMessage(text, type) {
    messageEl.textContent = text;
    messageEl.className = `auth-message ${type}`;
  }

  if (token) {
    introEl.textContent = "Verifying your email address...";
    JobPortalAPI.verifyEmail(token)
      .then((data) => {
        window.history.replaceState({}, document.title, "verify-email.html");
        introEl.textContent = "Your email address is verified.";
        showMessage((data && data.message) || "Email verified successfully.", "success");
        window.setTimeout(() => {
          window.location.href = "login.html?verified=1";
        }, 1200);
      })
      .catch((error) => {
        window.history.replaceState({}, document.title, "verify-email.html");
        introEl.textContent = "We couldn't verify this link.";
        showMessage(
          error.message || "This verification link is invalid or has expired. Request a new link below.",
          "error"
        );
      });
  } else if (sentParam === "0") {
    introEl.textContent = "We couldn't send the verification email right now.";
    showMessage(
      "Your account was created, but the email could not be sent. Use the form below to request a new verification email.",
      "error"
    );
  } else if (params.get("email")) {
    introEl.textContent = `We sent a verification link to ${params.get("email")}.`;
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
    JobPortalUI.setButtonBusy(resendBtn, true, "Sending...");

    try {
      const data = await JobPortalAPI.resendVerification(email);
      showMessage(
        (data && data.message) ||
          "If an account with that email exists and is not verified, a new verification email has been sent.",
        "success"
      );
    } catch (error) {
      showMessage(error.message || "Unable to resend the verification email. Please try again.", "error");
    } finally {
      submitting = false;
      JobPortalUI.setButtonBusy(resendBtn, false);
    }
  });
})();
