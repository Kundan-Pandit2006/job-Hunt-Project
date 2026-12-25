# JobHunt — Full-Stack Job Portal

JobHunt is a full-stack job portal that connects job seekers, employers, and platform administrators in one application. It combines a Node.js/Express REST API and MongoDB database with a lightweight vanilla HTML/CSS/JavaScript frontend — no frontend build step required.

Applicants can search and filter jobs, manage a resume, apply, save jobs, track application status, and receive skill-based recommendations. Employers can publish and manage job postings, review applicants, update hiring pipelines, and receive notifications. Administrators get a dedicated moderation dashboard for users, jobs, reports, newsletter subscribers, and audit logs.

**Live Demo:** [https://job-hunt-project-rust.vercel.app](https://job-hunt-project-rust.vercel.app)

- **Frontend (Vercel):** https://job-hunt-project-rust.vercel.app
- **Backend API (Render):** https://job-hunt-project-backend.onrender.com/api
- **API health check:** https://job-hunt-project-backend.onrender.com/api/health
- **Repository:** https://github.com/Kundan-Pandit2006/job-Hunt-Project

> The Render free tier may take 30–60 seconds to wake up after inactivity.

---

## Table of Contents

- [Screenshots](#screenshots)
- [Features](#features)
  - [Applicant (Job Seeker)](#applicant-job-seeker)
  - [Recruiter (Employer)](#recruiter-employer)
  - [Admin](#admin)
  - [Platform](#platform)
- [Key Behaviors](#key-behaviors)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Local Setup](#local-setup)
  - [Docker Quick Start](#docker-quick-start)
  - [Environment Variables](#environment-variables)
  - [Demo Accounts](#demo-accounts)
  - [Available Scripts](#available-scripts)
- [API Reference](#api-reference)
- [Testing](#testing)
- [Deployment](#deployment)
  - [Primary Architecture: Vercel + Render + MongoDB Atlas](#primary-architecture-vercel--render--mongodb-atlas)
  - [Docker / Self-Hosted](#docker--self-hosted)
  - [Single-Service Deployment](#single-service-deployment)
  - [Production Checklist](#production-checklist)
- [Security](#security)
- [Known Limitations](#known-limitations)
- [Future Enhancements](#future-enhancements)

---

## Screenshots

> **Screenshot placeholders.** Add the images under `docs/screenshots/` and replace each block with the Markdown image line shown, for example `![JobHunt home page](docs/screenshots/home.png)`.

### Home Page
> **Placeholder — `public/index.html`**
> Suggested file: `docs/screenshots/home.png`
> `![JobHunt home page with hero search and featured jobs](docs/screenshots/home.png)`

### Login / Register
> **Placeholder — `public/login.html`, `public/register.html`**
> Suggested file: `docs/screenshots/auth.png`
> `![JobHunt login and registration pages](docs/screenshots/auth.png)`

### Job Listings
> **Placeholder — `public/jobs.html`**
> Suggested file: `docs/screenshots/jobs.png`
> `![JobHunt job search and filter page](docs/screenshots/jobs.png)`

### Applicant Dashboard
> **Placeholder — `public/Applicant-dashboard.html`**
> Suggested file: `docs/screenshots/applicant-dashboard.png`
> `![JobHunt applicant dashboard](docs/screenshots/applicant-dashboard.png)`

### Employer Dashboard
> **Placeholder — `public/employer-dashboard.html`**
> Suggested file: `docs/screenshots/employer-dashboard.png`
> `![JobHunt employer dashboard](docs/screenshots/employer-dashboard.png)`

### Admin Dashboard
> **Placeholder — `public/admin-dashboard.html`**
> Suggested file: `docs/screenshots/admin-dashboard.png`
> `![JobHunt admin dashboard](docs/screenshots/admin-dashboard.png)`

---

## Features

### Applicant (Job Seeker)

- Register, log in, and log out with JWT authentication and role-aware redirects.
- Dashboard overview with welcome banner, profile completeness tracker, stat cards, application pipeline, and recent activity.
- **Open Jobs** with search, filters (location, type, category, minimum salary), sorting, pagination, active filter chips, one-click apply, save/unsave, and job reporting.
- **Recommended** jobs ranked by profile-skill matches, with match meter and matched-skill chips.
- **Saved Jobs** with remove and apply actions plus a browse-jobs empty state.
- **Application Status** table with status tabs, status filter, visual progress tracker, and pagination.
- **Notifications** grouped by date with type icons, unread badge, mark-one-read, and mark-all-read.
- Editable profile: name, email, current role, location, phone, experience, skills, and bio.
- Resume management: upload (PDF/DOC/DOCX, default 5 MB limit), view/download, replace, and delete.
- Applying requires an uploaded resume; duplicate applications to the same job are blocked.

### Recruiter (Employer)

- Register, log in, and log out with employer defaults (hiring title and company name captured at registration).
- Dashboard overview: posted/open/closed/expired jobs, applications, under review, interviews, hired, and recent applicants.
- Post jobs with title, company, location, type, category, salary, optional deadline, description, requirements, and optional skills.
- Manage posted jobs with pagination, search, status filters (open/expired/closed), and sorting.
- Edit, close/reopen, and delete jobs. Reopening an expired-deadline job requires setting a future deadline.
- Review applications with filters by job and status, pagination, and inline status updates.
- View an applicant's full profile modal (contact details, skills, bio, cover letter, resume, status timeline) and open their resume.
- Notifications with unread badge, mark-one-read, and mark-all-read.
- Editable company/contact profile: name, email, designation, company, location, phone, website, and bio.

### Admin

- Dedicated `admin` role with a separate Admin Dashboard (`admin-dashboard.html`) and login redirect.
- Overview KPIs (users, jobs, applications, reports, subscribers), 7-day signup/application charts, jobs-by-category and applications-by-status charts, and recent activity.
- **Users:** search, filter, sort, paginate, block/unblock accounts, and delete accounts with related data cleanup. Blocked users are rejected at login and on existing tokens. Admin accounts and the acting admin's own account are protected.
- **Jobs:** search/filter by status (open/closed/expired/flagged/featured), flag/unflag (hiding flagged jobs from public listings), feature/unfeature, and delete jobs with applicant notifications.
- **Applications:** read-only platform-wide application list with search and status filters.
- **Reports:** review user-submitted job reports, mark them resolved/dismissed with an optional note, or flag the reported job directly.
- **Newsletter:** view and search subscribers.
- **Audit log:** moderation and account actions are recorded with actor, action, target, details, and timestamp.

### Platform

- Public landing page with hero search, featured jobs, category cards, testimonial/category sections, and newsletter subscription.
- Public job board with search across title, company, location, category, description, requirements, and skills; filters for type, category, and minimum salary; sorting and pagination.
- Guests are redirected to `login.html?next=...` when they try to apply for or save a job.
- Role-based access control for `applicant`, `employer`, and `admin`.
- Server-side validation on write endpoints, centralized error handling, and consistent JSON responses.
- In-app notification system for new applications, status changes, and removed jobs.
- Job reporting workflow feeding the admin moderation queue.
- Security middleware: Helmet with strict CSP, CORS allow-list, rate limiting, bcrypt password hashing, JWT expiry, logout token invalidation, and blocked-account enforcement.
- Centralized frontend API client (`public/app-data.js`) with a runtime API URL selection in `public/config.js`.

---

## Key Behaviors

- **Roles:** Public registration creates an `applicant` (default) or `employer`. Admin accounts are created via seeding or directly in the database. Protected dashboards guard on the client and the API enforces the same role and ownership rules server-side.
- **Job status:** Jobs store a base `status` (`Open`/`Closed`) and a `deadline`. The effective status is computed: `Closed` when closed by the employer, `Expired` when open but past the deadline, and `Open` otherwise. New jobs default to a deadline 30 days from creation.
- **Salary parsing:** Strings like `8-12 LPA`, `10 LPA`, `30000/month`, or `6,00,000 per annum` are parsed into numeric LPA values (`salaryMin`/`salaryMax`) used by the minimum-salary filter and salary sorting.
- **Skills:** Job skills come from the optional `skills` field or are derived from the `requirements` text when omitted.
- **Resumes:** Files are stored with randomized names in `UPLOAD_DIR` (default `uploads/resumes`, outside `public/`). Applicants can access their own resume; employers can access the resume of an applicant who applied to one of their jobs. Other users receive `403`/`404`.
- **Notifications:** Created when an applicant applies (to the employer), when an application status changes (to the applicant), and when a job with applications is deleted (to affected applicants).
- **Recommendations:** `GET /api/jobs/recommended` matches profile skills against open jobs using normalized keyword matching, not semantic/AI matching. Title/category matches score `2`; requirements/skills/description matches score `1`. Jobs with score `0` are excluded, and results are ordered by score then newest first. If no skills are listed, the API returns `basedOnSkills: false` with a prompt to add skills.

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
├── public/                      # Static frontend served by Express or deployed to Vercel
│   ├── config.js                # Runtime API base URL (local vs. deployed)
│   ├── app-data.js              # Centralized API client (JobPortalAPI) + UI helpers
│   ├── index.html, script.js    # Landing page
│   ├── login.html, register.html
│   ├── jobs.html, jobs.js       # Public job search
│   ├── Applicant-dashboard.*    # Applicant dashboard
│   ├── employer-dashboard.*     # Employer dashboard
│   ├── admin-dashboard.*        # Admin dashboard
│   ├── style.css, ui.css, dashboard.css
│   └── Images/, logos/          # Image assets
├── server/
│   ├── app.js                   # Express app: security, CORS, routes, static files, errors
│   ├── server.js                # Startup + graceful shutdown
│   ├── seed.js                  # Demo account and sample job seeder
│   ├── constants.js
│   ├── config/                  # Env loading + MongoDB connection
│   ├── models/                  # Mongoose schemas
│   ├── controllers/             # Business logic
│   ├── routes/                  # /api/* route definitions
│   ├── validators/              # Request validation chains
│   ├── middleware/              # Auth, validation, upload, rate limit, errors
│   └── utils/                   # ApiError, serializers, salary/skills/date/pagination helpers
├── tests/
│   ├── api.test.js              # API integration tests
│   └── e2e/                     # Playwright E2E specs + isolated test server
├── uploads/resumes/             # Local resume storage (git-ignored)
├── .github/workflows/ci.yml     # GitHub Actions CI
├── Dockerfile, docker-compose.yml
├── render.yaml                  # Render blueprint for the backend
├── playwright.config.js
├── .env.example
├── package.json
├── README.md
└── API_DOCUMENTATION.md
```

---

## Getting Started

### Prerequisites

- **Node.js 18.18 or newer** and npm
- **MongoDB** — a local MongoDB server or a free [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) cluster

### Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file
#    Windows PowerShell: Copy-Item .env.example .env
cp .env.example .env

# 3. Edit .env and set at least MONGODB_URI and JWT_SECRET
#    Local example: mongodb://127.0.0.1:27017/jobhunt

# 4. Optional: seed demo accounts and sample jobs
npm run seed

# 5. Start the server
npm run dev      # auto-restarts on server file changes
# or
npm start
```

Open <http://localhost:5000>. The Express server serves both the API under `/api` and the frontend from `public/`.

> There is no build step for the frontend. Edit files in `public/` and refresh the browser.

### Docker Quick Start

If Docker Desktop (or Docker Engine with Compose v2) is installed, run the app and MongoDB together without a local Node.js or MongoDB install:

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
- Named volumes (`mongo-data` and `resume-uploads`) persist data across restarts.

> Compose reads `JWT_SECRET` from your shell or local `.env` when set, otherwise it falls back to a development secret. Set a strong secret before deploying:
> PowerShell: `$env:JWT_SECRET = "<long-random-secret>"` (or add it to `.env`), then run `docker compose up -d --build`.

### Environment Variables

Copy `.env.example` to `.env` and adjust values. **Never commit real secrets to Git.** The examples below are placeholders only.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production`. In production, `JWT_SECRET` must be at least 32 characters and HTTPS is expected behind a proxy. |
| `PORT` | No | `5000` | HTTP port the Express server listens on. Platforms such as Render provide this automatically. |
| `MONGODB_URI` | **Yes** | — | MongoDB connection string. Local example: `mongodb://127.0.0.1:27017/jobhunt`. Production uses a MongoDB Atlas SRV URI with a database name and credentials. |
| `JWT_SECRET` | **Yes** | — | Secret used to sign JWTs. Use a long random string (32+ characters in production). Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `JWT_EXPIRES_IN` | No | `7d` | JWT lifetime (any `jsonwebtoken` `expiresIn` value). |
| `CLIENT_ORIGINS` | No | empty | Comma-separated browser origins allowed to call the API cross-origin. Required when the frontend is hosted separately (for example on Vercel). Leave empty when the frontend and API share the same Express server. |
| `MAX_RESUME_SIZE_MB` | No | `5` | Maximum resume upload size in MB. The applicant UI hint matches the default of 5 MB. |
| `UPLOAD_DIR` | No | `./uploads/resumes` | Directory where resumes are stored. Use an absolute persistent-disk path in production. |
| `BCRYPT_ROUNDS` | No | `10` | Password hashing cost. Tests use a lower value for speed. |
| `DNS_SERVERS` | No | empty | Optional comma-separated DNS servers for local networks that need a custom resolver. Leave unset in production; Render uses platform DNS. |

### Demo Accounts

`npm run seed` is idempotent: it creates demo users if missing and inserts sample jobs only when the demo employer has no jobs yet. It refuses to run with `NODE_ENV=production` unless `--force` is passed (`npm run seed -- --force`).

| Role | Email | Password |
| --- | --- | --- |
| Job seeker | `applicant@jobhunt.com` | `123456` |
| Employer | `employer@jobhunt.com` | `123456` |
| Admin | `admin@jobhunt.com` | `123456` |

**Change these passwords or remove the demo accounts before exposing the app publicly.** The seeded applicant has no resume; upload one from **Applicant Dashboard → Profile** before applying.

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

## API Reference

The complete endpoint reference — request bodies, query parameters, response shapes, role rules, and examples — lives in **[API_DOCUMENTATION.md](API_DOCUMENTATION.md)**.

- **Local base URL:** `http://localhost:5000/api`
- **Production base URL:** `https://job-hunt-project-backend.onrender.com/api`
- **Authentication:** send `Authorization: Bearer <token>` for protected endpoints.
- **Response format:** JSON (except resume upload `multipart/form-data` and resume download file stream).
- **Health check:** `GET /api/health`

Endpoint groups: auth, users & resumes, jobs, applications, saved jobs, notifications, dashboards, newsletter, admin, and health. See [API_DOCUMENTATION.md](API_DOCUMENTATION.md) for details.

---

## Testing

Two test suites are included; neither requires a running MongoDB server or a pre-seeded local database.

```bash
npm test           # API integration tests
npm run test:e2e   # Playwright browser tests
npm run test:all   # Both suites
```

- **`tests/api.test.js`** uses Node's built-in test runner with `supertest` and `mongodb-memory-server`. It covers health, static-file exposure, validation, auth and role rules, resumes, jobs, applications, saved jobs, recommendations, dashboards, newsletter, admin moderation, reports, and audit logging.
- **`tests/e2e/app.spec.js`** drives the real UI with Playwright. `playwright.config.js` starts `tests/e2e/e2e-server.js` with an in-memory MongoDB, seeded data, a temporary upload directory, and a local server on `http://127.0.0.1:5077` (override with `E2E_PORT`). It covers guest browsing, auth redirects, applicant workflows, employer job/application management, notifications, and admin moderation.
- On Windows with Google Chrome installed, E2E tests use Chrome automatically. On other platforms or CI, install Playwright's browser once: `npx playwright install chromium`.
- `.github/workflows/ci.yml` runs on pushes to `main`/`master` and pull requests: `npm ci`, `npm test`, `npx playwright install --with-deps chromium`, `npm run test:e2e`, and uploads Playwright artifacts on failure.

---

## Deployment

### Primary Architecture: Vercel + Render + MongoDB Atlas

```text
Browser
  ├── Frontend: https://job-hunt-project-rust.vercel.app        → Vercel (static files from public/)
  └── API:      https://job-hunt-project-backend.onrender.com/api → Render (Express API) → MongoDB Atlas
```

#### 1. MongoDB Atlas (Database)

1. Create a free M0 cluster on [MongoDB Atlas](https://cloud.mongodb.com).
2. Under **Database Access**, create a database user with read/write access.
3. Under **Network Access**, allow connections from Render (for example `0.0.0.0/0`, or Render's egress IPs if you have a dedicated plan).
4. Copy the driver connection string and include the database name, for example:
   `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/jobhunt?retryWrites=true&w=majority`

#### 2. Render (Backend API)

Deploy the backend from the repository root. `render.yaml` is included as a Render Blueprint.

- **Option A — Blueprint:** Render Dashboard → **New +** → **Blueprint** → select the repository → enter `MONGODB_URI` when prompted.
- **Option B — Manual Web Service:**
  - Runtime: **Node**
  - Build command: `npm ci --omit=dev`
  - Start command: `npm start`
  - Health check path: `/api/health`

Configure these environment variables on Render:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Your Atlas connection string (secret) |
| `JWT_SECRET` | A long random secret (Render Blueprint generates one automatically) |
| `JWT_EXPIRES_IN` | `7d` |
| `CLIENT_ORIGINS` | `https://job-hunt-project-rust.vercel.app` (comma-separate additional origins if needed) |
| `MAX_RESUME_SIZE_MB` | `5` |
| `BCRYPT_ROUNDS` | `10` |

- Do not set `PORT`; Render provides it automatically.
- **Resume uploads:** Render's default filesystem is ephemeral, so uploaded resumes disappear on redeploy/restart. Attach a Render persistent disk (paid) and set `UPLOAD_DIR` to its mount path, or replace local disk storage with object storage before relying on resumes in production.

#### 3. Vercel (Frontend)

Configure the Vercel project to serve the static frontend from `public/`:

- **Root Directory:** `public`
- **Framework Preset:** Other
- **Build Command:** none (no build step)
- **Output Directory:** `.` (or the default for the preset)
- **Environment variables:** none required

`public/config.js` is loaded before `app-data.js` on every page. It selects:

- Local development (`localhost`, `127.0.0.1`, `::1`): relative `/api` calls to the local Express server.
- Deployed domains (Vercel): `https://job-hunt-project-backend.onrender.com/api`.

If the backend URL changes, update `PRODUCTION_API_BASE` in `public/config.js` and update `CLIENT_ORIGINS` on Render to match the frontend origin. Resume viewing/downloading uses `fetch` with the `Authorization` header and blob URLs, which works cross-origin as long as the frontend origin is in `CLIENT_ORIGINS`.

### Docker / Self-Hosted

The included `Dockerfile` builds a small production image (Node 20 Alpine, non-root `node` user, dev dependencies excluded, `HEALTHCHECK` on `/api/health`). `docker-compose.yml` runs it with MongoDB 7 and persistent volumes.

```bash
JWT_SECRET="<long-random-secret>" docker compose up -d --build
docker compose exec app node server/seed.js --force   # optional demo data
```

- App: <http://localhost:5000>
- Resumes: `resume-uploads` volume at `/app/uploads/resumes`
- MongoDB data: `mongo-data` volume
- Put a TLS-terminating reverse proxy (Nginx, Caddy, Traefik) in front of port 5000 for public deployments, and use a strong `JWT_SECRET`.
- To use Atlas instead of the bundled MongoDB container, remove the `mongo` service and point `MONGODB_URI` at Atlas.

### Single-Service Deployment

You can also deploy the whole app (API + static frontend) as one Node service on Render or another host, without a separate Vercel frontend. In that case `CLIENT_ORIGINS` can be left empty because the frontend and API share the same origin. Use the same build/start commands and environment variables described above. The split Vercel + Render architecture remains the primary production setup for this repository.

### Production Checklist

- [ ] Strong `JWT_SECRET` (32+ random characters), never committed to Git.
- [ ] `MONGODB_URI` points to an Atlas database with authentication enabled and backups configured.
- [ ] `NODE_ENV=production` and HTTPS enabled.
- [ ] `CLIENT_ORIGINS` includes the deployed Vercel origin (and any custom frontend domain).
- [ ] `UPLOAD_DIR` points to persistent storage, or the storage layer is replaced with object storage.
- [ ] Demo accounts removed or their passwords changed.
- [ ] `npm run test:all` passes locally or in CI.
- [ ] Platform health check configured to `/api/health`.
- [ ] Rate limits reviewed for expected traffic.
- [ ] Backups, log monitoring, and uptime alerts configured.

---

## Security

- **Passwords** are hashed with bcrypt (`bcryptjs`) using `BCRYPT_ROUNDS` (default 10) and never returned by the API. Password length is capped at 72 characters.
- **JWT authentication** uses signed tokens with an expiry (`JWT_EXPIRES_IN`) containing user id, role, and token version. `protect` reloads the user on every request, so deleted users or changed roles take effect immediately.
- **Logout invalidation** increments `tokenVersion`; previously issued tokens are rejected immediately.
- **Role authorization** is enforced on protected routes (`authorize(ROLES.*)`), and ownership checks prevent employers from editing/deleting other employers' jobs or updating unrelated applications.
- **Validation and data integrity** run through `express-validator` and Mongoose constraints/unique indexes (unique emails, one application per job/applicant, one saved job per user/job).
- **CSP and headers:** Helmet is enabled with `script-src 'self'`, `style-src 'self'`, no inline event handlers or inline styles, `frame-ancestors 'none'`, and `object-src 'none'`. Frontend interactions use external JS files and `addEventListener`; keep inline scripts/styles out of HTML.
- **CORS:** only the same origin and origins listed in `CLIENT_ORIGINS` are allowed, plus localhost origins in non-production when `CLIENT_ORIGINS` is empty.
- **File uploads:** resume type is allow-listed by extension and MIME, size is limited, filenames are randomized, and files are never publicly served. Resume responses set `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, and `Content-Disposition: inline`.
- **Rate limiting:** 600 requests / 15 min per IP for `/api`, and 50 requests / 15 min per IP for auth login/register routes.
- **Input escaping:** frontend rendering uses `escapeHtml` for user-supplied content inserted into HTML templates.
- **Static file exposure:** only `public/` is served statically; server source, `.env`, uploads, and tests are not reachable.
- **Token storage trade-off:** the frontend stores the JWT in `localStorage` to keep the vanilla JS architecture simple. For higher-assurance deployments, consider `httpOnly`, `Secure`, `SameSite` cookies with CSRF protection and refresh-token rotation.

---

## Known Limitations

- No email verification, password reset, or change-password flow yet.
- No cover-letter input in the UI (the API accepts an optional `coverLetter`, and the employer profile modal displays it when present).
- The employer applications job filter loads up to the 50 most recent jobs (`limit=50` API cap); employers with more than 50 jobs would need a searchable job filter or dedicated endpoint.
- File storage is local disk by default; ephemeral production filesystems require a persistent volume or object-storage adapter.
- Recommendations are skill-keyword based (normalized keyword matching and scoring), not semantic/ML-based.
- Notifications are in-app only; email and push delivery are not implemented.
- Seed credentials are intentionally simple and must be changed or removed before public deployment.
- Legacy files `public/Applicant-dashboard.css` and `public/employer-dashboard.css` remain in the repository for reference but are not linked by current pages.

---

## Future Enhancements

> These features are **planned and not implemented yet**. The current application uses keyword/skill-based recommendations and has no AI-powered features.

- **AI resume analysis:** parse resumes to extract skills, summarize candidate strengths, and suggest profile improvements.
- **Semantic job recommendations:** replace keyword matching with embedding-based semantic matching between candidate profiles and job descriptions.
- **AI career assistant:** conversational guidance for job seekers on roles, skill gaps, and application preparation.
