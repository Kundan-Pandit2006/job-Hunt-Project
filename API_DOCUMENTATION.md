# JobHunt API Documentation

Complete REST API reference for the JobHunt backend. For setup, deployment, and project overview, see [README.md](README.md).

## Base URLs

- **Production:** `https://job-hunt-project-backend.onrender.com/api`
- **Local development:** `http://localhost:5000/api`

## Contents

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

---

## Conventions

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

  `errors` is included for validation failures. Auth/account state errors may also include a machine-readable `code`, for example `EMAIL_NOT_VERIFIED`.

- Protected endpoints require a verified account. An unverified account token receives `403` with `code: "EMAIL_NOT_VERIFIED"`.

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
- Invalid MongoDB IDs return `400`.
- Rate limits: 600 requests / 15 min per IP for `/api`, 50 requests / 15 min per IP for all `/api/auth/*` routes (login, register, verification, resend, forgot, and reset).

---

## Auth

| Method | Endpoint | Auth | Body | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `{ name, email, password, role? }` | Create an unverified account and send a time-limited verification email. `name` 2–80 chars, valid email, `password` 6–72 chars, `role` is `applicant` (default) or `employer`. Returns `201` with `{ requiresVerification: true, emailSent, user }` — no JWT is issued until verification. Returns `409` if the email already exists. |
| `POST` | `/api/auth/verify-email` | Public | `{ token }` | Verify an email with the single-use token from the verification link. Returns `200` on success; invalid, expired, or already-used tokens return `400`. |
| `POST` | `/api/auth/resend-verification` | Public | `{ email }` | Request a new verification email. Always returns the same generic `200` message whether the account exists, is already verified, or does not exist. A new token invalidates the previous verification token. |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | Returns `{ token, user }` for verified, unblocked accounts. Invalid credentials return `401`. Unverified accounts return `403` with `code: "EMAIL_NOT_VERIFIED"`. |
| `POST` | `/api/auth/forgot-password` | Public | `{ email }` | Send a time-limited password-reset email if the account exists. Always returns the same generic `200` message for known and unknown emails (no account enumeration). |
| `POST` | `/api/auth/reset-password` | Public | `{ token, password }` | Reset the password using the single-use emailed token. `password` is 6–72 chars. On success: bcrypt-hash the new password, mark email verified, clear reset/verification tokens, and increment `tokenVersion` (invalidating existing sessions). Invalid, expired, or reused tokens return `400`; validation errors return `422`. |
| `GET` | `/api/auth/me` | Verified user | — | Returns `{ user }` for the current token. Unverified accounts receive `403` with `code: "EMAIL_NOT_VERIFIED"`. |
| `POST` | `/api/auth/logout` | Verified user | — | Increments `tokenVersion`, invalidating all existing tokens for the user. Returns `{ message }`. |

Email delivery: verification and reset links are sent through the Brevo transactional email API in production (`EMAIL_PROVIDER=brevo`, using `BREVO_API_KEY` and `EMAIL_FROM`), printed to the server terminal with `EMAIL_PROVIDER=console` in local development/Docker, or captured in memory in tests. If delivery fails, registration/reset requests still return their normal response and `emailSent` is `false` for registration; the user can request a resend after the mail configuration is fixed.

User object shape (passwords, token hashes, storage credentials, and internal file paths are never returned):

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
  "emailVerified": true,
  "createdAt": "...",
  "updatedAt": "..."
}
```

`resume` is `null` when no resume is uploaded. Resumes are stored on local disk when `RESUME_STORAGE=local` (development) or as Cloudinary authenticated assets when `RESUME_STORAGE=cloudinary` (production default); MongoDB stores the storage metadata, public ID, and URL, while the API exposes only safe display metadata.

---

## Users & Resumes

| Method | Endpoint | Auth | Body | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/users/me` | Any user | — | Returns the current user. |
| `PUT` / `PATCH` | `/api/users/me` | Verified user | Profile fields | Update own profile. All fields optional: `name`, `email`, `title`, `location`, `phone`, `website`, `bio`, plus `experience` and `skills` for applicants, `companyName` for employers. `skills` accepts a comma/newline/semicolon separated string or an array. `website` must be empty or start with `http://`/`https://`. Changing `email` sets `emailVerified: false`, sends a verification email to the new address, and requires verification before protected routes can be used again. Returns `{ message, user }`. |
| `POST` | `/api/users/me/resume` | Verified applicant | `multipart/form-data` with field `resume` | Upload or replace resume (PDF/DOC/DOCX, `MAX_RESUME_SIZE_MB` limit). Returns `201` with `{ message, user }`. |
| `DELETE` | `/api/users/me/resume` | Verified applicant | — | Remove the current resume and its stored file/asset. Returns `{ message, user }`. |
| `GET` | `/api/users/:id` | Verified user (restricted) | — | View a profile. Users can view themselves; employers can only view applicants who applied to their jobs. Returns `{ user }`. |
| `GET` | `/api/users/:id/resume` | Verified user (restricted) | — | Stream the resume inline. Same access rules as above. Local files are read from disk; Cloudinary assets are fetched through a short-lived signed URL server-side. |

