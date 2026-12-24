const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DEADLINE_DAYS = 30;

/**
 * Converts a date string (YYYY-MM-DD or full ISO timestamp) into a Date.
 * Date-only values are treated as the end of that day (UTC) so that jobs
 * stay open for the whole selected day.
 */
function parseDeadline(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const date = new Date(`${trimmed}T23:59:59.999Z`);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

function defaultDeadline(from = new Date()) {
  return new Date(from.getTime() + DEFAULT_DEADLINE_DAYS * DAY_MS);
}

function isValidDeadlineString(value) {
  if (value === undefined || value === null || value === "") return true;
  return parseDeadline(value) !== null;
}

module.exports = { parseDeadline, defaultDeadline, isValidDeadlineString, DEFAULT_DEADLINE_DAYS };
