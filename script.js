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

navLinks.forEach(link => {
    link.addEventListener("click", () => {
        navLinks.forEach(l => l.classList.remove("active"));
        link.classList.add("active");
    });
});




// const authBtn = document.getElementById("authBtn");

// authBtn.addEventListener("click", () => {
//   const isLoggedIn = localStorage.getItem("isLoggedIn");

//   if (isLoggedIn === "true") {
//     // logout
//     localStorage.clear();
//     window.location.href = "index.html";
//   } else {
//     // login
//     window.location.href = "login.html";
//   }
// });




