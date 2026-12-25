process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-for-jobhunt-integration-tests-0123456789";
process.env.BCRYPT_ROUNDS = "4";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/jobhunt-test-placeholder";
process.env.APP_BASE_URL = "http://localhost:5000";
process.env.EMAIL_PROVIDER = "memory";
process.env.RESUME_STORAGE = "local";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { MongoMemoryServer } = require("mongodb-memory-server");

// Use a pre-cached MongoDB binary when available (faster and works offline);
// otherwise let mongodb-memory-server download the smaller 7.x binary.
const cachedBinaries = [
  path.join(os.homedir(), ".cache", "mongodb-binaries", "mongod-x64-win32-7.0.14.exe"),
  path.join(os.homedir(), ".cache", "mongodb-binaries", "mongod-x64-debian-7.0.14"),
  path.join(os.homedir(), ".cache", "mongodb-binaries", "mongod-x64-ubuntu-7.0.14")
];
const cachedBinary = cachedBinaries.find((candidate) => fs.existsSync(candidate));
process.env.MONGOMS_VERSION = "7.0.14";
if (cachedBinary) {
  process.env.MONGOMS_SYSTEM_BINARY = cachedBinary;
}

const UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "jobhunt-uploads-"));
process.env.UPLOAD_DIR = UPLOAD_DIR;

const app = require("../server/app");
const { connectDB } = require("../server/config/db");
const User = require("../server/models/User");
const Job = require("../server/models/Job");
const Application = require("../server/models/Application");
const SavedJob = require("../server/models/SavedJob");
const Notification = require("../server/models/Notification");
const NewsletterSubscriber = require("../server/models/NewsletterSubscriber");
const { config } = require("../server/config/env");
const { signToken } = require("../server/utils/token");
const { generateToken } = require("../server/utils/secureTokens");
const { sendEmail, getOutbox, clearOutbox } = require("../server/services/emailService");
const { parseEmailFrom } = require("../server/services/brevoProvider");
const cloudinaryProvider = require("../server/services/cloudinaryProvider");
const { seedDemoData } = require("../server/seed");

let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri());
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
  fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
  for (const file of fs.readdirSync(UPLOAD_DIR)) {
    fs.rmSync(path.join(UPLOAD_DIR, file), { force: true });
  }
  clearOutbox();
});

const PDF_BUFFER = Buffer.from("%PDF-1.4\n% JobHunt test resume\n%%EOF\n");

async function register(payload) {
  return request(app).post("/api/auth/register").send(payload);
}

function latestEmailFor(email, subjectPart = "") {
  const matches = getOutbox().filter(
    (message) =>
      String(message.to).toLowerCase() === String(email).toLowerCase() &&
      (!subjectPart || String(message.subject).includes(subjectPart))
  );
  return matches[matches.length - 1];
}

function extractTokenFromEmail(email, page) {
  assert.ok(email, "expected an email to be captured");
  const pattern = new RegExp(`${page.replace(".", "\\.")}\\?token=([a-f0-9]+)`);
  const match = String(email.text || "").match(pattern);
  assert.ok(match, `expected a token link to ${page}, got:\n${email.text}`);
  return match[1];
}

async function verifyRegisteredEmail(email) {
  const mail = latestEmailFor(email, "Verify");
  const token = extractTokenFromEmail(mail, "verify-email.html");
  const res = await request(app).post("/api/auth/verify-email").send({ token });
  assert.equal(res.status, 200, `email verification failed: ${JSON.stringify(res.body)}`);
  return token;
}

async function loginAccount(email, password) {
  return request(app).post("/api/auth/login").send({ email, password });
}

async function makeAccount(overrides = {}) {
  const email = (overrides.email || `user-${Date.now()}-${Math.random().toString(16).slice(2)}@test.com`).toLowerCase();
  const payload = {
    name: overrides.name || "Test User",
    email,
    password: overrides.password || "secret123",
    role: overrides.role || "applicant",
    ...overrides,
    email
  };
  const res = await register(payload);
  assert.equal(res.status, 201, `register failed: ${JSON.stringify(res.body)}`);
  assert.equal(res.body.requiresVerification, true);
  assert.equal(res.body.token, undefined);
  await verifyRegisteredEmail(email);
  const login = await loginAccount(email, payload.password);
  assert.equal(login.status, 200, `login failed: ${JSON.stringify(login.body)}`);
  return { token: login.body.token, user: login.body.user, email, password: payload.password };
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function uploadResume(token, filename = "resume.pdf", contentType = "application/pdf", buffer = PDF_BUFFER) {
  return request(app)
    .post("/api/users/me/resume")
    .set(auth(token))
    .attach("resume", buffer, { filename, contentType });
}

function jobPayload(overrides = {}) {
  return {
    title: "Frontend Developer",
    companyName: "Acme Corp",
    location: "Bangalore",
    type: "Full Time",
    category: "Frontend Development",
    salary: "8-12 LPA",
    description: "Build responsive and accessible web applications using React and modern tooling.",
    requirements: "React, JavaScript, CSS, API integration",
    ...overrides
  };
}

async function createJob(token, overrides = {}) {
  const res = await request(app).post("/api/jobs").set(auth(token)).send(jobPayload(overrides));
  assert.equal(res.status, 201, `create job failed: ${JSON.stringify(res.body)}`);
  return res.body.job;
}

async function createApplicantWithResume(overrides = {}) {
  const account = await makeAccount({ role: "applicant", ...overrides });
  const upload = await uploadResume(account.token);
  assert.equal(upload.status, 201, `resume upload failed: ${JSON.stringify(upload.body)}`);
  return account;
}

async function applyToJob(token, jobId) {
  return request(app).post(`/api/jobs/${jobId}/apply`).set(auth(token)).send({});
}

/* ------------------------------------------------------------------ */
/* Health, static frontend & routing                                   */
/* ------------------------------------------------------------------ */

test("health endpoint reports database connectivity", async () => {
  const res = await request(app).get("/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.status, "ok");
  assert.equal(res.body.database, "connected");
});

test("frontend is served from public and server files are not exposed", async () => {
  const home = await request(app).get("/");
  assert.equal(home.status, 200);
  assert.match(home.headers["content-type"], /text\/html/);
  assert.match(home.text, /JobHunt/);

  const login = await request(app).get("/login.html");
  assert.equal(login.status, 200);

  const leakedEnv = await request(app).get("/.env.example");
  assert.equal(leakedEnv.status, 404);

  const leakedServer = await request(app).get("/server/app.js");
  assert.equal(leakedServer.status, 404);
});

test("unknown API routes return a JSON 404", async () => {
  const res = await request(app).get("/api/does-not-exist");
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /not found/i);
});

/* ------------------------------------------------------------------ */
/* Authentication                                                      */
/* ------------------------------------------------------------------ */

test("register requires email verification, hashes password and enforces role rules", async () => {
  const res = await register({
    name: "  Asha Verma  ",
    email: "ASHA@Example.com",
    password: "secret123",
    role: "applicant"
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.token, undefined);
  assert.equal(res.body.requiresVerification, true);
  assert.equal(res.body.emailSent, true);
  assert.equal(res.body.user.name, "Asha Verma");
  assert.equal(res.body.user.email, "asha@example.com");
  assert.equal(res.body.user.role, "applicant");
  assert.equal(res.body.user.emailVerified, false);
  assert.equal(res.body.user.password, undefined);
  assert.equal(res.body.user.tokenVersion, undefined);

  const stored = await User.findOne({ email: "asha@example.com" }).select(
    "+password +emailVerificationTokenHash +emailVerificationExpiresAt"
  );
  assert.notEqual(stored.password, "secret123");
  assert.match(stored.password, /^\$2[aby]\$/);
  assert.equal(await bcrypt.compare("secret123", stored.password), true);
  assert.equal(stored.emailVerified, false);

  const mail = latestEmailFor("asha@example.com", "Verify");
  const verificationToken = extractTokenFromEmail(mail, "verify-email.html");
  assert.ok(stored.emailVerificationTokenHash);
  assert.notEqual(stored.emailVerificationTokenHash, verificationToken);
  assert.ok(stored.emailVerificationExpiresAt > new Date());

  // Unverified accounts cannot log in.
  const unverifiedLogin = await loginAccount("asha@example.com", "secret123");
  assert.equal(unverifiedLogin.status, 403);
  assert.equal(unverifiedLogin.body.code, "EMAIL_NOT_VERIFIED");

  // ...nor use a token issued directly for the unverified account.
  const unverifiedSession = await request(app)
    .get("/api/auth/me")
    .set(auth(signToken(stored)));
  assert.equal(unverifiedSession.status, 403);
  assert.equal(unverifiedSession.body.code, "EMAIL_NOT_VERIFIED");

  const duplicate = await register({
    name: "Another User",
    email: "Asha@example.com",
    password: "secret123",
    role: "applicant"
  });
  assert.equal(duplicate.status, 409);

  const verified = await request(app)
    .post("/api/auth/verify-email")
    .send({ token: verificationToken });
  assert.equal(verified.status, 200);

  // Verification tokens are single-use.
  const reused = await request(app)
    .post("/api/auth/verify-email")
    .send({ token: verificationToken });
  assert.equal(reused.status, 400);

  const storedAfter = await User.findOne({ email: "asha@example.com" }).select(
    "+password +emailVerificationTokenHash +emailVerificationExpiresAt"
  );
  assert.equal(storedAfter.emailVerified, true);
  assert.equal(storedAfter.emailVerificationTokenHash, undefined);
  assert.equal(storedAfter.emailVerificationExpiresAt, undefined);

  const login = await loginAccount("asha@example.com", "secret123");
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  const me = await request(app).get("/api/auth/me").set(auth(login.body.token));
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, "asha@example.com");

  const noToken = await request(app).get("/api/auth/me");
  assert.equal(noToken.status, 401);

  const badToken = await request(app).get("/api/auth/me").set(auth("not-a-real-token"));
  assert.equal(badToken.status, 401);

  // Applicant cannot create jobs or access employer endpoints
  const forbiddenJob = await request(app)
    .post("/api/jobs")
    .set(auth(login.body.token))
    .send(jobPayload());
  assert.equal(forbiddenJob.status, 403);

  const forbiddenJobs = await request(app)
    .get("/api/jobs/employer/me")
    .set(auth(login.body.token));
  assert.equal(forbiddenJobs.status, 403);
});

test("registration validation rejects malformed input", async () => {
  const cases = [
    { name: "", email: "a@b.com", password: "secret123" },
    { name: "Valid Name", email: "not-an-email", password: "secret123" },
    { name: "Valid Name", email: "valid@example.com", password: "123" },
    { name: "Valid Name", email: "valid@example.com", password: "secret123", role: "admin" }
  ];

  for (const payload of cases) {
    const res = await request(app).post("/api/auth/register").send(payload);
    assert.equal(res.status, 422, `expected 422 for ${JSON.stringify(payload)}`);
    assert.equal(res.body.success, false);
    assert.ok(res.body.message);
  }
});

test("employer registration sets hiring defaults", async () => {
  const res = await register({
    name: "NextGen Labs",
    email: "recruiter@example.com",
    password: "secret123",
    role: "employer"
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, "employer");
  assert.equal(res.body.user.companyName, "NextGen Labs");
  assert.equal(res.body.user.title, "Hiring Manager");
  assert.equal(res.body.user.emailVerified, false);

  await verifyRegisteredEmail("recruiter@example.com");
  const login = await loginAccount("recruiter@example.com", "secret123");
  assert.equal(login.status, 200);

  const forbiddenRecommendations = await request(app)
    .get("/api/jobs/recommended")
    .set(auth(login.body.token));
  assert.equal(forbiddenRecommendations.status, 403);
});

test("brevo provider sends the official transactional email payload", async () => {
  const previousProvider = config.emailProvider;
  const previousKey = config.brevoApiKey;
  const previousFrom = config.emailFrom;
  const originalFetch = global.fetch;
  const apiKey = "xkeysib-test-secret-key-123";
  const calls = [];

  config.emailProvider = "brevo";
  config.brevoApiKey = apiKey;
  config.emailFrom = "JobHunt Team <no-reply@jobhunt.test>";

  global.fetch = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: true,
      status: 201,
      json: async () => ({ messageId: "<message-123@brevo>" })
    };
  };

  try {
    const result = await sendEmail({
      to: "applicant@example.com",
      subject: "Verify your JobHunt email address",
      text: "Plain text body",
      html: "<p>HTML body</p>"
    });

    assert.deepEqual(result, { provider: "brevo", id: "<message-123@brevo>" });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(calls[0].options.method, "POST");
    assert.equal(calls[0].options.headers["api-key"], apiKey);
    assert.equal(calls[0].options.headers["content-type"], "application/json");
    assert.equal(calls[0].options.headers.accept, "application/json");
    assert.ok(calls[0].options.signal);

    assert.deepEqual(JSON.parse(calls[0].options.body), {
      sender: { name: "JobHunt Team", email: "no-reply@jobhunt.test" },
      to: [{ email: "applicant@example.com" }],
      subject: "Verify your JobHunt email address",
      htmlContent: "<p>HTML body</p>",
      textContent: "Plain text body"
    });

    assert.deepEqual(parseEmailFrom("no-reply@jobhunt.test"), {
      email: "no-reply@jobhunt.test"
    });
    assert.deepEqual(parseEmailFrom('"JobHunt" <no-reply@jobhunt.test>'), {
      name: "JobHunt",
      email: "no-reply@jobhunt.test"
    });
    assert.throws(() => parseEmailFrom("not-an-email"), /EMAIL_FROM is invalid/);
  } finally {
    config.emailProvider = previousProvider;
    config.brevoApiKey = previousKey;
    config.emailFrom = previousFrom;
    global.fetch = originalFetch;
  }
});

