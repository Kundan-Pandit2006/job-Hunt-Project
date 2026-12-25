const express = require("express");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const mongoose = require("mongoose");
const { config } = require("./config/env");
const { apiLimiter } = require("./middleware/rateLimit");
const { notFoundHandler, errorHandler } = require("./middleware/error");
const ApiError = require("./utils/ApiError");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const jobRoutes = require("./routes/jobRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const savedJobRoutes = require("./routes/savedJobRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const newsletterRoutes = require("./routes/newsletterRoutes");
const adminRoutes = require("./routes/adminRoutes");
const testRoutes = require("./routes/testRoutes");

const app = express();

app.disable("x-powered-by");
if (config.env === "production") {
  app.set("trust proxy", 1);
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "blob:"],
        // "https:" allows pointing the frontend at a separately hosted HTTPS API.
        connectSrc: ["'self'", "https:", "http://localhost:*", "http://127.0.0.1:*"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: null
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

function isAllowedOrigin(req, origin) {
  if (!origin) return true;
  if (config.clientOrigins.includes(origin)) return true;

  const selfOrigin = `${req.protocol}://${req.get("host")}`;
  if (origin === selfOrigin) return true;

  // Allow local frontends during development when CLIENT_ORIGINS is not set.
  if (config.env !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return true;
  }
  return false;
}

app.use(
  cors((req, callback) => {
    callback(null, { origin: isAllowedOrigin(req, req.headers.origin) });
  })
);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));

app.get("/api/health", (req, res) => {
  const states = ["disconnected", "connected", "connecting", "disconnecting"];
  const database = states[mongoose.connection.readyState] || "unknown";
  res.json({
    success: true,
    status: database === "connected" ? "ok" : "degraded",
    database,
    timestamp: new Date().toISOString()
  });
});

app.use("/api", apiLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/saved-jobs", savedJobRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/admin", adminRoutes);
if (config.env === "test") {
  app.use("/api/__test__", testRoutes);
}

// Static frontend (kept in ./public so server code and .env are never exposed)
app.use(
  express.static(config.publicDir, {
    extensions: ["html"],
    index: "index.html",
    setHeaders(res, filePath) {
      if (path.extname(filePath) === ".html") {
        res.setHeader("Cache-Control", "no-cache");
      }
    }
  })
);

app.use("/api", (req, res, next) => {
  next(ApiError.notFound("API route not found."));
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
