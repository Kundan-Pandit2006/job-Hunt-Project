# JobHunt — Full-Stack Job Portal

JobHunt is a complete full-stack job portal built on **Node.js, Express, MongoDB (Mongoose)** and a vanilla **HTML/CSS/JavaScript** frontend. Job seekers can search and filter jobs, upload a resume, apply, save jobs, get skill-based recommendations, and track application statuses. Employers can post and manage jobs, review applicants, update hiring statuses, and receive notifications.

The original frontend design, layout, colors, typography and component structure are preserved. All data now lives in MongoDB and is accessed through a secured REST API instead of browser `localStorage`.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Local Setup](#local-setup)
  - [Docker Quick Start](#docker-quick-start)
  - [Environment Variables](#environment-variables)
  - [Seeding Demo Data](#seeding-demo-data)
  - [Running the App](#running-the-app)
  - [Available Scripts](#available-scripts)
- [How the App Works](#how-the-app-works)
  - [Roles & Permissions](#roles--permissions)
  - [Job Status Rules](#job-status-rules)
  - [Resume Handling](#resume-handling)
  - [Notifications](#notifications)
  - [Recommendations](#recommendations)
- [API Documentation](#api-documentation)
  - [Conventions](#conventions)
  - [Auth](#auth)
  - [Users & Resumes](#users--resumes)
  - [Jobs](#jobs)
  - [Applications](#applications)
  - [Saved Jobs](#saved-jobs)
  - [Notifications](#notifications)
  - [Dashboard](#dashboard)
  - [Newsletter](#newsletter)
  - [Admin](#admin)
  - [Health](#health)
- [Testing](#testing)
  - [API Integration Tests](#api-integration-tests)
  - [Browser E2E Tests (Playwright)](#browser-e2e-tests-playwright)
  - [Continuous Integration](#continuous-integration)
- [Deployment](#deployment)
  - [Single-Service Deployment (Recommended)](#single-service-deployment-recommended)
  - [Docker / Self-Hosted Deployment](#docker--self-hosted-deployment)
  - [Split Frontend / API Deployment](#split-frontend--api-deployment)
  - [Production Checklist](#production-checklist)
- [Security Notes](#security-notes)
- [Known Limitations & Next Steps](#known-limitations--next-steps)

---

## Features

### Public / Guest

- Original landing page with testimonial and category sliders, hero search, and category cards.
- Hero search and category cards link to the jobs page with filters pre-applied.
- Newsletter subscription form backed by the API (validated and de-duplicated).
- Public jobs page with search by title, company, location, type, category, minimum salary, sorting and pagination.
- Guests are redirected to `login.html?next=...` when they try to apply or save a job.

### Job Seeker (Applicant)

- Register/login/logout with JWT authentication and role-aware redirects.
- Dashboard overview with a welcome banner, profile completeness tracker, icon stat cards, clickable application pipeline, and recent-activity timeline.
- **Open Jobs** section with the full filter/sort/pagination bar, active filter chips, skeleton loading states, one-click apply, save/unsave, and report job.
- **Recommended** jobs ranked by how well the job matches the skills on the profile, with match meter and matched-skill chips.
- **Saved Jobs** section with remove and apply actions plus a browse-jobs empty state.
- **Application Status** table with status tabs, status filter, visual progress tracker, and pagination.
- **Notifications** grouped by date with type icons, unread badge, mark-one-read and mark-all-read.
- Editable profile (name, email, current role, location, phone, experience, skills, bio), profile checklist, and resume card.
- Resume management: upload (PDF/DOC/DOCX up to 5 MB), view/download, replace, delete.
- Applying requires an uploaded resume; duplicate applications are blocked.

### Recruiter (Employer)

- Register/login/logout with employer defaults (`Hiring Manager`, company name from registration).
- Dashboard overview: posted/open/closed/expired jobs, applications, under review, interviews, hired, and recent applicants.
- Post a job with title, company, location, type, category, salary, optional deadline, description, requirements and optional skills.
- View posted jobs with pagination, search, status filters (open/expired/closed) and sorting.
- Edit a job, close/reopen it (reopening an expired-deadline job requires setting a future deadline), and delete it.
- View applications with filters by job and status, pagination and inline status updates.
- View an applicant's full profile in a modal (contact info, skills, bio, cover letter, resume, status timeline) and open their resume.
- Notifications with unread badge, mark-one-read and mark-all-read.
- Edit company/contact profile (name, email, designation, company, location, phone, website, bio).

### Admin (Moderation & Operations)

- Separate `admin` role with a dedicated **Admin Dashboard** (`admin-dashboard.html`) and login redirect.
- Overview with KPIs (users, jobs, applications, reports, subscribers), 7-day signup/application charts, jobs-by-category and applications-by-status charts, and recent activity.
- **Users**: search/filter/sort, pagination, block/unblock accounts (blocked users are rejected at login and on existing tokens), and delete accounts with related data cleanup. Admin accounts and your own account are protected.
- **Jobs**: search/filter by status (open/closed/expired/flagged/featured), flag/unflag a job to hide it from public listings, feature/unfeature a job, and delete jobs with applicant notifications.
- **Applications**: read-only platform-wide application list with search and status filters.
- **Reports**: review job reports submitted by signed-in users, mark resolved/dismissed with an optional note, or flag the reported job directly.
- **Newsletter**: view and search subscribers.
- **Audit log**: every moderation/account action is recorded with actor, action, target, details and timestamp.

### Platform

- Notification created when an applicant applies, when an application status changes, and when a job with applications is deleted.
- Signed-in users can report suspicious job postings; reports feed the admin moderation queue.
- Resume files stored outside `public/` and streamed only through an authenticated endpoint.
- Server-side validation on every write endpoint, centralized error handling, consistent JSON error responses.
- Security middleware: Helmet with strict CSP, CORS allow-list, rate limiting, bcrypt password hashing, JWT expiry, logout token invalidation, and blocked-account enforcement.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js >= 18.18 (CommonJS) |
| Backend framework | Express 5 |
| Database | MongoDB with Mongoose 9 |
| Authentication | JSON Web Tokens (`jsonwebtoken`) + `bcryptjs` |
| Validation | `express-validator` |
| File uploads | `multer` (disk storage, type and size limits) |
| Security | `helmet`, `cors`, `express-rate-limit` |
| Config | `dotenv` |
| Frontend | Vanilla HTML5, CSS3, JavaScript (no build step) |
| Tests | Node.js test runner + `supertest` (API), Playwright (browser E2E), `mongodb-memory-server` |
| Containerization / CI | Docker + Docker Compose, GitHub Actions |

---

## Project Structure

```text
job-portal/
├── public/                          # Static frontend served by Express (URLs unchanged)
│   ├── index.html / script.js / style.css
│   ├── login.html / login.js / login.css
│   ├── register.html / register.js / register.css
│   ├── jobs.html / jobs.js
│   ├── Applicant-dashboard.html / Applicant-dashboard.js
│   ├── employer-dashboard.html / employer-dashboard.js
    admin-dashboard.html / admin-dashboard.js
│   ├── dashboard.css                # Original dashboard styles (preserved)
│   ├── ui.css                       # Styles for added components (dashboard polish, admin UI, toasts, filters, modals)
│   ├── app-data.js                  # API client (JobPortalAPI) + shared UI helpers (JobPortalUI)
│   ├── favicon.svg
│   ├── Images/ , logos/             # Original image assets
│   └── Applicant-dashboard.css , employer-dashboard.css  # Legacy unused styles kept from original
├── server/
│   ├── app.js                       # Express app: security, CORS, routes, static files, errors
│   ├── server.js                    # Startup + graceful shutdown
│   ├── seed.js                      # Demo account + sample job seed script
│   ├── constants.js                 # Roles, job categories, statuses, notification types
│   ├── config/
│   │   ├── env.js                   # Env loading and validation
│   │   └── db.js                    # MongoDB connection helper
│   ├── models/                      # User, Job, Application, SavedJob, Notification, NewsletterSubscriber, Report, AuditLog
│   ├── middleware/
│   │   ├── auth.js                  # protect, optionalAuth, authorize
│   │   ├── validate.js              # express-validator result handler
│   │   ├── upload.js                # Multer resume upload configuration
│   │   ├── rateLimit.js             # API and auth rate limiters
│   │   └── error.js                 # 404 + centralized error handler
│   ├── validators/                  # Request validation chains
│   ├── controllers/                 # Business logic for each resource
│   ├── routes/                      # /api/auth, /api/users, /api/jobs, ...
│   └── utils/                       # ApiError, serializers, salary parser, skills matcher, dates, pagination, token
├── tests/
│   ├── api.test.js                  # API integration test suite (node:test + supertest)
│   └── e2e/
│       ├── app.spec.js              # Playwright browser E2E tests
│       └── e2e-server.js            # Isolated E2E server (in-memory MongoDB + seeded data)
├── uploads/
│   └── resumes/.gitkeep             # Default resume upload directory (files are git-ignored)
├── .github/workflows/ci.yml         # GitHub Actions: API tests + Playwright E2E
├── Dockerfile                       # Production container image
├── docker-compose.yml               # App + MongoDB + persistent volumes (one command)
├── .dockerignore
├── playwright.config.js             # Playwright configuration (auto-starts E2E server)
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js 18.18 or newer** and npm
- **MongoDB** — either a local MongoDB server or a free [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) cluster

### Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file
#    Windows (PowerShell): Copy-Item .env.example .env
cp .env.example .env

# 3. Edit .env and set at least MONGODB_URI and JWT_SECRET
#    (for local MongoDB the example URI mongodb://127.0.0.1:27017/jobhunt works)

# 4. Optional: seed demo accounts and sample jobs
npm run seed

# 5. Start the server
npm run dev      # auto-restarts on server file changes
# or
npm start
```

Open <http://localhost:5000>. The Express server serves both the API under `/api` and the frontend from `public/`.

> There is no build step for the frontend. Editing files in `public/` and refreshing the browser is enough.

### Docker Quick Start

If you have Docker Desktop (or Docker Engine with Compose v2) installed, you can run the app and MongoDB together without installing Node.js or MongoDB locally:

```bash
# 1. Build and start the app + database in the background
docker compose up --build -d

# 2. Optional: seed demo accounts and sample jobs
#    (the container runs in production mode, so --force is required)
docker compose exec app node server/seed.js --force
```

Open <http://localhost:5000>.

- Logs: `docker compose logs -f app`
- Stop: `docker compose down`
- Stop and delete all data (MongoDB + resumes): `docker compose down -v`
- Data is stored in named Docker volumes (`mongo-data` and `resume-uploads`), so it survives restarts.

> Compose uses the `JWT_SECRET` from your shell or local `.env` when set, otherwise it falls back to a development secret. Set a strong secret before deploying: PowerShell `$env:JWT_SECRET = "<random 48+ char string>"` (or add it to your shell profile / `.env`), then `docker compose up -d --build`.

### Environment Variables

Copy `.env.example` to `.env` and adjust the values:

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production`. In production, `JWT_SECRET` must be at least 32 characters and HTTPS is expected behind a proxy. |
| `PORT` | No | `5000` | HTTP port the Express server listens on. |
| `MONGODB_URI` | **Yes** | — | MongoDB connection string. Local example: `mongodb://127.0.0.1:27017/jobhunt`. Atlas example is in `.env.example`. |
| `JWT_SECRET` | **Yes** | — | Secret used to sign JWTs. Use a long random string (32+ chars in production). Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `JWT_EXPIRES_IN` | No | `7d` | JWT lifetime (any `jsonwebtoken` `expiresIn` value). |
| `CLIENT_ORIGINS` | No | empty | Comma-separated browser origins allowed to call the API cross-origin. Leave empty when frontend and API share the same Express server. |
| `MAX_RESUME_SIZE_MB` | No | `5` | Maximum resume upload size in MB. Displayed hint in the applicant UI matches the default of 5 MB. |
| `UPLOAD_DIR` | No | `./uploads/resumes` | Directory where resumes are stored. Use an absolute persistent-disk path in production. |
| `BCRYPT_ROUNDS` | No | `10` | Password hashing cost. Tests use a lower value for speed. |

### Seeding Demo Data

```bash
npm run seed
```

The seed script is idempotent: it creates demo users if they do not exist and inserts three sample jobs only when the demo employer has no jobs yet. It refuses to run when `NODE_ENV=production` unless you pass `-- --force`:

```bash
npm run seed -- --force
```

After seeding, you can log in with:

| Role | Email | Password |
| --- | --- | --- |
| Job seeker | `applicant@jobhunt.com` | `123456` |
| Employer | `employer@jobhunt.com` | `123456` |
| Admin | `admin@jobhunt.com` | `123456` |

**Change these passwords (or remove the demo accounts) before exposing the app publicly.**

The seeded applicant does not have a resume yet. Upload one from **Applicant Dashboard → Profile** before applying.

### Running the App

```bash
npm start          # production-style start (node server/server.js)
npm run dev        # start with Node's built-in watch mode
npm test           # run the API integration test suite
npm run test:e2e   # run the Playwright browser E2E suite
npm run test:all   # run both suites
```

### Available Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `npm start` | `node server/server.js` | Start the server. |
| `npm run dev` | `node --watch server/server.js` | Start and restart on file changes. |
| `npm run seed` | `node server/seed.js` | Insert demo accounts and sample jobs. |
| `npm test` | `node --test tests/api.test.js` | Run API integration tests against an in-memory MongoDB. |
| `npm run test:e2e` | `playwright test` | Run browser E2E tests against an isolated seeded server. |
| `npm run test:all` | `npm test && npm run test:e2e` | Run both test suites sequentially. |

---

## How the App Works

### Roles & Permissions

Three roles exist: `applicant`, `employer`, and `admin`. `applicant` (default) or `employer` is chosen at registration; `admin` accounts are created by seeding or directly in the database (public registration cannot create admins).

- **Public**: job listing, single job details, newsletter, auth endpoints, static pages, health check.
- **Applicant only**: apply to jobs, saved jobs, recommendations, applicant dashboard, resume upload/delete.
- **Employer only**: create/update/delete jobs, own job listings, employer applications, update application status, employer dashboard.
- **Applicant or employer**: report a suspicious job posting (`POST /api/jobs/:id/report`).
- **Admin only**: `/api/admin/*` overview, user management/blocking/deletion, job moderation/deletion, platform applications, reports queue, newsletter list, audit log, admin dashboard. Admin accounts cannot be blocked or deleted through the API.
- **Any authenticated user**: `/api/auth/me`, logout, own profile update, notifications.
- Blocked users receive `403` on login and on any authenticated request using an existing token.
- Protected pages guard on the client (all dashboards redirect guests to login and wrong roles to their own dashboard), while the API enforces the same rules server-side.

Logout increments the user's `tokenVersion`, so all previously issued JWTs are rejected immediately even if they have not expired.

### Job Status Rules

Jobs store a base status (`Open` or `Closed`) plus a `deadline`. The effective status returned by the API is computed:

- `Closed` — employer closed the job.
- `Expired` — status is `Open` but the deadline is in the past.
- `Open` — status is `Open` and the deadline is in the future.

New jobs default to a deadline **30 days** from creation. Deadlines can be a date (`YYYY-MM-DD`, treated as end of that day UTC) or a full ISO timestamp. Reopening a closed job whose deadline has passed is rejected with a message asking for a future deadline; editing the job to set a future deadline and saving reopens it.

Salary strings such as `8-12 LPA`, `10 LPA`, `30000/month`, or `6,00,000 per annum` are parsed into a numeric LPA range (`salaryMin`/`salaryMax`) used by the minimum-salary filter and salary sorting. Job skills are taken from the optional `skills` field, or derived from the `requirements` text if omitted.

### Resume Handling

- Applicants upload one resume from their profile. Maximum size is `MAX_RESUME_SIZE_MB` (default 5 MB); allowed extensions are `.pdf`, `.doc`, `.docx`.
- Files are stored with random names in `UPLOAD_DIR` (default `uploads/resumes`, outside `public/`). Original filenames are stored in MongoDB for display only.
- Uploading a new resume replaces and deletes the previous file. Deleting a resume removes the file and clears the reference.
- Resumes are served only via `GET /api/users/:id/resume`:
  - the applicant can access their own resume;
  - an employer can access the resume of an applicant who has applied to one of their jobs;
  - everyone else receives `403`/`404`.
- Applying requires an uploaded resume; otherwise the API returns `400` with `"Please upload a resume in your profile before applying."`

### Notifications

Notifications are stored in MongoDB and are scoped to the recipient:

- **New application** → notification to the job's employer.
- **Application status change** → notification to the applicant.
- **Job deleted** → notification to every applicant who had applied to that job (`type: "job_removed"`).

The UI shows unread counts in the sidebar badge, supports marking a single notification as read, and marking all as read. Pagination is supported on the notifications list (10 per page).

### Recommendations

`GET /api/jobs/recommended` matches the applicant's profile `skills` against open jobs:

- Matches in the job title or category score `2`, matches in requirements/skills/description score `1`.
- Normalization ignores casing, punctuation and `.js` suffixes (e.g. `Node.js` matches `Node`), with light plural stemming.
- Jobs with score `0` are excluded. Results are ordered by score, then newest first.
- If the applicant has no skills, the response includes `basedOnSkills: false` and a message prompting them to add skills; the UI links to the Profile section.

---

## API Documentation

Base URL (same host): `/api`

### Conventions

- All request and response bodies are JSON, except the resume upload (`multipart/form-data`) and resume download (file stream).
- Authenticated endpoints expect the header: `Authorization: Bearer <token>`.
- Success responses include `"success": true` plus resource fields.
- Error responses use an appropriate HTTP status and body:
  ```json
  {
    "success": false,
    "message": "Human readable error message.",
    "errors": [{ "field": "email", "message": "Please provide a valid email address." }]
  }
  ```
  `errors` is included for validation failures.
- Pagination responses include:
  ```json
  {
    "pagination": {
      "page": 1,
      "limit": 6,
      "total": 12,
      "totalPages": 2,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  }
  ```
- `page` defaults to `1`; `limit` defaults to `6` for jobs/saved jobs and `10` for applications/notifications; maximum `limit` is `50`.
- Invalid MongoDB IDs return `400`. Rate limits: 600 requests / 15 min per IP for `/api`, 50 requests / 15 min per IP for `/api/auth/login` and `/api/auth/register`.

### Auth

| Method | Endpoint | Auth | Body | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `{ name, email, password, role? }` | Create an account. `name` 2–80 chars, valid email, `password` 6–72 chars, `role` is `applicant` (default) or `employer`. Returns `201` with `{ token, user }`. |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | Returns `{ token, user }`. Invalid credentials return `401`. |
| `GET` | `/api/auth/me` | Any user | — | Returns `{ user }` for the current token. |
| `POST` | `/api/auth/logout` | Any user | — | Increments `tokenVersion`, invalidating all existing tokens for the user. Returns `{ message }`. |

User object shape (passwords and internal file paths are never returned):

```json
{
  "id": "...",
  "name": "Rohit Kumar",
  "email": "applicant@jobhunt.com",
  "role": "applicant",
  "title": "Frontend Developer",
  "location": "Pune",
  "phone": "+91 91234 56789",
  "website": "",
  "bio": "...",
  "companyName": "",
  "experience": "2 years",
  "skills": ["HTML", "CSS", "JavaScript", "React"],
  "resume": {
    "originalName": "resume.pdf",
    "mimeType": "application/pdf",
    "size": 12345,
    "uploadedAt": "2026-01-01T00:00:00.000Z"
  },
  "createdAt": "...",
  "updatedAt": "..."
}
```

`resume` is `null` when no resume is uploaded.

### Users & Resumes

| Method | Endpoint | Auth | Body | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/users/me` | Any user | — | Returns the current user. |
| `PUT` / `PATCH` | `/api/users/me` | Any user | Profile fields | Update own profile. All fields optional: `name`, `email`, `title`, `location`, `phone`, `website`, `bio`, plus `experience` and `skills` for applicants, `companyName` for employers. `skills` accepts a comma/newline/semicolon separated string or an array. `website` must be empty or start with `http://`/`https://`. Returns `{ message, user }`. |
| `POST` | `/api/users/me/resume` | Applicant | `multipart/form-data` with field `resume` | Upload or replace resume. Returns `201` with `{ message, user }`. |
| `DELETE` | `/api/users/me/resume` | Applicant | — | Remove the current resume. Returns `{ message, user }`. |
| `GET` | `/api/users/:id` | Any user (restricted) | — | View a profile. Users can view themselves; employers can only view applicants who applied to their jobs. Returns `{ user }`. |
| `GET` | `/api/users/:id/resume` | Any user (restricted) | — | Stream the resume inline. Same access rules as above. |

### Jobs

Job object shape:

```json
{
  "id": "...",
  "employerId": "...",
  "title": "Frontend Developer",
  "companyName": "NextGen Labs",
  "location": "Bangalore",
  "type": "Full Time",
  "category": "Frontend Development",
  "salary": "8-12 LPA",
  "salaryMin": 8,
  "salaryMax": 12,
  "description": "...",
  "requirements": "React, JavaScript, CSS, API integration, Git",
  "skills": ["React", "JavaScript", "CSS", "API integration", "Git"],
  "status": "Open",
  "deadline": "2026-02-01T00:00:00.000Z",
  "createdAt": "...",
  "updatedAt": "..."
}
```

List endpoints may add `isSaved`, `hasApplied`, `applicantsCount`, `matchScore`, and `matchedSkills` depending on context.

Job categories (must match between API validation and the frontend):

`Software Development`, `Frontend Development`, `Backend Development`, `Data Science`, `Cloud & DevOps`, `UI/UX Design`, `Mobile Development`, `QA & Testing`, `Digital Marketing`, `Sales & Business`, `Other`.

| Method | Endpoint | Auth | Query / Body | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/jobs` | Public (optional auth) | `title`, `company`, `location`, `type`, `category`, `minSalary`, `q`, `sort`, `page`, `limit` | List open, non-expired, non-flagged jobs. Text filters are case-insensitive partial matches; `minSalary` keeps jobs whose `salaryMax >= minSalary` (LPA); `q` searches across title, company, location, category, description, requirements and skills. `sort` is one of `newest` (default), `oldest`, `salary-high`, `salary-low`, `title-asc`. When an applicant token is sent, each job includes `isSaved` and `hasApplied`. Jobs include `featured` and `flagged` flags. Returns `{ jobs, pagination }`. |
| `GET` | `/api/jobs/recommended` | Applicant | `page`, `limit` | Skill-based recommendations. Returns `{ jobs, pagination, basedOnSkills, message }`. |
| `GET` | `/api/jobs/employer/me` | Employer | `status`, `q`, `sort`, `page`, `limit` | Employer's own jobs. `status` is `all` (default), `open`, `expired`, or `closed`. `q` searches title/company/location/category/type. `sort` is `newest` (default) or `oldest`. Each job includes `applicantsCount`. Returns `{ jobs, pagination }`. |
| `GET` | `/api/jobs/:id` | Public (optional auth) | — | Single job. Applicants receive `isSaved`/`hasApplied`. Returns `{ job }`. |
| `POST` | `/api/jobs` | Employer | Job fields | Required: `title` (2–120), `location` (2–120), `type` (2–40), `category` (from list), `description` (20–5000), `requirements` (2–3000). Optional: `companyName` (defaults to profile company/name), `salary` (max 60 chars), `deadline` (future date/ISO; defaults to +30 days), `skills` (string/array; defaults to parsed requirements). Status is set to `Open`. Returns `201` with `{ message, job }`. |
| `PUT` / `PATCH` | `/api/jobs/:id` | Employer (owner) | Any job fields | Update a job. `status` may be `Open` or `Closed`. Reopening requires a future deadline. Changing `salary` recalculates the numeric range; changing `requirements`/`skills` recalculates skills. Returns `{ message, job }`. |
| `DELETE` | `/api/jobs/:id` | Employer (owner) | — | Delete the job and its applications/saved entries; notifies affected applicants with `job_removed`. Returns `{ message }`. |
| `POST` | `/api/jobs/:id/apply` | Applicant | `{ coverLetter? }` | Apply to an open, non-flagged job. Requires an uploaded resume; one application per applicant per job (`409` on duplicate; `400` if job is closed/expired or flagged). `coverLetter` max 2000 characters. Notifies the employer. Returns `201` with `{ message, application }`. |
| `POST` | `/api/jobs/:id/report` | Applicant or Employer | `{ reason }` | Report a suspicious job posting. `reason` is 5-500 characters. Duplicate open reports by the same user for the same job return `200` with an informational message; a new report returns `201`. |

### Applications

Application object shape:

```json
{
  "id": "...",
  "jobId": "...",
  "applicantId": "...",
  "employerId": "...",
  "status": "Applied",
  "coverLetter": "",
  "appliedAt": "...",
  "updatedAt": "...",
  "timeline": [
    { "status": "Applied", "changedAt": "...", "note": "Application submitted." }
  ],
  "job": { "...serialized job..." },
  "applicant": { "...serialized user..." }
}
```

`job` is included on both applicant and employer list/detail responses; `applicant` is included for employer responses.

Allowed statuses: `Applied`, `Under Review`, `Interview Scheduled`, `Rejected`, `Hired`.

| Method | Endpoint | Auth | Query / Body | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/applications/me` | Applicant | `status`, `page`, `limit` | List own applications, newest first, with populated `job`. Returns `{ applications, pagination }`. |
| `GET` | `/api/applications/employer` | Employer | `job`, `status`, `page`, `limit` | List applications for the employer's jobs, newest first, with populated `job` and `applicant`. `job` must be a valid job ID. Returns `{ applications, pagination }`. |
| `PATCH` | `/api/applications/:id/status` | Employer (owner) | `{ status, note? }` | Update status. `note` max 500 characters and is appended to `timeline`. Changing status notifies the applicant. Returns `{ message, application }`. |

### Saved Jobs

All saved-jobs endpoints require an applicant token.

| Method | Endpoint | Query / Body | Description |
| --- | --- | --- | --- |
| `GET` | `/api/saved-jobs` | `page`, `limit` | List saved jobs, newest saved first, with populated job, `isSaved: true`, and `hasApplied`. Returns `{ jobs, pagination }`. |
| `POST` | `/api/saved-jobs/:jobId` | — | Save a job (idempotent; returns `201` when newly saved or `200` when already saved). Returns `{ message, saved: true, jobId }`. |
| `DELETE` | `/api/saved-jobs/:jobId` | — | Remove a saved job (idempotent). Returns `{ message, saved: false, jobId }`. |

### Notifications

All notification endpoints require any authenticated user and only operate on the caller's own notifications.

| Method | Endpoint | Query / Body | Description |
| --- | --- | --- | --- |
| `GET` | `/api/notifications` | `page`, `limit` | List notifications newest first plus unread count. Returns `{ notifications, unreadCount, pagination }`. |
| `PATCH` | `/api/notifications/:id/read` | — | Mark one notification read. Returns `{ message, notification, unreadCount }`. |
| `PATCH` | `/api/notifications/read-all` | — | Mark all caller's notifications read. Returns `{ message, modifiedCount, unreadCount: 0 }`. |

Notification shape:

```json
{
  "id": "...",
  "type": "application_submitted | application_status | job_removed",
  "title": "New application received",
  "message": "Rohit Kumar applied for Frontend Developer.",
  "read": false,
  "jobId": "...",
  "applicationId": "...",
  "createdAt": "..."
}
```

### Dashboard

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/applicant` | Applicant | Returns `{ stats, recentApplications }`. `stats`: `totalApplications`, `byStatus`, `underReview`, `interviews`, `hired`, `rejected`, `savedJobs`, `openJobs`. `recentApplications` contains the 3 most recent applications with `job`. |
| `GET` | `/api/dashboard/employer` | Employer | Returns `{ stats, recentApplications }`. `stats`: `totalJobs`, `openJobs`, `closedJobs`, `expiredJobs`, `totalApplications`, `interviews`, `hired`, `underReview`, `rejected`, `byStatus`. `recentApplications` contains the 4 most recent applications with `job` and `applicant`. |

### Newsletter

| Method | Endpoint | Auth | Body | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/api/newsletter` | Public | `{ email }` | Subscribe an email to job updates. De-duplicated: returns `201` for a new subscriber or `200` with an "already subscribed" message. |

### Admin

Every `/api/admin/*` endpoint requires a valid admin token; guests receive `401` and non-admin roles receive `403`.

| Method | Endpoint | Auth | Body / Query | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/admin/overview` | Admin | - | Platform KPIs (`totalUsers`, `applicants`, `employers`, `admins`, `blockedUsers`, `totalJobs`, `openJobs`, `flaggedJobs`, `featuredJobs`, `totalApplications`, `openReports`, `newsletterSubscribers`, ...), 7-day signup/application charts, jobs-by-category, applications-by-status, and recent users/jobs/applications. |
| `GET` | `/api/admin/users` | Admin | `role`, `status` (`active`/`blocked`), `q`, `sort` (`newest`/`oldest`/`name`), `page`, `limit` | Paginated users with `blocked`, `applicationCount`, `jobCount`. |
| `PATCH` | `/api/admin/users/:id/block` | Admin | `{ blocked: boolean }` | Block or unblock a user. Self and admin accounts cannot be blocked. Blocked users fail login and existing tokens are rejected. |
| `DELETE` | `/api/admin/users/:id` | Admin | - | Delete a user and related jobs, applications, saved jobs, notifications, reports and resume file. Notifies applicants affected by removed jobs. Self and admin accounts cannot be deleted. |
| `GET` | `/api/admin/jobs` | Admin | `status` (`all`/`open`/`closed`/`expired`/`flagged`/`featured`), `q`, `category`, `employer`, `sort`, `page`, `limit` | Paginated jobs with employer info, `applicantsCount`, `flaggedReason`, `flagged`, `featured`. |
| `PATCH` | `/api/admin/jobs/:id` | Admin | `{ flagged?: boolean, featured?: boolean }` | Flag/unflag (flagged jobs are hidden from public listings, detail, apply and recommendations) or feature/unfeature a job. Records audit log entries. |
| `DELETE` | `/api/admin/jobs/:id` | Admin | - | Delete a job with its applications/saved entries/reports and notify affected applicants. |
| `GET` | `/api/admin/applications` | Admin | `status`, `q`, `job`, `page`, `limit` | Platform-wide applications with populated applicant and job. |
| `GET` | `/api/admin/reports` | Admin | `status` (`Open`/`Resolved`/`Dismissed`), `page`, `limit` | Paginated job reports with reporter, job and resolver details. |
| `PATCH` | `/api/admin/reports/:id` | Admin | `{ status: "Resolved" | "Dismissed", note? }` | Resolve or dismiss a report. `note` max 500 characters. Records an audit log entry. |
| `GET` | `/api/admin/newsletter` | Admin | `q`, `page`, `limit` | Paginated newsletter subscribers. |
| `GET` | `/api/admin/audit-logs` | Admin | `action`, `q`, `page`, `limit` | Paginated admin audit trail (`user.blocked`, `user.unblocked`, `user.deleted`, `job.flagged`, `job.featured`, `job.deleted`, `report.resolved`, `report.dismissed`, ...). |

### Health

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ success, status: "ok"|"degraded", database, timestamp }`. Useful for load balancer / platform health checks. |

---

## Testing

Two test suites are included, and neither needs a running MongoDB server or a pre-seeded local database.

```bash
npm test           # API integration tests (fast, ~10-15s)
npm run test:e2e   # Playwright browser tests (fresh in-memory DB, ~1 min)
npm run test:all   # Both
```

### API Integration Tests

`tests/api.test.js` uses Node's built-in test runner with `supertest` and `mongodb-memory-server`.

It covers:

- Health check and database connectivity.
- Static frontend serving and that server files/env are not exposed.
- JSON 404 responses for unknown API routes.
- Registration validation, password hashing, login, session fetching, role authorization, and logout invalidation.
- Profile update validation and skills normalization.
- Resume upload, replacement, download authorization, and deletion.
- Employer job creation/validation, editing, closing, expiry, ownership enforcement, and deletion.
- Public job listing search, filters, sorting, and pagination.
- Employer job list filters and search.
- Application lifecycle: apply, duplicate rules, resume requirement, pipeline views, status updates, notifications, and access control.
- Saved jobs: bookmark, annotation in listings, duplicate handling, and removal.
- Skill-based recommendations.
- Dashboard statistics and role restrictions.
- Newsletter validation and de-duplication.
- Admin routes access control, platform overview stats, user blocking/unblocking/deletion, audit logging, job moderation (flagging hides jobs publicly), reports queue/resolution, applications and newsletter inspection.

`mongodb-memory-server` downloads a MongoDB binary on first run unless a cached binary is found. The tests automatically use a cached `mongod-x64-*-7.0.14` binary when present in `~/.cache/mongodb-binaries`. The dev dependencies (`mongodb-memory-server`, `supertest`) are only needed for tests.

### Browser E2E Tests (Playwright)

`tests/e2e/app.spec.js` drives the real UI in a headless browser. `playwright.config.js` starts `tests/e2e/e2e-server.js`, which runs an **in-memory MongoDB**, seeds the demo data, uses a temporary upload directory, and listens on `http://127.0.0.1:5077` (set `E2E_PORT` to change it). Your local database and uploads are untouched.

Browser setup:

- **Windows with Google Chrome installed:** works out of the box (Chrome is used via Playwright's `channel: "chrome"`).
- **Other platforms / CI:** install Playwright's bundled Chromium once:
  ```bash
  npx playwright install chromium
  ```
- Force a browser channel explicitly with `PLAYWRIGHT_CHANNEL=chrome` (or edit `playwright.config.js`).

The suite covers:

- Guest landing page, newsletter subscription, hero search into `jobs.html`, job filters/reset, and login redirect when a guest tries to apply.
- Guest and wrong-role redirects for protected dashboards, plus logout invalidation in the UI.
- Applicant registration, resume upload, saving a job, applying from saved jobs, and the application status table.
- Employer registration, posting a job, closing/reopening it, editing it, viewing an applicant profile modal with resume, updating application status, and clearing notifications.
- Applicant notification badge, notification read state, status sync, and status filter.
- Admin login, role redirect, overview charts, user search, job flagging (verifying it disappears publicly), report resolution with note, and audit log entries.

On failure, Playwright saves screenshots/traces under `test-results/` and an HTML report under `playwright-report/` (both git-ignored). Run `npx playwright show-report` to inspect a report.

### Continuous Integration

`.github/workflows/ci.yml` runs on every push to `main`/`master` and on pull requests:

1. `npm ci`
2. `npm test` (API integration tests)
3. `npx playwright install --with-deps chromium`
4. `npm run test:e2e`
5. Uploads `playwright-report/` and `test-results/` as an artifact if a run fails.

---

## Deployment

### Single-Service Deployment (Recommended)

Deploy the whole app (API + static frontend) as one Node service on a platform such as Render, Railway, Fly.io, or a VPS. This avoids CORS entirely.

**Steps (generic):**

1. **Create a MongoDB Atlas cluster** (or use a managed MongoDB provider).
   - Create a database user with read/write access to the `jobhunt` database.
   - Allow connections from your hosting provider (network access / IP allow-list).
   - Copy the connection string and append the database name, e.g. `.../jobhunt?retryWrites=true&w=majority`.
2. **Generate a JWT secret:**
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
3. **Create the service** from the repository:
   - Build command: `npm install` (or `npm ci`)
   - Start command: `npm start`
   - Health check path: `/api/health`
   - Runtime: Node.js 18.18+ (Node 20/22 LTS recommended)
4. **Set environment variables** on the host:

   ```text
   NODE_ENV=production
   PORT=<provided by platform, or 5000>
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/jobhunt?retryWrites=true&w=majority
   JWT_SECRET=<long random secret, 32+ characters>
   JWT_EXPIRES_IN=7d
   MAX_RESUME_SIZE_MB=5
   UPLOAD_DIR=/var/data/jobhunt-resumes
   CLIENT_ORIGINS=
   ```

5. **Persistent storage for resumes.** Serverless/container filesystems are often ephemeral:
   - Attach a persistent disk/volume to the service (Render Disk, Railway Volume, Fly Volume, etc.) and point `UPLOAD_DIR` to a path on it.
   - Make sure the process user can write to that directory.
   - If your platform does not offer persistent disks, replace the local disk storage in `server/middleware/upload.js` with object storage (S3, Cloudinary, GridFS, etc.) before relying on resumes in production.
6. **Optional seeding** on a fresh database:
   ```bash
   # Only if you want demo data; set NODE_ENV to something other than production
   # or explicitly confirm with --force:
   npm run seed -- --force
   ```
   Delete or change the demo credentials before going live.
7. **HTTPS**: Use the platform's TLS or a reverse proxy (Nginx/Caddy). The app enables `trust proxy` in production so rate limiting and protocol detection work behind a proxy.

### Docker / Self-Hosted Deployment

The included `Dockerfile` builds a small production image (Node 20 Alpine, non-root `node` user, dev dependencies excluded, built-in `HEALTHCHECK` on `/api/health`). `docker-compose.yml` runs it alongside MongoDB 7 with persistent volumes.

```bash
JWT_SECRET="<long random secret>" docker compose up -d --build
docker compose exec app node server/seed.js --force   # optional demo data
```

- App: <http://localhost:5000>
- Resume uploads are stored in the `resume-uploads` volume at `/app/uploads/resumes`.
- MongoDB data is stored in the `mongo-data` volume.
- Put a TLS-terminating reverse proxy (Nginx, Caddy, Traefik) in front of port 5000 for public deployments, and set `NODE_ENV=production` (already set in Compose) plus a strong `JWT_SECRET`.
- To use an external MongoDB Atlas cluster instead of the bundled container, remove the `mongo` service and point `MONGODB_URI` at Atlas.

### Split Frontend / API Deployment

You can host the static files from `public/` on a static host (Netlify, Vercel, S3+CloudFront, GitHub Pages) and the API elsewhere. To do this:

1. Deploy the backend with `CLIENT_ORIGINS=https://your-frontend.example` (comma-separate multiple origins).
2. In every HTML file that loads `app-data.js` (`index.html`, `login.html`, `register.html`, `jobs.html`, `Applicant-dashboard.html`, `employer-dashboard.html`), set the API base URL **before** `<script src="app-data.js"></script>`:
   ```html
   <script>
     window.JOBHUNT_API_BASE = "https://api.your-domain.com";
   </script>
   ```
   > The current strict CSP (`script-src 'self'`) blocks inline scripts. For a split deployment, either move this setting into a tiny external `config.js` file loaded before `app-data.js`, or relax the CSP in `server/app.js`. Serving the frontend from the same Express server is simpler and keeps the strict CSP intact.
3. The API's CSP `connect-src` already allows `https:` origins, and CORS will allow the origins listed in `CLIENT_ORIGINS`.
4. Make sure links between HTML files remain valid on the static host (all pages use relative filenames).

> Note: Resume views/downloads use `fetch` with the `Authorization` header and blob URLs, so they work cross-origin as long as CORS allows the frontend origin (the default CORS middleware allows the configured origins for all routes).

### Production Checklist

- [ ] Strong `JWT_SECRET` (32+ random characters), never committed to git.
- [ ] `MONGODB_URI` points to a production database with authentication enabled and backups configured.
- [ ] `NODE_ENV=production` and HTTPS enabled.
- [ ] `UPLOAD_DIR` points to persistent storage (or storage layer replaced with object storage).
- [ ] Demo accounts removed or their passwords changed.
- [ ] `CLIENT_ORIGINS` set correctly if the frontend is hosted on a different origin.
- [ ] `npm run test:all` (API + Playwright E2E) passes locally or in CI.
- [ ] Platform health check configured to `/api/health`.
- [ ] Review rate limits (`server/middleware/rateLimit.js`) for your traffic needs.
- [ ] Backups / log monitoring / uptime alerts in place.

---

## Security Notes

- **Passwords** are hashed with bcrypt (`bcryptjs`) using `BCRYPT_ROUNDS` (default 10) and never returned by the API. Password length is capped at 72 characters.
- **JWT auth** uses a signed token with expiry (`JWT_EXPIRES_IN`) containing the user id, role and token version. `protect` reloads the user from the database on every request, so deleted users or changed roles are handled immediately.
- **Logout invalidation** increments `tokenVersion`; existing tokens become invalid immediately.
- **Role authorization** is enforced on every protected route (`authorize(ROLES.*)`), and ownership checks prevent employers from editing/deleting other employers' jobs or updating unrelated applications.
- **Validation** runs through `express-validator` on auth, profile, job, application, newsletter and resume endpoints. Mongoose schemas add constraints and unique indexes (e.g. one application per job/applicant, one saved job per user/job, unique emails).
- **CSP & headers**: Helmet is enabled with `script-src 'self'`, `style-src 'self'`, no inline event handlers or inline styles in the HTML, `frame-ancestors 'none'`, and `object-src 'none'`. This is why all new frontend interactions use external JS files and `addEventListener`. If you add new HTML, avoid inline scripts/styles/handlers.
- **CORS**: Only same-origin and origins listed in `CLIENT_ORIGINS` are allowed (plus localhost origins in non-production when `CLIENT_ORIGINS` is empty).
- **File uploads**: Resume type is allow-listed by extension and MIME, size is limited, filenames are randomized, and files are never publicly served. Resume responses set `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, and `Content-Disposition: inline`.
- **Rate limiting**: API requests and authentication attempts are limited per IP.
- **Input escaping**: Frontend rendering uses `escapeHtml` for all user-supplied content inserted into HTML templates to prevent stored XSS.
- **Static file exposure**: Only `public/` is served statically; server source, `.env`, uploads and tests are not reachable.
- **Token storage trade-off**: The frontend stores the JWT in `localStorage` to keep the existing vanilla JS architecture simple. This means a successful XSS could read the token. The strict CSP and output escaping reduce that risk; for higher-assurance applications consider moving tokens to `httpOnly`, `Secure`, `SameSite` cookies with CSRF protection and adding refresh-token rotation.

---

## Known Limitations & Next Steps

- No email verification, password reset, or change-password flow yet.
- No cover-letter input in the UI (the API accepts an optional `coverLetter`, and the employer profile modal displays it when present).
- The employer applications job filter loads up to the 50 most recent jobs (`limit=50` API cap); employers with more than 50 jobs would need a searchable job filter or a dedicated lightweight endpoint.
- File storage is local disk by default; production on ephemeral filesystems requires a persistent volume or object-storage adapter.
- Recommendation matching is skill-keyword based (lightweight normalization and score), not semantic/ML-based.
- Notifications are in-app only; email/push delivery is not implemented.
- Seed demo credentials are intentionally simple and must be changed/removed before public deployment.
- Legacy files `public/Applicant-dashboard.css` and `public/employer-dashboard.css` remain in the repository for reference but are not linked by the current pages.