test("brevo provider validates configuration and sanitizes provider errors", async () => {
  const previousProvider = config.emailProvider;
  const previousKey = config.brevoApiKey;
  const previousFrom = config.emailFrom;
  const originalFetch = global.fetch;
  const originalConsoleError = console.error;
  const apiKey = "xkeysib-super-secret-test-key";
  const logs = [];

  config.emailProvider = "brevo";
  config.brevoApiKey = "";
  config.emailFrom = "JobHunt <no-reply@jobhunt.test>";

  try {
    await assert.rejects(
      () => sendEmail({ to: "user@example.com", subject: "Hello", text: "Body" }),
      /BREVO_API_KEY is not configured/
    );

    config.brevoApiKey = apiKey;
    config.emailFrom = "";
    await assert.rejects(
      () => sendEmail({ to: "user@example.com", subject: "Hello", text: "Body" }),
      /EMAIL_FROM is not configured/
    );

    config.emailFrom = "invalid sender";
    await assert.rejects(
      () => sendEmail({ to: "user@example.com", subject: "Hello", text: "Body" }),
      /EMAIL_FROM is invalid/
    );

    config.emailFrom = "JobHunt <no-reply@jobhunt.test>";
    console.error = (...args) => logs.push(args.join(" "));
    global.fetch = async () => ({
      ok: false,
      status: 500,
      text: async () =>
        JSON.stringify({
          code: "internal_error",
          message: `Failed for private-user@example.com with key ${apiKey}`
        })
    });

    await assert.rejects(
      () =>
        sendEmail({
          to: "private-user@example.com",
          subject: "Private subject",
          text: "Private body"
        }),
      (error) => {
        assert.match(error.message, /status 500/);
        assert.doesNotMatch(error.message, new RegExp(apiKey));
        assert.doesNotMatch(error.message, /private-user@example\.com/);
        return true;
      }
    );

    assert.equal(logs.length, 1);
    assert.match(logs[0], /Brevo API error \(status 500\)/);
    assert.doesNotMatch(logs[0], new RegExp(apiKey));
    assert.doesNotMatch(logs[0], /private-user@example\.com/);
    assert.match(logs[0], /\[redacted-email\]/);
  } finally {
    config.emailProvider = previousProvider;
    config.brevoApiKey = previousKey;
    config.emailFrom = previousFrom;
    global.fetch = originalFetch;
    console.error = originalConsoleError;
  }
});

test("registration and password reset send Brevo emails with existing APP_BASE_URL links", async () => {
  const previousProvider = config.emailProvider;
  const previousKey = config.brevoApiKey;
  const previousFrom = config.emailFrom;
  const originalFetch = global.fetch;
  const apiKey = "xkeysib-integration-test-key";
  const payloads = [];

  config.emailProvider = "brevo";
  config.brevoApiKey = apiKey;
  config.emailFrom = "JobHunt <no-reply@jobhunt.test>";
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(options.headers["api-key"], apiKey);
    payloads.push(JSON.parse(options.body));
    return {
      ok: true,
      status: 201,
      json: async () => ({ messageId: `<message-${payloads.length}@brevo>` })
    };
  };

  try {
    const email = "brevo-flow@example.com";
    const created = await register({
      name: "Brevo User",
      email,
      password: "secret123"
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.emailSent, true);
    assert.equal(payloads.length, 1);

    const verificationPayload = payloads[0];
    assert.deepEqual(verificationPayload.sender, {
      name: "JobHunt",
      email: "no-reply@jobhunt.test"
    });
    assert.deepEqual(verificationPayload.to, [{ email }]);
    assert.equal(verificationPayload.subject, "Verify your JobHunt email address");
    assert.match(
      verificationPayload.textContent,
      /http:\/\/localhost:5000\/verify-email\.html\?token=[a-f0-9]+/
    );
    assert.match(verificationPayload.htmlContent, /verify-email\.html\?token=[a-f0-9]+/);

    const verifyToken = verificationPayload.textContent.match(/verify-email\.html\?token=([a-f0-9]+)/)[1];
    const verified = await request(app)
      .post("/api/auth/verify-email")
      .send({ token: verifyToken });
    assert.equal(verified.status, 200);

    const forgot = await request(app).post("/api/auth/forgot-password").send({ email });
    assert.equal(forgot.status, 200);
    assert.equal(payloads.length, 2);

    const resetPayload = payloads[1];
    assert.equal(resetPayload.subject, "Reset your JobHunt password");
    assert.match(
      resetPayload.textContent,
      /http:\/\/localhost:5000\/reset-password\.html\?token=[a-f0-9]+/
    );
    const resetToken = resetPayload.textContent.match(/reset-password\.html\?token=([a-f0-9]+)/)[1];
    const reset = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: resetToken, password: "newbrevopass" });
    assert.equal(reset.status, 200);

    const login = await loginAccount(email, "newbrevopass");
    assert.equal(login.status, 200);
  } finally {
    config.emailProvider = previousProvider;
    config.brevoApiKey = previousKey;
    config.emailFrom = previousFrom;
    global.fetch = originalFetch;
  }
});

test("verification resend, expiry and email delivery failure are handled safely", async () => {
  const email = "verification-resend@example.com";
  const created = await register({
    name: "Verification User",
    email,
    password: "secret123"
  });
  assert.equal(created.status, 201);
  assert.equal(getOutbox().filter((mail) => mail.to === email).length, 1);

  const resend = await request(app).post("/api/auth/resend-verification").send({ email });
  assert.equal(resend.status, 200);
  assert.equal(getOutbox().filter((mail) => mail.to === email).length, 2);

  const messages = getOutbox().filter((mail) => mail.to === email);
  const firstToken = extractTokenFromEmail(messages[0], "verify-email.html");
  const secondToken = extractTokenFromEmail(messages[1], "verify-email.html");
  assert.notEqual(firstToken, secondToken);

  // Requesting a new email invalidates the earlier token.
  const oldTokenAttempt = await request(app)
    .post("/api/auth/verify-email")
    .send({ token: firstToken });
  assert.equal(oldTokenAttempt.status, 400);

  const freshTokenAttempt = await request(app)
    .post("/api/auth/verify-email")
    .send({ token: secondToken });
  assert.equal(freshTokenAttempt.status, 200);

  const outboxBeforeUnknown = getOutbox().length;
  const unknown = await request(app)
    .post("/api/auth/resend-verification")
    .send({ email: "nobody@example.com" });
  assert.equal(unknown.status, 200);
  assert.equal(getOutbox().length, outboxBeforeUnknown);

  const malformed = await request(app)
    .post("/api/auth/verify-email")
    .send({ token: "short" });
  assert.equal(malformed.status, 422);

  // Expired verification tokens are rejected.
  const expiredEmail = "expired-verification@example.com";
  const expiredCreate = await register({
    name: "Expired Verify",
    email: expiredEmail,
    password: "secret123"
  });
  assert.equal(expiredCreate.status, 201);
  const expiredToken = extractTokenFromEmail(
    latestEmailFor(expiredEmail, "Verify"),
    "verify-email.html"
  );
  await User.updateOne(
    { email: expiredEmail },
    { $set: { emailVerificationExpiresAt: new Date(Date.now() - 60 * 1000) } }
  );
  const expiredAttempt = await request(app)
    .post("/api/auth/verify-email")
    .send({ token: expiredToken });
  assert.equal(expiredAttempt.status, 400);

  // If email delivery fails, registration still succeeds and reports emailSent=false.
  const previousProvider = config.emailProvider;
  const previousKey = config.brevoApiKey;
  const previousFrom = config.emailFrom;
  const originalConsoleError = console.error;
  const errorLogs = [];
  config.emailProvider = "brevo";
  config.brevoApiKey = "";
  config.emailFrom = previousFrom || "JobHunt <test@example.com>";
  console.error = (...args) => errorLogs.push(args.join(" "));
  try {
    const failedDelivery = await register({
      name: "Delivery Failure",
      email: "delivery-failure@example.com",
      password: "secret123"
    });
    assert.equal(failedDelivery.status, 201);
    assert.equal(failedDelivery.body.emailSent, false);
    assert.equal(failedDelivery.body.requiresVerification, true);
    assert.equal(failedDelivery.body.token, undefined);
    assert.match(failedDelivery.body.message, /could not send/i);
    assert.equal(errorLogs.length, 1);
    assert.match(errorLogs[0], /Failed to send verification email/);
    assert.doesNotMatch(errorLogs[0], /delivery-failure@example\.com/);
  } finally {
    config.emailProvider = previousProvider;
    config.brevoApiKey = previousKey;
    config.emailFrom = previousFrom;
    console.error = originalConsoleError;
  }
});