---

## Jobs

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
  "experienceLevel": "Entry Level",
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

Job experience levels: `Internship`, `Entry Level`, `Mid Level`, `Senior Level`, `Lead`. Jobs without a selected level return `"Not Specified"`.

| Method | Endpoint | Auth | Query / Body | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/jobs` | Public (optional auth) | `title`, `company`, `location`, `type`, `category`, `experienceLevel`, `minSalary`, `maxSalary`, `q`, `sort`, `page`, `limit` | List open, non-expired, non-flagged jobs. Text filters are case-insensitive partial matches and can be combined. `experienceLevel` matches one of the allowed job experience levels; `minSalary` keeps jobs whose `salaryMax >= minSalary` (LPA); `maxSalary` keeps jobs whose `salaryMin <= maxSalary` (LPA); `q` searches across title, company, location, category, description, requirements and skills. `sort` is one of `newest` (default), `oldest`, `salary-high`, `salary-low`, `title-asc`. When an applicant token is sent, each job includes `isSaved` and `hasApplied`. Jobs include `featured` and `flagged` flags. Returns `{ jobs, pagination }` with server-side pagination metadata (`page`, `limit`, `total`, `totalPages`, `hasNextPage`, `hasPrevPage`). |
| `GET` | `/api/jobs/recommended` | Applicant | `page`, `limit` | Skill-based recommendations. Returns `{ jobs, pagination, basedOnSkills, message }`. |
| `GET` | `/api/jobs/employer/me` | Employer | `status`, `q`, `sort`, `page`, `limit` | Employer's own jobs. `status` is `all` (default), `open`, `expired`, or `closed`. `q` searches title/company/location/category/type. `sort` is `newest` (default) or `oldest`. Each job includes `applicantsCount`. Returns `{ jobs, pagination }`. |
| `GET` | `/api/jobs/:id` | Public (optional auth) | — | Single job. Applicants receive `isSaved`/`hasApplied`. Returns `{ job }`. |
| `POST` | `/api/jobs` | Employer | Job fields | Required: `title` (2–120), `location` (2–120), `type` (2–40), `category` (from list), `description` (20–5000), `requirements` (2–3000). Optional: `companyName` (defaults to profile company/name), `experienceLevel` (from the allowed levels; defaults to `Not Specified`), `salary` (max 60 chars), `deadline` (future date/ISO; defaults to +30 days), `skills` (string/array; defaults to parsed requirements). Status is set to `Open`. Returns `201` with `{ message, job }`. |
| `PUT` / `PATCH` | `/api/jobs/:id` | Employer (owner) | Any job fields | Update a job. `status` may be `Open` or `Closed`. Reopening requires a future deadline. Changing `salary` recalculates the numeric range; changing `requirements`/`skills` recalculates skills. Returns `{ message, job }`. |
| `DELETE` | `/api/jobs/:id` | Employer (owner) | — | Delete the job and its applications/saved entries; notifies affected applicants with `job_removed`. Returns `{ message }`. |
| `POST` | `/api/jobs/:id/apply` | Applicant | — | Apply to an open, non-flagged job. Requires an uploaded resume; one application per applicant per job (`409` on duplicate; `400` if job is closed/expired or flagged). Creates an employer in-app notification, sends an application confirmation email to the applicant and a new-application email to the recruiter through the configured provider; email failures are logged safely and do not fail the request. Returns `201` with `{ message, application }`. |
| `POST` | `/api/jobs/:id/report` | Applicant or Employer | `{ reason }` | Report a suspicious job posting. `reason` is 5–500 characters. Duplicate open reports by the same user for the same job return `200` with an informational message; a new report returns `201`. |

---

## Applications

Application object shape:

```json
{
  "id": "...",
  "jobId": "...",
  "applicantId": "...",
  "employerId": "...",
  "status": "Applied",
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

Allowed statuses: `Applied`, `Under Review`, `Shortlisted`, `Interview Scheduled` (`Interview` is accepted as an input alias), `Rejected`, `Selected`, and legacy `Hired`. Existing records with `Hired` remain readable and editable; filtering by `Selected` groups `Selected` and legacy `Hired` records.

| Method | Endpoint | Auth | Query / Body | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/applications/me` | Applicant | `status`, `page`, `limit` | List own applications, newest first, with populated `job`, current status, applied/updated timestamps, and full `timeline` history. Returns `{ applications, pagination }`. |
| `GET` | `/api/applications/employer` | Employer | `job`, `status`, `page`, `limit` | List applications for the employer's jobs, newest first, with populated `job` and `applicant`. `job` must be a valid job ID. Results are scoped to the authenticated employer's own job postings. Returns `{ applications, pagination }`. |
| `PATCH` | `/api/applications/:id/status` | Employer (owner) | `{ status, note? }` | Update status. `note` max 500 characters and is appended to `timeline`; only the employer who owns the job may update it. Changing status creates an applicant in-app notification and sends an application-status email; unchanged or concurrent duplicate updates do not add duplicate timeline entries or notifications. Returns `{ message, application }`. |

---

## Saved Jobs

All saved-jobs endpoints require an applicant token.

| Method | Endpoint | Query / Body | Description |
| --- | --- | --- | --- |
| `GET` | `/api/saved-jobs` | `page`, `limit` | List saved jobs, newest saved first, with populated job, `isSaved: true`, and `hasApplied`. Returns `{ jobs, pagination }`. |
| `POST` | `/api/saved-jobs/:jobId` | — | Save a job (idempotent; returns `201` when newly saved or `200` when already saved). Returns `{ message, saved: true, jobId }`. |
| `DELETE` | `/api/saved-jobs/:jobId` | — | Remove a saved job (idempotent). Returns `{ message, saved: false, jobId }`. |

---

## Notifications

All notification endpoints require any authenticated user and only operate on the caller's own notifications.

| Method | Endpoint | Query / Body | Description |
| --- | --- | --- | --- |
| `GET` | `/api/notifications` | `page`, `limit` | List notifications newest first plus unread count. Returns `{ notifications, unreadCount, pagination }`. |
| `PATCH` | `/api/notifications/:id/read` | — | Mark one notification read. Returns `{ message, notification, unreadCount }`. |
| `PATCH` | `/api/notifications/read-all` | — | Mark all caller's notifications read. Returns `{ message, modifiedCount, unreadCount: 0 }`. |

Application confirmations and application status changes also send transactional emails to the applicant, and new applications send an email to the recruiter, subject to the configured email provider. Email failures are logged without exposing credentials or recipient addresses and do not block in-app notifications.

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

---

## Dashboard

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/applicant` | Applicant | Returns `{ stats, recentApplications }`. `stats`: `totalApplications`, `byStatus`, `underReview`, `shortlisted`, `interviews`, `hired`, `selected`, `rejected`, `savedJobs`, `openJobs`. `selected` includes `Selected` and legacy `Hired` records. `recentApplications` contains the 3 most recent applications with `job`. |
| `GET` | `/api/dashboard/employer` | Employer | Returns `{ stats, recentApplications }`. `stats`: `totalJobs`, `openJobs`, `closedJobs`, `expiredJobs`, `totalApplications`, `interviews`, `shortlisted`, `hired`, `selected`, `underReview`, `rejected`, `byStatus`. `selected` includes `Selected` and legacy `Hired` records. `recentApplications` contains the 4 most recent applications with `job` and `applicant`. |

---

## Newsletter

| Method | Endpoint | Auth | Body | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/api/newsletter` | Public | `{ email }` | Subscribe an email to job updates. De-duplicated: returns `201` for a new subscriber or `200` with an "already subscribed" message. |

---

## Admin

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

---

## Health

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ success, status: "ok"|"degraded", database, timestamp }`. Useful for platform health checks. |
