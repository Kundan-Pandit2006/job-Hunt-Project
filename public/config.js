/*
 * Runtime API configuration for the JobHunt frontend.
 *
 * - Local development (frontend served by the local Express server) keeps using
 *   relative /api requests.
 * - Deployed frontends (Vercel, etc.) talk to the Render backend below.
 *
 * The value includes the /api prefix; app-data.js normalizes it so the prefix
 * is never duplicated.
 */
(function () {
  var PRODUCTION_API_BASE = "https://job-hunt-project-backend.onrender.com/api";
  var hostname = window.location.hostname;
  var isLocal =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]";

  window.JOBHUNT_API_BASE = isLocal ? "/api" : PRODUCTION_API_BASE;
})();
