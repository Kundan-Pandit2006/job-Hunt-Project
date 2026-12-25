(() => {
  const registerForm = document.getElementById("registerForm");
  if (!registerForm) return;

  const roles = document.querySelectorAll(".role");
  const password = document.getElementById("password");
  const confirmPassword = document.getElementById("confirmPassword");
  const errorText = document.querySelector(".error-text");
  const submitBtn = registerForm.querySelector('button[type="submit"]');

  // Redirect users who already have a valid session.
  (async () => {
    try {
      if (!JobPortalAPI.getToken()) return;
      const activeUser = await JobPortalAPI.fetchCurrentUser();
      if (activeUser) {
        window.location.href = JobPortalStore.getDashboardPath(activeUser);
      }
    } catch (error) {
      // Stay on the registration page when the session check fails.
    }
  })();

  function syncRoleSelection(selectedRole) {
    roles.forEach((item) => {
      const input = item.querySelector("input");
      const isSelected = item === selectedRole;
      item.classList.toggle("active", isSelected);
      if (input && isSelected) input.checked = true;
    });
  }

  roles.forEach((role) => {
    role.addEventListener("click", () => {
      syncRoleSelection(role);
    });
  });

  function validatePasswords() {
    if (password.value && password.value.length < 6) {
      errorText.textContent = "Password must be at least 6 characters";
      return false;
    }

    if (confirmPassword.value && confirmPassword.value !== password.value) {
      errorText.textContent = "Passwords do not match";
      return false;
    }

    errorText.textContent = "";
    return true;
  }

  password.addEventListener("input", validatePasswords);
  confirmPassword.addEventListener("input", validatePasswords);

  let submitting = false;

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;

    if (!validatePasswords()) {
      JobPortalUI.toast("Please fix the highlighted password fields.", "error");
      return;
    }

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const selectedRole = document.querySelector('input[name="role"]:checked');

    if (!name || !email || !password.value) {
      JobPortalUI.toast("Please fill all fields.", "error");
      return;
    }

    submitting = true;
    JobPortalUI.setButtonBusy(submitBtn, true, "Creating account...");

    try {
      const data = await JobPortalAPI.register({
        name,
        email,
        password: password.value,
        role: selectedRole ? selectedRole.value : "applicant"
      });
      const params = new URLSearchParams({
        email,
        sent: data && data.emailSent === false ? "0" : "1"
      });
      window.location.href = `verify-email.html?${params.toString()}`;
    } catch (error) {
      submitting = false;
      JobPortalUI.setButtonBusy(submitBtn, false);
      errorText.textContent = error.message;
      JobPortalUI.toast(error.message || "Unable to create your account.", "error");
    }
  });
})();