test("forgot and reset password are generic, single-use and invalidate sessions", async () => {
  const account = await makeAccount({ email: "reset-flow@example.com", password: "oldpassword" });

  const forgot = await request(app)
    .post("/api/auth/forgot-password")
    .send({ email: "reset-flow@example.com" });
  assert.equal(forgot.status, 200);
  assert.match(forgot.body.message, /if an account/i);

  const resetMail = latestEmailFor("reset-flow@example.com", "Reset");
  const resetToken = extractTokenFromEmail(resetMail, "reset-password.html");
  assert.ok(resetToken);

  const stored = await User.findOne({ email: "reset-flow@example.com" }).select(
    "+passwordResetTokenHash +passwordResetExpiresAt"
  );
  assert.ok(stored.passwordResetTokenHash);
  assert.notEqual(stored.passwordResetTokenHash, resetToken);

  // Unknown addresses receive the exact same response and no email.
  const outboxBeforeUnknown = getOutbox().length;
  const unknown = await request(app)
    .post("/api/auth/forgot-password")
    .send({ email: "unknown-reset@example.com" });
  assert.equal(unknown.status, 200);
  assert.equal(unknown.body.message, forgot.body.message);
  assert.equal(getOutbox().length, outboxBeforeUnknown);

  // Expired reset links are rejected.
  await User.updateOne(
    { email: "reset-flow@example.com" },
    { $set: { passwordResetExpiresAt: new Date(Date.now() - 60 * 1000) } }
  );
  const expiredReset = await request(app)
    .post("/api/auth/reset-password")
    .send({ token: resetToken, password: "newpassword" });
  assert.equal(expiredReset.status, 400);

  // Request a fresh link and complete the reset.
  const forgotAgain = await request(app)
    .post("/api/auth/forgot-password")
    .send({ email: "reset-flow@example.com" });
  assert.equal(forgotAgain.status, 200);
  const resetMails = getOutbox().filter(
    (mail) => mail.to === "reset-flow@example.com" && mail.subject.includes("Reset")
  );
  const freshResetToken = extractTokenFromEmail(
    resetMails[resetMails.length - 1],
    "reset-password.html"
  );

  const weakPassword = await request(app)
    .post("/api/auth/reset-password")
    .send({ token: freshResetToken, password: "123" });
  assert.equal(weakPassword.status, 422);

  const invalidReset = await request(app)
    .post("/api/auth/reset-password")
    .send({ token: generateToken().token, password: "newpassword" });
  assert.equal(invalidReset.status, 400);

  const reset = await request(app)
    .post("/api/auth/reset-password")
    .send({ token: freshResetToken, password: "newpassword" });
  assert.equal(reset.status, 200);

  // Reset tokens are single-use.
  const reusedReset = await request(app)
    .post("/api/auth/reset-password")
    .send({ token: freshResetToken, password: "anotherpassword" });
  assert.equal(reusedReset.status, 400);

  const oldPasswordLogin = await loginAccount("reset-flow@example.com", "oldpassword");
  assert.equal(oldPasswordLogin.status, 401);
  const newPasswordLogin = await loginAccount("reset-flow@example.com", "newpassword");
  assert.equal(newPasswordLogin.status, 200);

  // Existing sessions are invalidated by a password reset.
  const oldSession = await request(app).get("/api/auth/me").set(auth(account.token));
  assert.equal(oldSession.status, 401);

  // Resetting an unverified account's password also verifies its email.
  const unverifiedEmail = "reset-unverified@example.com";
  const unverified = await register({
    name: "Reset Unverified",
    email: unverifiedEmail,
    password: "secret123"
  });
  assert.equal(unverified.status, 201);
  await request(app).post("/api/auth/forgot-password").send({ email: unverifiedEmail });
  const unverifiedResetToken = extractTokenFromEmail(
    latestEmailFor(unverifiedEmail, "Reset"),
    "reset-password.html"
  );
  const unverifiedReset = await request(app)
    .post("/api/auth/reset-password")
    .send({ token: unverifiedResetToken, password: "brandnewpass" });
  assert.equal(unverifiedReset.status, 200);
  const verifiedLogin = await loginAccount(unverifiedEmail, "brandnewpass");
  assert.equal(verifiedLogin.status, 200);
  assert.equal(verifiedLogin.body.user.emailVerified, true);

  // Forgot-password still returns the generic response if email delivery fails.
  const previousProvider = config.emailProvider;
  const previousKey = config.brevoApiKey;
  const previousFrom = config.emailFrom;
  const originalConsoleError = console.error;
  const errorLogs = [];
  config.emailProvider = "brevo";
  config.brevoApiKey = "";
  config.emailFrom = previousFrom || "JobHunt <test@example.com>";
  console.error = (...args) => errorLogs.push(args.join(" "));
  try {
    const failedDelivery = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "reset-flow@example.com" });
    assert.equal(failedDelivery.status, 200);
    assert.equal(failedDelivery.body.message, forgot.body.message);
    assert.equal(errorLogs.length, 1);
    assert.match(errorLogs[0], /Failed to send password reset email/);
    assert.doesNotMatch(errorLogs[0], /reset-flow@example\.com/);
  } finally {
    config.emailProvider = previousProvider;
    config.brevoApiKey = previousKey;
    config.emailFrom = previousFrom;
    console.error = originalConsoleError;
  }
});

test("login works and logout invalidates existing tokens", async () => {
  const account = await makeAccount({ email: "login@example.com", password: "secret123" });

  const wrongPassword = await request(app)
    .post("/api/auth/login")
    .send({ email: "login@example.com", password: "wrong-password" });
  assert.equal(wrongPassword.status, 401);

  const unknownEmail = await request(app)
    .post("/api/auth/login")
    .send({ email: "missing@example.com", password: "secret123" });
  assert.equal(unknownEmail.status, 401);

  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: "LOGIN@example.com", password: "secret123" });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  const token = login.body.token;
  const beforeLogout = await request(app).get("/api/auth/me").set(auth(token));
  assert.equal(beforeLogout.status, 200);

  const logout = await request(app).post("/api/auth/logout").set(auth(token));
  assert.equal(logout.status, 200);

  const afterLogout = await request(app).get("/api/auth/me").set(auth(token));
  assert.equal(afterLogout.status, 401);

  // The original registration token is invalidated too
  const oldToken = await request(app).get("/api/auth/me").set(auth(account.token));
  assert.equal(oldToken.status, 401);

  // A fresh login works again
  const loginAgain = await request(app)
    .post("/api/auth/login")
    .send({ email: "login@example.com", password: "secret123" });
  assert.equal(loginAgain.status, 200);
  const afterRelogin = await request(app).get("/api/auth/me").set(auth(loginAgain.body.token));
  assert.equal(afterRelogin.status, 200);
});

/* ------------------------------------------------------------------ */
/* Profiles & resumes                                                  */
/* ------------------------------------------------------------------ */

test("profile updates are validated and skills are normalised", async () => {
  const account = await makeAccount({ role: "applicant" });

  const updated = await request(app)
    .put("/api/users/me")
    .set(auth(account.token))
    .send({
      name: "Rohit Kumar",
      title: "Frontend Developer",
      location: "Pune",
      phone: "+91 91234 56789",
      experience: "2 years",
      skills: "React, JavaScript, react, Node.js, CSS",
      bio: "Frontend developer focused on accessible interfaces."
    });

  assert.equal(updated.status, 200);
  assert.equal(updated.body.user.title, "Frontend Developer");
  assert.deepEqual(updated.body.user.skills, ["React", "JavaScript", "Node.js", "CSS"]);

  const asArray = await request(app)
    .put("/api/users/me")
    .set(auth(account.token))
    .send({ skills: ["MongoDB", "Express", "MongoDB"] });
  assert.equal(asArray.status, 200);
  assert.deepEqual(asArray.body.user.skills, ["MongoDB", "Express"]);

  const badWebsite = await request(app)
    .put("/api/users/me")
    .set(auth(account.token))
    .send({ website: "not-a-url" });
  assert.equal(badWebsite.status, 422);

  const other = await makeAccount({ role: "employer", email: "taken@example.com" });
  const duplicateEmail = await request(app)
    .put("/api/users/me")
    .set(auth(account.token))
    .send({ email: other.email.toUpperCase() });
  assert.equal(duplicateEmail.status, 409);
});

test("changing email requires verifying the new address", async () => {
  const account = await makeAccount({ role: "applicant", email: "old-address@example.com" });

  const changed = await request(app)
    .put("/api/users/me")
    .set(auth(account.token))
    .send({ email: "New-Address@example.com" });

  assert.equal(changed.status, 200);
  assert.equal(changed.body.user.email, "new-address@example.com");
  assert.equal(changed.body.user.emailVerified, false);
  assert.match(changed.body.message, /verify/i);

  const verificationMail = latestEmailFor("new-address@example.com", "Verify");
  const verificationToken = extractTokenFromEmail(verificationMail, "verify-email.html");

  const blockedSession = await request(app).get("/api/auth/me").set(auth(account.token));
  assert.equal(blockedSession.status, 403);
  assert.equal(blockedSession.body.code, "EMAIL_NOT_VERIFIED");

  const verify = await request(app)
    .post("/api/auth/verify-email")
    .send({ token: verificationToken });
  assert.equal(verify.status, 200);

  const login = await loginAccount("new-address@example.com", account.password);
  assert.equal(login.status, 200);
  assert.equal(login.body.user.emailVerified, true);
});

test("resume upload, replacement, authorization and deletion", async () => {
  const applicant = await makeAccount({ role: "applicant" });
  const otherApplicant = await makeAccount({ role: "applicant" });
  const employer = await makeAccount({ role: "employer" });

  const missingFile = await request(app).post("/api/users/me/resume").set(auth(applicant.token));
  assert.equal(missingFile.status, 400);

  const badExtension = await uploadResume(applicant.token, "malware.exe", "application/octet-stream");
  assert.equal(badExtension.status, 400);

  const firstUpload = await uploadResume(applicant.token, "my-resume.pdf");
  assert.equal(firstUpload.status, 201);
  assert.equal(firstUpload.body.user.resume.originalName, "my-resume.pdf");
  assert.equal(firstUpload.body.user.resume.mimeType, "application/pdf");
  assert.equal(firstUpload.body.user.resume.fileName, undefined);

  const filesAfterFirst = fs.readdirSync(UPLOAD_DIR);
  assert.equal(filesAfterFirst.length, 1);

  const secondUpload = await uploadResume(applicant.token, "updated-resume.pdf");
  assert.equal(secondUpload.status, 201);
  const filesAfterSecond = fs.readdirSync(UPLOAD_DIR);
  assert.equal(filesAfterSecond.length, 1);
  assert.notEqual(filesAfterSecond[0], filesAfterFirst[0]);

  const ownResume = await request(app)
    .get(`/api/users/${applicant.user.id}/resume`)
    .set(auth(applicant.token));
  assert.equal(ownResume.status, 200);
  assert.match(ownResume.headers["content-type"], /application\/pdf/);
  assert.ok(ownResume.body.length > 0);

  const otherApplicantAccess = await request(app)
    .get(`/api/users/${applicant.user.id}/resume`)
    .set(auth(otherApplicant.token));
  assert.equal(otherApplicantAccess.status, 403);

  // Employer cannot access a resume before the candidate applies to their job
  const employerBeforeApply = await request(app)
    .get(`/api/users/${applicant.user.id}/resume`)
    .set(auth(employer.token));
  assert.equal(employerBeforeApply.status, 403);

  const profileBeforeApply = await request(app)
    .get(`/api/users/${applicant.user.id}`)
    .set(auth(employer.token));
  assert.equal(profileBeforeApply.status, 403);

  // Once the candidate applies, the employer can view profile & resume
  const job = await createJob(employer.token);
  const application = await applyToJob(applicant.token, job.id);
  assert.equal(application.status, 201);

  const employerAfterApply = await request(app)
    .get(`/api/users/${applicant.user.id}/resume`)
    .set(auth(employer.token));
  assert.equal(employerAfterApply.status, 200);

  const profileAfterApply = await request(app)
    .get(`/api/users/${applicant.user.id}`)
    .set(auth(employer.token));
  assert.equal(profileAfterApply.status, 200);
  assert.equal(profileAfterApply.body.user.resume.originalName, "updated-resume.pdf");

  const removed = await request(app)
    .delete("/api/users/me/resume")
    .set(auth(applicant.token));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.user.resume, null);
  assert.equal(fs.readdirSync(UPLOAD_DIR).length, 0);

  const removeAgain = await request(app)
    .delete("/api/users/me/resume")
    .set(auth(applicant.token));
  assert.equal(removeAgain.status, 400);

  const resumeGone = await request(app)
    .get(`/api/users/${applicant.user.id}/resume`)
    .set(auth(applicant.token));
  assert.equal(resumeGone.status, 404);
});

