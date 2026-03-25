const activeUser = JobPortalStore.getCurrentUser();
if (activeUser) {
  window.location.href = JobPortalStore.getDashboardPath(activeUser);
}

const roles = document.querySelectorAll(".role");
const password = document.getElementById("password");
const confirmPassword = document.getElementById("confirmPassword");
const errorText = document.querySelector(".error-text");

roles.forEach((role) => {
  role.addEventListener("click", () => {
    roles.forEach((item) => item.classList.remove("active"));
    role.classList.add("active");
    role.querySelector("input").checked = true;
  });
});

function validatePasswords() {
  if (confirmPassword.value && confirmPassword.value !== password.value) {
    errorText.textContent = "Passwords do not match";
    return false;
  }

  errorText.textContent = "";
  return true;
}

password.addEventListener("input", validatePasswords);
confirmPassword.addEventListener("input", validatePasswords);

document.getElementById("registerForm").addEventListener("submit", (event) => {
  event.preventDefault();

  if (!validatePasswords()) {
    alert("Please fix the password mismatch.");
    return;
  }

  const result = JobPortalStore.registerUser({
    name: document.getElementById("name").value,
    email: document.getElementById("email").value,
    password: password.value,
    role: document.querySelector('input[name="role"]:checked').value
  });

  if (!result.ok) {
    alert(result.message);
    return;
  }

  window.location.href = JobPortalStore.getDashboardPath(result.user);
});

