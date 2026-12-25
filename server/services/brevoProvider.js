const { config } = require("../config/env");

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
const REQUEST_TIMEOUT_MS = 10000;

function parseEmailFrom(value) {
  const raw = String(value || "").trim();
  if (!raw || /[\r\n]/.test(raw)) {
    throw new Error("EMAIL_FROM is invalid.");
  }

  let name = "";
  let email = raw;
  const bracketMatch = raw.match(/^(.*?)\s*<([^<>]+)>$/);
  if (bracketMatch) {
    name = bracketMatch[1].trim().replace(/^["'](.*)["']$/, "$1").trim();
    email = bracketMatch[2].trim();
  } else if (/[<>]/.test(raw)) {
    throw new Error("EMAIL_FROM is invalid.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("EMAIL_FROM is invalid.");
  }

  const sender = { email };
  if (name) sender.name = name;
  return sender;
}

function sanitizeForLog(value, apiKey) {
  let text = String(value || "");
  if (apiKey) {
    text = text.split(apiKey).join("[redacted]");
  }
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

async function readErrorDetail(response, apiKey) {
  try {
    const raw = (await response.text()).slice(0, 2000);
    if (!raw) return "";
    try {
      const data = JSON.parse(raw);
      const code = data && data.code ? String(data.code) : "";
      const message = data && data.message ? String(data.message) : "";
      return sanitizeForLog([code, message].filter(Boolean).join(" - "), apiKey);
    } catch (parseError) {
      return sanitizeForLog(raw, apiKey);
    }
  } catch (readError) {
    return "";
  }
}

async function sendViaBrevo({ to, subject, text, html }) {
  const apiKey = config.brevoApiKey;
  if (!apiKey) {
    throw new Error("BREVO_API_KEY is not configured.");
  }
  if (!config.emailFrom) {
    throw new Error("EMAIL_FROM is not configured.");
  }

  const sender = parseEmailFrom(config.emailFrom);
  const payload = {
    sender,
    to: [{ email: to }],
    subject
  };
  if (html) payload.htmlContent = html;
  if (text) payload.textContent = text;

  let response;
  try {
    response = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "content-type": "application/json",
        accept: "application/json"
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    const timedOut = error && (error.name === "TimeoutError" || error.name === "AbortError");
    const reason = timedOut
      ? "request timed out"
      : sanitizeForLog(error && error.message, apiKey) || "network error";
    throw new Error(`Email delivery failed: ${reason}.`);
  }

  if (!response.ok) {
    const detail = await readErrorDetail(response, apiKey);
    console.error(
      `[email] Brevo API error (status ${response.status})${detail ? `: ${detail}` : ""}`
    );
    throw new Error(`Email delivery failed with status ${response.status}.`);
  }

  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }
  return { provider: "brevo", id: (data && data.messageId) || null };
}

module.exports = { parseEmailFrom, sanitizeForLog, sendViaBrevo };