test("cloudinary resume storage persists metadata, streams downloads and deletes assets", async () => {
  const account = await makeAccount({ role: "applicant" });
  const files = new Map();
  const deletedIds = [];

  const originalUpload = cloudinaryProvider.uploadResumeBuffer;
  const originalFetch = cloudinaryProvider.fetchResumeBuffer;
  const originalDelete = cloudinaryProvider.deleteResumeAsset;
  const previousStorage = config.resumeStorage;

  cloudinaryProvider.uploadResumeBuffer = async (buffer, { publicId }) => {
    const storedId = `jobhunt/resumes/${publicId}`;
    files.set(storedId, Buffer.from(buffer));
    return {
      publicId: storedId,
      url: `https://res.cloudinary.com/demo/raw/authenticated/${storedId}`,
      resourceType: "raw"
    };
  };
  cloudinaryProvider.fetchResumeBuffer = async (publicId) => {
    if (!files.has(publicId)) {
      const error = new Error("missing asset");
      error.status = 404;
      throw error;
    }
    return files.get(publicId);
  };
  cloudinaryProvider.deleteResumeAsset = async (publicId) => {
    deletedIds.push(publicId);
    files.delete(publicId);
  };

  config.resumeStorage = "cloudinary";
  try {
    const upload = await uploadResume(account.token, "cloud-resume.pdf");
    assert.equal(upload.status, 201, JSON.stringify(upload.body));
    assert.equal(upload.body.user.resume.originalName, "cloud-resume.pdf");

    const stored = await User.findById(account.user.id);
    assert.equal(stored.resume.storage, "cloudinary");
    assert.equal(stored.resume.fileName, "");
    assert.match(stored.resume.publicId, /^jobhunt\/resumes\/.+\.pdf$/);
    assert.match(stored.resume.url, /^https:\/\/res\.cloudinary\.com\//);
    assert.equal(stored.resume.resourceType, "raw");
    assert.equal(stored.resume.size, PDF_BUFFER.length);
    assert.equal(fs.readdirSync(UPLOAD_DIR).length, 0);
    assert.equal(files.size, 1);

    const download = await request(app)
      .get(`/api/users/${account.user.id}/resume`)
      .set(auth(account.token));
    assert.equal(download.status, 200);
    assert.match(download.headers["content-type"], /application\/pdf/);
    assert.equal(Buffer.compare(download.body, PDF_BUFFER), 0);

    const removed = await request(app)
      .delete("/api/users/me/resume")
      .set(auth(account.token));
    assert.equal(removed.status, 200);
    assert.equal(removed.body.user.resume, null);
    assert.deepEqual(deletedIds, [stored.resume.publicId]);
    assert.equal(files.size, 0);
    const reloaded = await User.findById(account.user.id);
    assert.equal(reloaded.resume, null);
  } finally {
    config.resumeStorage = previousStorage;
    cloudinaryProvider.uploadResumeBuffer = originalUpload;
    cloudinaryProvider.fetchResumeBuffer = originalFetch;
    cloudinaryProvider.deleteResumeAsset = originalDelete;
  }
});

/* ------------------------------------------------------------------ */
/* Jobs: CRUD, filters, sorting, pagination, expiry                    */
/* ------------------------------------------------------------------ */

test("employer can create jobs and validation is enforced", async () => {
  const employer = await makeAccount({ role: "employer", name: "Hiring Co" });

  const invalidCategory = await request(app)
    .post("/api/jobs")
    .set(auth(employer.token))
    .send(jobPayload({ category: "Not A Category" }));
  assert.equal(invalidCategory.status, 422);

  const invalidExperience = await request(app)
    .post("/api/jobs")
    .set(auth(employer.token))
    .send(jobPayload({ experienceLevel: "Galaxy Wizard" }));
  assert.equal(invalidExperience.status, 422);

  const shortDescription = await request(app)
    .post("/api/jobs")
    .set(auth(employer.token))
    .send(jobPayload({ description: "Too short" }));
  assert.equal(shortDescription.status, 422);

  const pastDeadline = await request(app)
    .post("/api/jobs")
    .set(auth(employer.token))
    .send(jobPayload({ deadline: "2020-01-01" }));
  assert.equal(pastDeadline.status, 400);

  const created = await request(app)
    .post("/api/jobs")
    .set(auth(employer.token))
    .send(jobPayload({ companyName: "", deadline: "2099-12-31" }));
  assert.equal(created.status, 201);
  const job = created.body.job;
  assert.equal(job.companyName, "Hiring Co"); // falls back to employer profile
  assert.equal(job.status, "Open");
  assert.equal(job.employerId, employer.user.id);
  assert.equal(job.salaryMin, 8);
  assert.equal(job.salaryMax, 12);
  assert.ok(job.deadline.startsWith("2099-12-31"));
  assert.ok(job.skills.includes("React"));
  assert.equal(job.applicantsCount, undefined);

  const monthly = await createJob(employer.token, { salary: "50000/month", title: "Support Engineer" });
  assert.equal(monthly.salaryMin, 6);
  assert.equal(monthly.salaryMax, 6);

  const noSalary = await createJob(employer.token, { salary: "", title: "General Manager" });
  assert.equal(noSalary.salaryMin, null);
  assert.equal(noSalary.salaryMax, null);
});

test("public job listing supports search, filters, sorting and pagination", async () => {
  const employerA = await makeAccount({ role: "employer", name: "Alpha Tech" });
  const employerB = await makeAccount({ role: "employer", name: "Beta Soft" });

  const job1 = await createJob(employerA.token, {
    title: "React Frontend Developer",
    companyName: "Alpha Tech",
    location: "Bangalore",
    category: "Frontend Development",
    experienceLevel: "Entry Level",
    type: "Full Time",
    salary: "8-12 LPA",
    requirements: "React, JavaScript, CSS"
  });
  const job2 = await createJob(employerA.token, {
    title: "Node.js Backend Engineer",
    companyName: "Alpha Tech",
    location: "Hyderabad",
    category: "Backend Development",
    experienceLevel: "Senior Level",
    type: "Full Time",
    salary: "12-18 LPA",
    requirements: "Node.js, MongoDB, REST APIs"
  });
  const job3 = await createJob(employerB.token, {
    title: "Data Science Intern",
    companyName: "Beta Soft",
    location: "Remote",
    category: "Data Science",
    experienceLevel: "Internship",
    type: "Internship",
    salary: "30000/month",
    requirements: "Python, SQL, Pandas"
  });
  const job4 = await createJob(employerB.token, {
    title: "UI Designer",
    companyName: "Beta Soft",
    location: "Mumbai",
    category: "UI/UX Design",
    type: "Contract",
    salary: "",
    requirements: "Figma, Prototyping, Wireframes"
  });

  const all = await request(app).get("/api/jobs");
  assert.equal(all.status, 200);
  assert.equal(all.body.pagination.total, 4);
  assert.equal(all.body.jobs.length, 4);

  const byTitle = await request(app).get("/api/jobs").query({ title: "react" });
  assert.deepEqual(byTitle.body.jobs.map((j) => j.id), [job1.id]);

  const byCompany = await request(app).get("/api/jobs").query({ company: "beta" });
  assert.equal(byCompany.body.jobs.length, 2);
  assert.deepEqual(new Set(byCompany.body.jobs.map((j) => j.id)), new Set([job3.id, job4.id]));

  const byLocation = await request(app).get("/api/jobs").query({ location: "hyder" });
  assert.deepEqual(byLocation.body.jobs.map((j) => j.id), [job2.id]);

  const byCategory = await request(app).get("/api/jobs").query({ category: "Data Science" });
  assert.deepEqual(byCategory.body.jobs.map((j) => j.id), [job3.id]);

  const byType = await request(app).get("/api/jobs").query({ type: "intern" });
  assert.deepEqual(byType.body.jobs.map((j) => j.id), [job3.id]);

  const bySalary = await request(app).get("/api/jobs").query({ minSalary: "10" });
  assert.deepEqual(new Set(bySalary.body.jobs.map((j) => j.id)), new Set([job1.id, job2.id]));

  const byMaxSalary = await request(app).get("/api/jobs").query({ maxSalary: "10" });
  assert.deepEqual(new Set(byMaxSalary.body.jobs.map((j) => j.id)), new Set([job1.id, job3.id]));

  const byExperience = await request(app).get("/api/jobs").query({ experienceLevel: "Senior Level" });
  assert.deepEqual(byExperience.body.jobs.map((j) => j.id), [job2.id]);

  const bySalaryRange = await request(app)
    .get("/api/jobs")
    .query({ minSalary: "8", maxSalary: "12" });
  assert.deepEqual(new Set(bySalaryRange.body.jobs.map((j) => j.id)), new Set([job1.id, job2.id]));

  const combined = await request(app)
    .get("/api/jobs")
    .query({ company: "alpha", location: "bangalore", category: "Frontend Development" });
  assert.deepEqual(combined.body.jobs.map((j) => j.id), [job1.id]);

  const combinedAll = await request(app)
    .get("/api/jobs")
    .query({
      location: "hyderabad",
      type: "full",
      experienceLevel: "Senior Level",
      minSalary: "12",
      maxSalary: "18"
    });
  assert.deepEqual(combinedAll.body.jobs.map((j) => j.id), [job2.id]);

  const filteredPage1 = await request(app)
    .get("/api/jobs")
    .query({ company: "alpha", page: 1, limit: 1, sort: "title-asc" });
  const filteredPage2 = await request(app)
    .get("/api/jobs")
    .query({ company: "alpha", page: 2, limit: 1, sort: "title-asc" });
  assert.equal(filteredPage1.body.jobs[0].id, job2.id);
  assert.equal(filteredPage2.body.jobs[0].id, job1.id);
  assert.equal(filteredPage2.body.pagination.total, 2);
  assert.equal(filteredPage2.body.pagination.page, 2);

  const keyword = await request(app).get("/api/jobs").query({ q: "mongodb" });
  assert.deepEqual(keyword.body.jobs.map((j) => j.id), [job2.id]);

  // Regex metacharacters are escaped (no wildcard injection)
  const regexInjection = await request(app).get("/api/jobs").query({ title: ".*" });
  assert.equal(regexInjection.body.jobs.length, 0);

  const salaryHigh = await request(app).get("/api/jobs").query({ sort: "salary-high" });
  assert.deepEqual(salaryHigh.body.jobs.slice(0, 2).map((j) => j.id), [job2.id, job1.id]);
  assert.equal(salaryHigh.body.jobs[3].id, job4.id); // unknown salary sorts last

  const salaryLow = await request(app).get("/api/jobs").query({ sort: "salary-low" });
  assert.equal(salaryLow.body.jobs[0].id, job3.id); // 6 LPA
  assert.equal(salaryLow.body.jobs[1].id, job1.id); // 8 LPA
  assert.equal(salaryLow.body.jobs[3].id, job4.id); // unknown salary sorts last

  const titleAsc = await request(app).get("/api/jobs").query({ sort: "title-asc" });
  assert.deepEqual(
    titleAsc.body.jobs.map((j) => j.title),
    ["Data Science Intern", "Node.js Backend Engineer", "React Frontend Developer", "UI Designer"]
  );

  const page1 = await request(app).get("/api/jobs").query({ page: 1, limit: 2 });
  assert.equal(page1.body.jobs.length, 2);
  assert.equal(page1.body.pagination.totalPages, 2);
  assert.equal(page1.body.pagination.hasNextPage, true);
  assert.equal(page1.body.pagination.hasPrevPage, false);

  const page2 = await request(app).get("/api/jobs").query({ page: 2, limit: 2 });
  assert.equal(page2.body.jobs.length, 2);
  assert.equal(page2.body.pagination.hasNextPage, false);
  assert.equal(page2.body.pagination.hasPrevPage, true);

  const page1Ids = new Set(page1.body.jobs.map((j) => j.id));
  assert.ok(page2.body.jobs.every((j) => !page1Ids.has(j.id)));

  const detail = await request(app).get(`/api/jobs/${job1.id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.job.title, "React Frontend Developer");
  assert.equal(detail.body.job.hasApplied, undefined);

  const invalidId = await request(app).get("/api/jobs/not-an-id");
  assert.equal(invalidId.status, 422);

  const missing = await request(app).get(`/api/jobs/${new mongoose.Types.ObjectId()}`);
  assert.equal(missing.status, 404);
});

test("employer job ownership, editing, closing, expiry and deletion", async () => {
  const owner = await makeAccount({ role: "employer" });
  const intruder = await makeAccount({ role: "employer" });
  const applicant = await createApplicantWithResume();

  const job = await createJob(owner.token, { title: "Junior Developer", salary: "4-6 LPA" });

  const intruderEdit = await request(app)
    .put(`/api/jobs/${job.id}`)
    .set(auth(intruder.token))
    .send({ title: "Hacked" });
  assert.equal(intruderEdit.status, 403);

  const intruderDelete = await request(app).delete(`/api/jobs/${job.id}`).set(auth(intruder.token));
  assert.equal(intruderDelete.status, 403);

  const edited = await request(app)
    .put(`/api/jobs/${job.id}`)
    .set(auth(owner.token))
    .send({ title: "Mid-level Developer", salary: "10-15 LPA", deadline: "2099-06-30" });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.job.title, "Mid-level Developer");
  assert.equal(edited.body.job.salaryMin, 10);
  assert.equal(edited.body.job.salaryMax, 15);

  const closed = await request(app)
    .patch(`/api/jobs/${job.id}`)
    .set(auth(owner.token))
    .send({ status: "Closed" });
  assert.equal(closed.status, 200);
  assert.equal(closed.body.job.status, "Closed");

  const publicAfterClose = await request(app).get("/api/jobs");
  assert.equal(publicAfterClose.body.jobs.length, 0);

  const detailAfterClose = await request(app).get(`/api/jobs/${job.id}`);
  assert.equal(detailAfterClose.body.job.status, "Closed");

  // Applications to closed jobs are rejected
  const closedApply = await applyToJob(applicant.token, job.id);
  assert.equal(closedApply.status, 400);

  // Re-open
  const reopened = await request(app)
    .patch(`/api/jobs/${job.id}`)
    .set(auth(owner.token))
    .send({ status: "Open" });
  assert.equal(reopened.status, 200);
  assert.equal(reopened.body.job.status, "Open");
  const publicAfterReopen = await request(app).get("/api/jobs");
  assert.equal(publicAfterReopen.body.jobs.length, 1);

  // Simulate an expired job
  await Job.updateOne({ _id: job.id }, { $set: { deadline: new Date(Date.now() - 60_000) } });
  const publicAfterExpiry = await request(app).get("/api/jobs");
  assert.equal(publicAfterExpiry.body.jobs.length, 0);
  const detailAfterExpiry = await request(app).get(`/api/jobs/${job.id}`);
  assert.equal(detailAfterExpiry.body.job.status, "Expired");

  const reopenExpired = await request(app)
    .patch(`/api/jobs/${job.id}`)
    .set(auth(owner.token))
    .send({ status: "Open" });
  assert.equal(reopenExpired.status, 400);

  const extendDeadline = await request(app)
    .patch(`/api/jobs/${job.id}`)
    .set(auth(owner.token))
    .send({ deadline: "2099-12-31" });
  assert.equal(extendDeadline.status, 200);
  assert.equal(extendDeadline.body.job.status, "Open");

  const employerJobs = await request(app).get("/api/jobs/employer/me").set(auth(owner.token));
  assert.equal(employerJobs.status, 200);
  assert.equal(employerJobs.body.jobs.length, 1);
  assert.equal(employerJobs.body.jobs[0].applicantsCount, 0);

  const intruderJobs = await request(app).get("/api/jobs/employer/me").set(auth(intruder.token));
  assert.equal(intruderJobs.body.jobs.length, 0);

  // Save + apply, then delete the job and verify cascade cleanup
  await request(app).post(`/api/saved-jobs/${job.id}`).set(auth(applicant.token));
  const applied = await applyToJob(applicant.token, job.id);
  assert.equal(applied.status, 201);

  const withCount = await request(app).get("/api/jobs/employer/me").set(auth(owner.token));
  assert.equal(withCount.body.jobs[0].applicantsCount, 1);

  const deleted = await request(app).delete(`/api/jobs/${job.id}`).set(auth(owner.token));
  assert.equal(deleted.status, 200);

  assert.equal(await Job.countDocuments({ _id: job.id }), 0);
  assert.equal(await Application.countDocuments({ job: job.id }), 0);
  assert.equal(await SavedJob.countDocuments({ job: job.id }), 0);

  const removalNote = await Notification.findOne({
    recipient: applicant.user.id,
    type: "job_removed"
  }).lean();
  assert.ok(removalNote);
  assert.match(removalNote.message, /no longer available/i);
});

test("employer job list filters by status and search term", async () => {
  const employer = await makeAccount({ role: "employer" });
  const openJob = await createJob(employer.token, { title: "Open Role" });
  const expiredJob = await createJob(employer.token, { title: "Expired Role" });
  const closedJob = await createJob(employer.token, { title: "Closed Role" });

  await Job.updateOne({ _id: expiredJob.id }, { $set: { deadline: new Date(Date.now() - 60_000) } });
  await Job.updateOne({ _id: closedJob.id }, { $set: { status: "Closed" } });

  const open = await request(app)
    .get("/api/jobs/employer/me")
    .query({ status: "open" })
    .set(auth(employer.token));
  assert.deepEqual(open.body.jobs.map((j) => j.id), [openJob.id]);

  const expired = await request(app)
    .get("/api/jobs/employer/me")
    .query({ status: "expired" })
    .set(auth(employer.token));
  assert.deepEqual(expired.body.jobs.map((j) => j.id), [expiredJob.id]);
  assert.equal(expired.body.jobs[0].status, "Expired");

  const closed = await request(app)
    .get("/api/jobs/employer/me")
    .query({ status: "closed" })
    .set(auth(employer.token));
  assert.deepEqual(closed.body.jobs.map((j) => j.id), [closedJob.id]);

  const search = await request(app)
    .get("/api/jobs/employer/me")
    .query({ q: "expired" })
    .set(auth(employer.token));
  assert.deepEqual(search.body.jobs.map((j) => j.id), [expiredJob.id]);

  const paged = await request(app)
    .get("/api/jobs/employer/me")
    .query({ page: 1, limit: 2 })
    .set(auth(employer.token));
  assert.equal(paged.body.jobs.length, 2);
  assert.equal(paged.body.pagination.total, 3);
  assert.equal(paged.body.pagination.totalPages, 2);
});

/* ------------------------------------------------------------------ */
/* Applications, status tracking, saved jobs, notifications            */
/* ------------------------------------------------------------------ */

test("application lifecycle: apply, duplicate rules, employer pipeline, notifications", async () => {
  const employer = await makeAccount({ role: "employer", name: "Hiring Co" });
  const otherEmployer = await makeAccount({ role: "employer", name: "Other Co" });
  const applicant = await makeAccount({ role: "applicant" });
  const job = await createJob(employer.token, { title: "React Developer" });
  const otherJob = await createJob(otherEmployer.token, { title: "Other Role" });

  // Resume is required before applying
  const noResume = await applyToJob(applicant.token, job.id);
  assert.equal(noResume.status, 400);
  assert.match(noResume.body.message, /resume/i);

  // Employers cannot apply
  const employerApply = await applyToJob(employer.token, job.id);
  assert.equal(employerApply.status, 403);

  const upload = await uploadResume(applicant.token);
  assert.equal(upload.status, 201);

  const applied = await applyToJob(applicant.token, job.id);
  assert.equal(applied.status, 201);
  assert.equal(applied.body.application.status, "Applied");
  assert.equal(applied.body.application.jobId, job.id);
  assert.equal(applied.body.application.job.title, "React Developer");
  assert.equal(applied.body.application.timeline.length, 1);
  assert.equal(applied.body.application.timeline[0].status, "Applied");

  const duplicate = await applyToJob(applicant.token, job.id);
  assert.equal(duplicate.status, 409);

  const missingJob = await applyToJob(applicant.token, new mongoose.Types.ObjectId().toString());
  assert.equal(missingJob.status, 404);

  // Applicant's applications list and status filter
  const mine = await request(app).get("/api/applications/me").set(auth(applicant.token));
  assert.equal(mine.status, 200);
  assert.equal(mine.body.applications.length, 1);
  assert.equal(mine.body.applications[0].job.title, "React Developer");
  assert.equal(mine.body.pagination.total, 1);

  const filteredEmpty = await request(app)
    .get("/api/applications/me")
    .query({ status: "Hired" })
    .set(auth(applicant.token));
  assert.equal(filteredEmpty.body.applications.length, 0);

  // Employer gets a notification about the new applicant
  const employerNotes = await request(app)
    .get("/api/notifications")
    .set(auth(employer.token));
  assert.equal(employerNotes.status, 200);
  assert.equal(employerNotes.body.unreadCount, 1);
  assert.equal(employerNotes.body.notifications[0].type, "application_submitted");
  assert.match(employerNotes.body.notifications[0].message, /React Developer/);

  // Employer pipeline includes applicant profile + resume metadata
  const pipeline = await request(app)
    .get("/api/applications/employer")
    .set(auth(employer.token));
  assert.equal(pipeline.status, 200);
  assert.equal(pipeline.body.applications.length, 1);
  const pipelineApp = pipeline.body.applications[0];
  assert.equal(pipelineApp.applicant.id, applicant.user.id);
  assert.equal(pipelineApp.applicant.email, applicant.email);
  assert.equal(pipelineApp.applicant.resume.originalName, "resume.pdf");
  assert.equal(pipelineApp.applicant.password, undefined);

  // Filter by job
  const byJob = await request(app)
    .get("/api/applications/employer")
    .query({ job: job.id })
    .set(auth(employer.token));
  assert.equal(byJob.body.applications.length, 1);
  const byOtherJob = await request(app)
    .get("/api/applications/employer")
    .query({ job: otherJob.id })
    .set(auth(employer.token));
  assert.equal(byOtherJob.body.applications.length, 0);

  // Other employers see nothing and cannot change status
  const otherPipeline = await request(app)
    .get("/api/applications/employer")
    .set(auth(otherEmployer.token));
  assert.equal(otherPipeline.body.applications.length, 0);

  const applicationId = applied.body.application.id;
  const applicantCannotUpdate = await request(app)
    .patch(`/api/applications/${applicationId}/status`)
    .set(auth(applicant.token))
    .send({ status: "Hired" });
  assert.equal(applicantCannotUpdate.status, 403);

  const otherEmployerUpdate = await request(app)
    .patch(`/api/applications/${applicationId}/status`)
    .set(auth(otherEmployer.token))
    .send({ status: "Hired" });
  assert.equal(otherEmployerUpdate.status, 403);

  const invalidStatus = await request(app)
    .patch(`/api/applications/${applicationId}/status`)
    .set(auth(employer.token))
    .send({ status: "Offered" });
  assert.equal(invalidStatus.status, 422);

  const updated = await request(app)
    .patch(`/api/applications/${applicationId}/status`)
    .set(auth(employer.token))
    .send({ status: "Interview Scheduled", note: "Technical round on Friday" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.application.status, "Interview Scheduled");
  assert.equal(updated.body.application.timeline.length, 2);
  assert.equal(updated.body.application.timeline[1].status, "Interview Scheduled");
  assert.equal(updated.body.application.timeline[1].note, "Technical round on Friday");

  // Same status again does not create extra timeline entries or notifications
  const unchanged = await request(app)
    .patch(`/api/applications/${applicationId}/status`)
    .set(auth(employer.token))
    .send({ status: "Interview Scheduled" });
  assert.equal(unchanged.status, 200);
  assert.equal(unchanged.body.application.timeline.length, 2);

  // Applicant receives status notification
  const applicantNotes = await request(app)
    .get("/api/notifications")
    .set(auth(applicant.token));
  assert.equal(applicantNotes.status, 200);
  assert.equal(applicantNotes.body.unreadCount, 1);
  const note = applicantNotes.body.notifications[0];
  assert.equal(note.type, "application_status");
  assert.match(note.title, /Interview Scheduled/);
  assert.match(note.message, /React Developer/);

  // Mark single notification read
  const marked = await request(app)
    .patch(`/api/notifications/${note.id}/read`)
    .set(auth(applicant.token));
  assert.equal(marked.status, 200);
  assert.equal(marked.body.notification.read, true);
  assert.equal(marked.body.unreadCount, 0);

  const otherUserMark = await request(app)
    .patch(`/api/notifications/${note.id}/read`)
    .set(auth(employer.token));
  assert.equal(otherUserMark.status, 404);

  // Mark all read for employer
  const markAll = await request(app).patch("/api/notifications/read-all").set(auth(employer.token));
  assert.equal(markAll.status, 200);
  assert.equal(markAll.body.unreadCount, 0);

  const employerNotesAfter = await request(app)
    .get("/api/notifications")
    .set(auth(employer.token));
  assert.equal(employerNotesAfter.body.unreadCount, 0);
  assert.equal(employerNotesAfter.body.notifications[0].read, true);

  // Employer can now see the applicant's profile and resume (already covered in resume test too)
  const resume = await request(app)
    .get(`/api/users/${applicant.user.id}/resume`)
    .set(auth(employer.token));
  assert.equal(resume.status, 200);
});

test("application emails use Brevo, avoid duplicates and tolerate delivery failures", async () => {
  const employer = await makeAccount({
    role: "employer",
    name: "Notify Co",
    email: "recruiter-notify@example.com"
  });
  const applicant = await makeAccount({
    role: "applicant",
    name: "Notify Applicant",
    email: "applicant-notify@example.com"
  });
  const job = await createJob(employer.token, {
    title: "Email Test Engineer",
    companyName: "Notify Co"
  });
  await uploadResume(applicant.token);

  const previousProvider = config.emailProvider;
  const previousKey = config.brevoApiKey;
  const previousFrom = config.emailFrom;
  const originalFetch = global.fetch;
  const originalConsoleError = console.error;
  const apiKey = "xkeysib-application-secret-key";
  const payloads = [];
  const errorLogs = [];
  let failNext = false;

  config.emailProvider = "brevo";
  config.brevoApiKey = apiKey;
  config.emailFrom = "JobHunt <no-reply@jobhunt.test>";
  console.error = (...args) => errorLogs.push(args.join(" "));
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(options.headers["api-key"], apiKey);
    if (failNext) {
      return {
        ok: false,
        status: 503,
        text: async () =>
          JSON.stringify({
            code: "unavailable",
            message: `Provider failed for ${applicant.email} using ${apiKey}`
          })
      };
    }
    payloads.push(JSON.parse(options.body));
    return {
      ok: true,
      status: 201,
      json: async () => ({ messageId: `<notification-${payloads.length}@brevo>` })
    };
  };

  try {
    const applied = await applyToJob(applicant.token, job.id);
    assert.equal(applied.status, 201);
    assert.equal(payloads.length, 2);

    const applicantMail = payloads.find((mail) => mail.to[0].email === applicant.email);
    assert.ok(applicantMail);
    assert.match(applicantMail.subject, /Application submitted: Email Test Engineer at Notify Co/);
    assert.match(applicantMail.textContent, /submitted successfully/);
    assert.match(applicantMail.textContent, /Applicant-dashboard\.html#applications/);

    const recruiterMail = payloads.find((mail) => mail.to[0].email === employer.email);
    assert.ok(recruiterMail);
    assert.match(recruiterMail.subject, /New application for Email Test Engineer/);
    assert.match(recruiterMail.textContent, /Notify Applicant/);
    assert.match(recruiterMail.textContent, /employer-dashboard\.html#applications/);

    const duplicate = await applyToJob(applicant.token, job.id);
    assert.equal(duplicate.status, 409);
    assert.equal(payloads.length, 2);

    const applicationId = applied.body.application.id;
    const updated = await request(app)
      .patch(`/api/applications/${applicationId}/status`)
      .set(auth(employer.token))
      .send({ status: "Interview Scheduled", note: "Technical round <b>Friday</b>" });
    assert.equal(updated.status, 200);
    assert.equal(payloads.length, 3);

    const statusMail = payloads[2];
    assert.equal(statusMail.to[0].email, applicant.email);
    assert.match(statusMail.subject, /Application update: Email Test Engineer is now Interview Scheduled/);
    assert.match(statusMail.textContent, /Technical round <b>Friday<\/b>/);
    assert.match(statusMail.htmlContent, /Technical round &lt;b&gt;Friday&lt;\/b&gt;/);
    assert.match(statusMail.htmlContent, /Applicant-dashboard\.html#applications/);

    const applicantNotes = await request(app)
      .get("/api/notifications")
      .set(auth(applicant.token));
    assert.equal(applicantNotes.body.unreadCount, 1);

    const unchanged = await request(app)
      .patch(`/api/applications/${applicationId}/status`)
      .set(auth(employer.token))
      .send({ status: "Interview Scheduled" });
    assert.equal(unchanged.status, 200);
    assert.equal(payloads.length, 3);
    const unchangedNotes = await request(app)
      .get("/api/notifications")
      .set(auth(applicant.token));
    assert.equal(unchangedNotes.body.unreadCount, 1);

    failNext = true;
    const shortlisted = await request(app)
      .patch(`/api/applications/${applicationId}/status`)
      .set(auth(employer.token))
      .send({ status: "Shortlisted", note: "Moving to the next round" });
    assert.equal(shortlisted.status, 200);
    assert.equal(shortlisted.body.application.status, "Shortlisted");
    assert.equal(shortlisted.body.application.timeline.length, 3);
    assert.ok(errorLogs.some((line) => /Failed to send application status email/.test(line)));
    assert.equal(errorLogs.join("\n").includes(applicant.email), false);
    assert.equal(errorLogs.join("\n").includes(apiKey), false);

    const afterFailureNotes = await request(app)
      .get("/api/notifications")
      .set(auth(applicant.token));
    assert.equal(afterFailureNotes.body.unreadCount, 2);
  } finally {
    config.emailProvider = previousProvider;
    config.brevoApiKey = previousKey;
    config.emailFrom = previousFrom;
    global.fetch = originalFetch;
    console.error = originalConsoleError;
  }
});

test("application tracking supports new statuses, timeline history and legacy statuses", async () => {
  const employer = await makeAccount({ role: "employer", name: "Tracking Co" });
  const applicant = await createApplicantWithResume();
  const job = await createJob(employer.token, {
    title: "Tracking Role",
    companyName: "Tracking Co"
  });
  const secondJob = await createJob(employer.token, {
    title: "Legacy Status Role",
    companyName: "Tracking Co"
  });

  const applied = await applyToJob(applicant.token, job.id);
  assert.equal(applied.status, 201);
  const applicationId = applied.body.application.id;

  const shortlisted = await request(app)
    .patch(`/api/applications/${applicationId}/status`)
    .set(auth(employer.token))
    .send({ status: "Shortlisted", note: "Strong portfolio" });
  assert.equal(shortlisted.status, 200);
  assert.equal(shortlisted.body.application.status, "Shortlisted");

  const interview = await request(app)
    .patch(`/api/applications/${applicationId}/status`)
    .set(auth(employer.token))
    .send({ status: "Interview", note: "First interview" });
  assert.equal(interview.status, 200);
  assert.equal(interview.body.application.status, "Interview Scheduled");

  const selected = await request(app)
    .patch(`/api/applications/${applicationId}/status`)
    .set(auth(employer.token))
    .send({ status: "Selected", note: "Offer shared" });
  assert.equal(selected.status, 200);
  assert.equal(selected.body.application.status, "Selected");
  assert.deepEqual(
    selected.body.application.timeline.map((entry) => entry.status),
    ["Applied", "Shortlisted", "Interview Scheduled", "Selected"]
  );
  assert.ok(selected.body.application.timeline.every((entry) => entry.changedAt));
  assert.ok(selected.body.application.updatedAt);

  const mySelected = await request(app)
    .get("/api/applications/me")
    .query({ status: "Selected" })
    .set(auth(applicant.token));
  assert.equal(mySelected.status, 200);
  assert.equal(mySelected.body.applications.length, 1);
  assert.equal(mySelected.body.applications[0].id, applicationId);
  assert.equal(mySelected.body.applications[0].timeline.length, 4);

  const employerSelected = await request(app)
    .get("/api/applications/employer")
    .query({ status: "Selected" })
    .set(auth(employer.token));
  assert.equal(employerSelected.status, 200);
  assert.equal(employerSelected.body.applications.length, 1);

  // Existing legacy "Hired" records remain valid, readable and grouped with Selected.
  const legacyApplied = await applyToJob(applicant.token, secondJob.id);
  assert.equal(legacyApplied.status, 201);
  const legacyUpdated = await request(app)
    .patch(`/api/applications/${legacyApplied.body.application.id}/status`)
    .set(auth(employer.token))
    .send({ status: "Hired", note: "Legacy offer status" });
  assert.equal(legacyUpdated.status, 200);
  assert.equal(legacyUpdated.body.application.status, "Hired");

  const groupedSelected = await request(app)
    .get("/api/applications/me")
    .query({ status: "Selected" })
    .set(auth(applicant.token));
  assert.equal(groupedSelected.body.applications.length, 2);
  assert.deepEqual(
    new Set(groupedSelected.body.applications.map((item) => item.status)),
    new Set(["Selected", "Hired"])
  );

  const dashboard = await request(app)
    .get("/api/dashboard/applicant")
    .set(auth(applicant.token));
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.stats.selected, 2);
  assert.equal(dashboard.body.stats.hired, 1);
  assert.equal(dashboard.body.stats.byStatus.Selected, 1);
  assert.equal(dashboard.body.stats.byStatus.Hired, 1);
});

test("cover-letter input is ignored and legacy application data remains readable", async () => {
  const employer = await makeAccount({ role: "employer", name: "Legacy Co" });
  const applicant = await makeAccount({ role: "applicant" });
  const job = await createJob(employer.token, { title: "Backward Compatible Role" });
  await uploadResume(applicant.token);

  const applied = await request(app)
    .post(`/api/jobs/${job.id}/apply`)
    .set(auth(applicant.token))
    .send({ coverLetter: "This should not be stored." });
  assert.equal(applied.status, 201);
  assert.equal(Object.prototype.hasOwnProperty.call(applied.body.application, "coverLetter"), false);

  const stored = await Application.collection.findOne({
    _id: new mongoose.Types.ObjectId(applied.body.application.id)
  });
  assert.ok(stored);
  assert.equal(Object.prototype.hasOwnProperty.call(stored, "coverLetter"), false);

  // Existing records that still contain a legacy coverLetter field remain readable.
  const legacyJob = await createJob(employer.token, { title: "Legacy Role" });
  const legacyInsert = await Application.collection.insertOne({
    job: new mongoose.Types.ObjectId(legacyJob.id),
    applicant: new mongoose.Types.ObjectId(applicant.user.id),
    employer: new mongoose.Types.ObjectId(employer.user.id),
    status: "Applied",
    coverLetter: "Legacy persisted cover letter",
    timeline: [{ status: "Applied", changedAt: new Date(), note: "Legacy application." }],
    createdAt: new Date(),
    updatedAt: new Date()
  });

  const mine = await request(app).get("/api/applications/me").set(auth(applicant.token));
  assert.equal(mine.status, 200);
  const legacySerialized = mine.body.applications.find(
    (item) => item.id === String(legacyInsert.insertedId)
  );
  assert.ok(legacySerialized);
  assert.equal(Object.prototype.hasOwnProperty.call(legacySerialized, "coverLetter"), false);

  const legacyStored = await Application.collection.findOne({ _id: legacyInsert.insertedId });
  assert.equal(legacyStored.coverLetter, "Legacy persisted cover letter");
});

test("saved jobs: bookmark, annotate listings, duplicate handling and removal", async () => {
  const employer = await makeAccount({ role: "employer" });
  const applicant = await createApplicantWithResume();
  const job1 = await createJob(employer.token, { title: "Saved Role 1" });
  const job2 = await createJob(employer.token, { title: "Saved Role 2" });

  const guestSaved = await request(app).get("/api/saved-jobs");
  assert.equal(guestSaved.status, 401);

  const save1 = await request(app).post(`/api/saved-jobs/${job1.id}`).set(auth(applicant.token));
  assert.equal(save1.status, 201);
  assert.equal(save1.body.saved, true);

  const saveAgain = await request(app).post(`/api/saved-jobs/${job1.id}`).set(auth(applicant.token));
  assert.equal(saveAgain.status, 200);
  assert.match(saveAgain.body.message, /already saved/i);

  await request(app).post(`/api/saved-jobs/${job2.id}`).set(auth(applicant.token));
  await applyToJob(applicant.token, job1.id);

  const savedList = await request(app).get("/api/saved-jobs").set(auth(applicant.token));
  assert.equal(savedList.status, 200);
  assert.equal(savedList.body.jobs.length, 2);
  const saved1 = savedList.body.jobs.find((j) => j.id === job1.id);
  assert.equal(saved1.isSaved, true);
  assert.equal(saved1.hasApplied, true);
  const saved2 = savedList.body.jobs.find((j) => j.id === job2.id);
  assert.equal(saved2.hasApplied, false);

  // Public listing is enriched for the logged-in applicant
  const publicWithAuth = await request(app).get("/api/jobs").set(auth(applicant.token));
  const publicJob1 = publicWithAuth.body.jobs.find((j) => j.id === job1.id);
  const publicJob2 = publicWithAuth.body.jobs.find((j) => j.id === job2.id);
  assert.equal(publicJob1.isSaved, true);
  assert.equal(publicJob1.hasApplied, true);
  assert.equal(publicJob2.isSaved, true);
  assert.equal(publicJob2.hasApplied, false);

  // Guest listing has no personal flags
  const publicGuest = await request(app).get("/api/jobs");
  assert.equal(publicGuest.body.jobs[0].isSaved, undefined);

  // Detail endpoint includes flags for applicants
  const detail = await request(app).get(`/api/jobs/${job1.id}`).set(auth(applicant.token));
  assert.equal(detail.body.job.isSaved, true);
  assert.equal(detail.body.job.hasApplied, true);

  const removed = await request(app).delete(`/api/saved-jobs/${job1.id}`).set(auth(applicant.token));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.saved, false);

  const savedAfterRemove = await request(app).get("/api/saved-jobs").set(auth(applicant.token));
  assert.equal(savedAfterRemove.body.jobs.length, 1);
  assert.equal(savedAfterRemove.body.jobs[0].id, job2.id);

  const saveMissingJob = await request(app)
    .post(`/api/saved-jobs/${new mongoose.Types.ObjectId()}`)
    .set(auth(applicant.token));
  assert.equal(saveMissingJob.status, 404);

  const employerSave = await request(app).post(`/api/saved-jobs/${job1.id}`).set(auth(employer.token));
  assert.equal(employerSave.status, 403);
});

/* ------------------------------------------------------------------ */
/* Recommendations & dashboard statistics                              */
/* ------------------------------------------------------------------ */

test("job recommendations are based on applicant skills", async () => {
  const employer = await makeAccount({ role: "employer" });
  const applicant = await createApplicantWithResume();

  await createJob(employer.token, {
    title: "React Frontend Developer",
    category: "Frontend Development",
    requirements: "React, JavaScript, CSS, HTML",
    description: "Build accessible user interfaces with React and modern CSS for our product team."
  });
  await createJob(employer.token, {
    title: "Node.js Backend Engineer",
    category: "Backend Development",
    requirements: "Node.js, Express, MongoDB, REST APIs",
    description: "Develop scalable backend services and REST APIs using Node.js and MongoDB."
  });
  await createJob(employer.token, {
    title: "Python Data Scientist",
    category: "Data Science",
    requirements: "Python, Pandas, SQL, Machine Learning",
    description: "Analyse datasets and build predictive models with Python and machine learning."
  });

  const withoutSkills = await request(app)
    .get("/api/jobs/recommended")
    .set(auth(applicant.token));
  assert.equal(withoutSkills.status, 200);
  assert.equal(withoutSkills.body.basedOnSkills, false);
  assert.equal(withoutSkills.body.jobs.length, 0);
  assert.match(withoutSkills.body.message, /skills/i);

  await request(app)
    .put("/api/users/me")
    .set(auth(applicant.token))
    .send({ skills: "React, CSS, Node.js" });

  const recommended = await request(app)
    .get("/api/jobs/recommended")
    .set(auth(applicant.token));
  assert.equal(recommended.status, 200);
  assert.equal(recommended.body.basedOnSkills, true);
  assert.equal(recommended.body.jobs.length, 2);
  assert.equal(recommended.body.jobs[0].title, "React Frontend Developer");
  assert.ok(recommended.body.jobs[0].matchScore >= recommended.body.jobs[1].matchScore);
  assert.ok(recommended.body.jobs[0].matchedSkills.includes("React"));
  assert.ok(recommended.body.jobs[0].matchedSkills.includes("CSS"));
  assert.equal(recommended.body.jobs[1].title, "Node.js Backend Engineer");
  assert.ok(recommended.body.jobs[1].matchedSkills.includes("Node.js"));
  assert.equal(recommended.body.jobs[1].isSaved, false);
  assert.equal(recommended.body.jobs[1].hasApplied, false);

  const paged = await request(app)
    .get("/api/jobs/recommended")
    .query({ page: 1, limit: 1 })
    .set(auth(applicant.token));
  assert.equal(paged.body.jobs.length, 1);
  assert.equal(paged.body.pagination.total, 2);
  assert.equal(paged.body.pagination.totalPages, 2);

  const noMatches = await request(app)
    .put("/api/users/me")
    .set(auth(applicant.token))
    .send({ skills: "Cobol, Fortran" });
  assert.equal(noMatches.status, 200);
  const empty = await request(app).get("/api/jobs/recommended").set(auth(applicant.token));
  assert.equal(empty.body.jobs.length, 0);
  assert.match(empty.body.message, /no open jobs match/i);
});

test("dashboard statistics reflect real data and enforce roles", async () => {
  const employer = await makeAccount({ role: "employer", name: "Stats Co" });
  const applicant = await createApplicantWithResume();
  const openJob = await createJob(employer.token, { title: "Open Role" });
  const secondJob = await createJob(employer.token, { title: "Second Role" });
  await createJob(employer.token, { title: "Closed Role" });

  const closed = await Job.findOne({ title: "Closed Role" });
  await Job.updateOne({ _id: closed._id }, { $set: { status: "Closed" } });

  await applyToJob(applicant.token, openJob.id);
  await applyToJob(applicant.token, secondJob.id);
  await request(app).post(`/api/saved-jobs/${secondJob.id}`).set(auth(applicant.token));

  const applications = await request(app).get("/api/applications/me").set(auth(applicant.token));
  const firstApplicationId = applications.body.applications.find((a) => a.job.id === openJob.id).id;
  await request(app)
    .patch(`/api/applications/${firstApplicationId}/status`)
    .set(auth(employer.token))
    .send({ status: "Interview Scheduled" });

  const applicantDashboard = await request(app)
    .get("/api/dashboard/applicant")
    .set(auth(applicant.token));
  assert.equal(applicantDashboard.status, 200);
  assert.equal(applicantDashboard.body.stats.totalApplications, 2);
  assert.equal(applicantDashboard.body.stats.byStatus["Interview Scheduled"], 1);
  assert.equal(applicantDashboard.body.stats.byStatus.Applied, 1);
  assert.equal(applicantDashboard.body.stats.interviews, 1);
  assert.equal(applicantDashboard.body.stats.savedJobs, 1);
  assert.equal(applicantDashboard.body.stats.openJobs, 2);
  assert.equal(applicantDashboard.body.recentApplications.length, 2);

  const employerDashboard = await request(app)
    .get("/api/dashboard/employer")
    .set(auth(employer.token));
  assert.equal(employerDashboard.status, 200);
  assert.equal(employerDashboard.body.stats.totalJobs, 3);
  assert.equal(employerDashboard.body.stats.openJobs, 2);
  assert.equal(employerDashboard.body.stats.closedJobs, 1);
  assert.equal(employerDashboard.body.stats.expiredJobs, 0);
  assert.equal(employerDashboard.body.stats.totalApplications, 2);
  assert.equal(employerDashboard.body.stats.interviews, 1);
  assert.equal(employerDashboard.body.recentApplications.length, 2);
  assert.ok(employerDashboard.body.recentApplications[0].applicant.email);

  const applicantForbidden = await request(app)
    .get("/api/dashboard/employer")
    .set(auth(applicant.token));
  assert.equal(applicantForbidden.status, 403);

  const employerForbidden = await request(app)
    .get("/api/dashboard/applicant")
    .set(auth(employer.token));
  assert.equal(employerForbidden.status, 403);
});

/* ------------------------------------------------------------------ */
/* Newsletter                                                          */
/* ------------------------------------------------------------------ */

test("newsletter subscription validates and de-duplicates emails", async () => {
  const invalid = await request(app).post("/api/newsletter").send({ email: "nope" });
  assert.equal(invalid.status, 422);

  const created = await request(app)
    .post("/api/newsletter")
    .send({ email: "Reader@Example.com" });
  assert.equal(created.status, 201);
  assert.match(created.body.message, /subscribed/i);

  const duplicate = await request(app)
    .post("/api/newsletter")
    .send({ email: "reader@example.com" });
  assert.equal(duplicate.status, 200);
  assert.match(duplicate.body.message, /already subscribed/i);

  const count = await NewsletterSubscriber.countDocuments();
  assert.equal(count, 1);
  const stored = await NewsletterSubscriber.findOne().lean();
  assert.equal(stored.email, "reader@example.com");
});

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

async function makeAdmin(overrides = {}) {
  const email = overrides.email || `admin-${Date.now()}-${Math.random().toString(16).slice(2)}@test.com`;
  await User.create({
    name: overrides.name || "Test Admin",
    email,
    password: "secret123",
    role: "admin",
    title: "Administrator"
  });
  const res = await request(app).post("/api/auth/login").send({ email, password: "secret123" });
  assert.equal(res.status, 200, `admin login failed: ${JSON.stringify(res.body)}`);
  assert.equal(res.body.user.role, "admin");
  return { token: res.body.token, user: res.body.user, email };
}

test("admin routes require authentication and admin role, and overview reports platform stats", async () => {
  const guest = await request(app).get("/api/admin/overview");
  assert.equal(guest.status, 401);

  const applicant = await makeAccount({ role: "applicant" });
  const employer = await makeAccount({ role: "employer" });
  const applicantOverview = await request(app).get("/api/admin/overview").set(auth(applicant.token));
  assert.equal(applicantOverview.status, 403);
  const employerOverview = await request(app).get("/api/admin/overview").set(auth(employer.token));
  assert.equal(employerOverview.status, 403);

  const admin = await makeAdmin();
  const job = await createJob(employer.token);
  await uploadResume(applicant.token);
  const applied = await request(app)
    .post(`/api/jobs/${job.id}/apply`)
    .set(auth(applicant.token))
    .send({});
  assert.equal(applied.status, 201);
  await request(app).post("/api/newsletter").send({ email: "admin-stats@example.com" });

  const overview = await request(app).get("/api/admin/overview").set(auth(admin.token));
  assert.equal(overview.status, 200);
  assert.equal(overview.body.stats.totalUsers, 3);
  assert.equal(overview.body.stats.applicants, 1);
  assert.equal(overview.body.stats.employers, 1);
  assert.equal(overview.body.stats.admins, 1);
  assert.equal(overview.body.stats.totalJobs, 1);
  assert.equal(overview.body.stats.openJobs, 1);
  assert.equal(overview.body.stats.totalApplications, 1);
  assert.equal(overview.body.stats.newsletterSubscribers, 1);
  assert.equal(overview.body.charts.signups.length, 7);
  assert.equal(overview.body.charts.applications.length, 7);
  assert.ok(Array.isArray(overview.body.charts.jobsByCategory));
  assert.equal(overview.body.recentActivity.users.length, 3);
  assert.equal(overview.body.recentActivity.applications.length, 1);
});

test("admin can manage users, block login, audit actions and delete accounts", async () => {
  const admin = await makeAdmin();
  const secondAdmin = await makeAdmin();
  const applicant = await makeAccount({ role: "applicant", name: "Blockable User" });
  const employer = await makeAccount({ role: "employer", name: "Deletable Co" });
  const job = await createJob(employer.token);
  await uploadResume(applicant.token);
  const applied = await request(app)
    .post(`/api/jobs/${job.id}/apply`)
    .set(auth(applicant.token))
    .send({});
  assert.equal(applied.status, 201);

  const users = await request(app).get("/api/admin/users?q=Blockable").set(auth(admin.token));
  assert.equal(users.status, 200);
  assert.equal(users.body.users.length, 1);
  assert.equal(users.body.users[0].applicationCount, 1);

  const selfBlock = await request(app)
    .patch(`/api/admin/users/${admin.user.id}/block`)
    .set(auth(admin.token))
    .send({ blocked: true });
  assert.equal(selfBlock.status, 400);

  const adminBlock = await request(app)
    .patch(`/api/admin/users/${secondAdmin.user.id}/block`)
    .set(auth(admin.token))
    .send({ blocked: true });
  assert.equal(adminBlock.status, 400);

  const blocked = await request(app)
    .patch(`/api/admin/users/${applicant.user.id}/block`)
    .set(auth(admin.token))
    .send({ blocked: true });
  assert.equal(blocked.status, 200);
  assert.equal(blocked.body.user.blocked, true);

  const loginBlocked = await request(app)
    .post("/api/auth/login")
    .send({ email: applicant.email, password: applicant.password });
  assert.equal(loginBlocked.status, 403);

  const tokenBlocked = await request(app).get("/api/auth/me").set(auth(applicant.token));
  assert.equal(tokenBlocked.status, 403);

  const unblocked = await request(app)
    .patch(`/api/admin/users/${applicant.user.id}/block`)
    .set(auth(admin.token))
    .send({ blocked: false });
  assert.equal(unblocked.status, 200);
  const loginAgain = await request(app)
    .post("/api/auth/login")
    .send({ email: applicant.email, password: applicant.password });
  assert.equal(loginAgain.status, 200);

  const selfDelete = await request(app)
    .delete(`/api/admin/users/${admin.user.id}`)
    .set(auth(admin.token));
  assert.equal(selfDelete.status, 400);

  const deletedEmployer = await request(app)
    .delete(`/api/admin/users/${employer.user.id}`)
    .set(auth(admin.token));
  assert.equal(deletedEmployer.status, 200);
  assert.equal(await Job.countDocuments({ employer: employer.user.id }), 0);
  assert.equal(await Application.countDocuments({ applicant: applicant.user.id }), 0);

  const notifications = await request(app)
    .get("/api/notifications")
    .set(auth(loginAgain.body.token));
  assert.equal(notifications.status, 200);
  assert.ok(notifications.body.notifications.some((item) => item.type === "job_removed"));

  const deletedApplicant = await request(app)
    .delete(`/api/admin/users/${applicant.user.id}`)
    .set(auth(admin.token));
  assert.equal(deletedApplicant.status, 200);
  const loginDeleted = await request(app)
    .post("/api/auth/login")
    .send({ email: applicant.email, password: applicant.password });
  assert.equal(loginDeleted.status, 401);

  const audit = await request(app).get("/api/admin/audit-logs").set(auth(admin.token));
  assert.equal(audit.status, 200);
  const actions = audit.body.logs.map((log) => log.action);
  assert.ok(actions.includes("user.blocked"));
  assert.ok(actions.includes("user.unblocked"));
  assert.ok(actions.includes("user.deleted"));
  assert.ok(audit.body.logs[0].actor.email);
});

test("seed script requires environment credentials and creates verified users", async () => {
  const keys = [
    "SEED_EMPLOYER_NAME",
    "SEED_EMPLOYER_EMAIL",
    "SEED_EMPLOYER_PASSWORD",
    "SEED_APPLICANT_NAME",
    "SEED_APPLICANT_EMAIL",
    "SEED_APPLICANT_PASSWORD",
    "SEED_ADMIN_NAME",
    "SEED_ADMIN_EMAIL",
    "SEED_ADMIN_PASSWORD"
  ];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

  try {
    keys.forEach((key) => delete process.env[key]);
    await assert.rejects(
      () => seedDemoData({ log: () => {} }),
      /Missing SEED_EMPLOYER_/
    );

    process.env.SEED_EMPLOYER_NAME = "Seed Recruiter";
    process.env.SEED_EMPLOYER_EMAIL = "seed-employer@test.com";
    process.env.SEED_EMPLOYER_PASSWORD = "dev-employer-pass";
    process.env.SEED_APPLICANT_NAME = "Seed Applicant";
    process.env.SEED_APPLICANT_EMAIL = "seed-applicant@test.com";
    process.env.SEED_APPLICANT_PASSWORD = "dev-applicant-pass";
    process.env.SEED_ADMIN_NAME = "Seed Admin";
    process.env.SEED_ADMIN_EMAIL = "seed-admin@test.com";
    process.env.SEED_ADMIN_PASSWORD = "dev-admin-pass";

    const result = await seedDemoData({ log: () => {} });
    assert.equal(result.insertedJobs, 3);
    assert.equal(await User.countDocuments(), 3);

    const storedEmployer = await User.findOne({ email: "seed-employer@test.com" }).select("+password");
    assert.equal(storedEmployer.emailVerified, true);
    assert.equal(storedEmployer.role, "employer");
    assert.equal(await bcrypt.compare("dev-employer-pass", storedEmployer.password), true);
    assert.equal(await User.countDocuments({ emailVerified: true }), 3);
    assert.equal(await User.findOne({ email: "applicant@jobhunt.com" }), null);
  } finally {
    keys.forEach((key) => {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    });
  }
});

test("seed script does not create admin accounts in production", async () => {
  const previousEnv = config.env;
  const keys = [
    "SEED_EMPLOYER_NAME",
    "SEED_EMPLOYER_EMAIL",
    "SEED_EMPLOYER_PASSWORD",
    "SEED_APPLICANT_NAME",
    "SEED_APPLICANT_EMAIL",
    "SEED_APPLICANT_PASSWORD",
    "SEED_ADMIN_NAME",
    "SEED_ADMIN_EMAIL",
    "SEED_ADMIN_PASSWORD"
  ];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

  try {
    config.env = "production";
    process.env.SEED_EMPLOYER_NAME = "Prod Seed Recruiter";
    process.env.SEED_EMPLOYER_EMAIL = "prod-seed-employer@test.com";
    process.env.SEED_EMPLOYER_PASSWORD = "long-production-password";
    process.env.SEED_APPLICANT_NAME = "Prod Seed Applicant";
    process.env.SEED_APPLICANT_EMAIL = "prod-seed-applicant@test.com";
    process.env.SEED_APPLICANT_PASSWORD = "long-production-password";
    process.env.SEED_ADMIN_NAME = "Prod Seed Admin";
    process.env.SEED_ADMIN_EMAIL = "prod-seed-admin@test.com";
    process.env.SEED_ADMIN_PASSWORD = "long-production-password";

    const result = await seedDemoData({ log: () => {} });
    assert.equal(result.admin, null);
    assert.equal(await User.countDocuments({ role: "admin" }), 0);
    assert.equal(await User.countDocuments({ email: "prod-seed-admin@test.com" }), 0);
    assert.equal(await User.countDocuments(), 2);
  } finally {
    config.env = previousEnv;
    keys.forEach((key) => {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    });
  }
});

test("admin can moderate jobs, resolve reports, and inspect applications and newsletter", async () => {
  const admin = await makeAdmin();
  const employer = await makeAccount({ role: "employer", name: "Reported Co" });
  const applicant = await createApplicantWithResume({ role: "applicant", name: "Reporter" });
  const job = await createJob(employer.token, { title: "Suspicious Role" });

  const applied = await request(app)
    .post(`/api/jobs/${job.id}/apply`)
    .set(auth(applicant.token))
    .send({});
  assert.equal(applied.status, 201);

  const reportRes = await request(app)
    .post(`/api/jobs/${job.id}/report`)
    .set(auth(applicant.token))
    .send({ reason: "This looks like a fake job posting." });
  assert.equal(reportRes.status, 201);
  const duplicateReport = await request(app)
    .post(`/api/jobs/${job.id}/report`)
    .set(auth(applicant.token))
    .send({ reason: "Reporting the same job again." });
  assert.equal(duplicateReport.status, 200);

  const invalidReport = await request(app)
    .post(`/api/jobs/${job.id}/report`)
    .set(auth(applicant.token))
    .send({ reason: "x" });
  assert.equal(invalidReport.status, 422);

  const reports = await request(app).get("/api/admin/reports?status=Open").set(auth(admin.token));
  assert.equal(reports.status, 200);
  assert.equal(reports.body.reports.length, 1);
  assert.equal(reports.body.reports[0].job.id, job.id);
  assert.equal(reports.body.reports[0].reporter.email, applicant.email);

  const resolved = await request(app)
    .patch(`/api/admin/reports/${reports.body.reports[0].id}`)
    .set(auth(admin.token))
    .send({ status: "Resolved", note: "Reviewed and hidden." });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.body.report.status, "Resolved");

  const nonAdminModerate = await request(app)
    .patch(`/api/admin/jobs/${job.id}`)
    .set(auth(employer.token))
    .send({ flagged: true });
  assert.equal(nonAdminModerate.status, 403);

  const emptyModerate = await request(app)
    .patch(`/api/admin/jobs/${job.id}`)
    .set(auth(admin.token))
    .send({});
  assert.equal(emptyModerate.status, 422);

  const flagged = await request(app)
    .patch(`/api/admin/jobs/${job.id}`)
    .set(auth(admin.token))
    .send({ flagged: true });
  assert.equal(flagged.status, 200);
  assert.equal(flagged.body.job.flagged, true);

  const publicList = await request(app).get("/api/jobs");
  assert.equal(publicList.status, 200);
  assert.ok(!publicList.body.jobs.some((item) => item.id === job.id));
  const publicJob = await request(app).get(`/api/jobs/${job.id}`);
  assert.equal(publicJob.status, 404);

  const listFlagged = await request(app).get("/api/admin/jobs?status=flagged").set(auth(admin.token));
  assert.equal(listFlagged.status, 200);
  assert.equal(listFlagged.body.jobs.length, 1);
  assert.equal(listFlagged.body.jobs[0].flaggedReason, "");
  assert.equal(listFlagged.body.jobs[0].employer.email, employer.email);

  const featured = await request(app)
    .patch(`/api/admin/jobs/${job.id}`)
    .set(auth(admin.token))
    .send({ flagged: false, featured: true });
  assert.equal(featured.status, 200);
  assert.equal(featured.body.job.featured, true);
  const publicAgain = await request(app).get("/api/jobs");
  const listed = publicAgain.body.jobs.find((item) => item.id === job.id);
  assert.ok(listed);
  assert.equal(listed.featured, true);

  const applications = await request(app)
    .get("/api/admin/applications?q=Reporter")
    .set(auth(admin.token));
  assert.equal(applications.status, 200);
  assert.equal(applications.body.applications.length, 1);
  assert.equal(applications.body.applications[0].job.id, job.id);

  await request(app).post("/api/newsletter").send({ email: "subscriber@example.com" });
  const newsletter = await request(app).get("/api/admin/newsletter").set(auth(admin.token));
  assert.equal(newsletter.status, 200);
  assert.equal(newsletter.body.subscribers.length, 1);
  assert.equal(newsletter.body.subscribers[0].email, "subscriber@example.com");

  const deleted = await request(app)
    .delete(`/api/admin/jobs/${job.id}`)
    .set(auth(admin.token));
  assert.equal(deleted.status, 200);
  const notifications = await request(app)
    .get("/api/notifications")
    .set(auth(applicant.token));
  assert.ok(notifications.body.notifications.some((item) => item.type === "job_removed"));

  const audit = await request(app).get("/api/admin/audit-logs?limit=50").set(auth(admin.token));
  assert.equal(audit.status, 200);
  const actions = audit.body.logs.map((log) => log.action);
  assert.ok(actions.includes("job.flagged"));
  assert.ok(actions.includes("job.featured"));
  assert.ok(actions.includes("job.deleted"));
  assert.ok(actions.includes("report.resolved"));
});
