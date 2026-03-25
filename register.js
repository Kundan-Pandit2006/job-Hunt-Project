/* =========================
   ROLE SELECTION
========================= */
const roles = document.querySelectorAll(".role");

roles.forEach(role => {
  role.addEventListener("click", () => {
    roles.forEach(r => r.classList.remove("active"));
    role.classList.add("active");
    role.querySelector("input").checked = true;
  });
});


/* =========================
   CONFIRM PASSWORD
========================= */
const confirmPassword = document.getElementById("confirmPassword");
const errorText = document.querySelector(".error-text");

confirmPassword.addEventListener("input", () => {
  if (confirmPassword.value !== password.value) {
    errorText.textContent = "Passwords do not match";
  } else {
    errorText.textContent = "";
  }
});

/* =========================
   FORM SUBMIT
========================= */
document.getElementById("registerForm").addEventListener("submit", e => {
  if (password.value !== confirmPassword.value) {
    e.preventDefault();
    alert("Please fix errors before submitting");
    return;
  }

  localStorage.setItem("isLoggedIn", "true");
});


const role = document.querySelector('input[name="role"]:checked').value;

localStorage.setItem("isLoggedIn", "true");
localStorage.setItem("userRole", role);

