const { config } = require("../config/env");

const outbox = [];

function getOutbox() {
  return outbox.map((entry) => ({ ...entry }));
}

function clearOutbox() {
  outbox.length = 0;
}

async function sendViaResend({ to, subject, text, html }) {
  if (!config.resendApiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }
  if (!config.emailFrom) {
    throw new Error("EMAIL_FROM is not configured.");
  }

  let response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [to],
        subject,
        text,
        html
      }),
      signal: AbortSignal.timeout(10000)
    });
  } catch (error) {
    throw new Error(`Email delivery failed: ${error.message}`);
  }

  if (!response.ok) {
    let detail = "";
    try {
      detail = (await response.text()).slice(0, 300);
    } catch (error) {
      // ignore unreadable provider response
    }
    console.error(`[email] Resend error ${response.status}${detail ? `: ${detail}` : ""}`);
    throw new Error(`Email delivery failed with status ${response.status}.`);
  }

  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }
  return { provider: "resend", id: (data && data.id) || null };
}

async function sendEmail({ to, subject, text, html }) {
  if (!to || !subject || (!text && !html)) {
    throw new Error("Invalid email message.");
  }

  const provider = String(config.emailProvider || "").toLowerCase();

  if (provider === "memory") {
    outbox.push({
      to,
      subject,
      text: text || "",
      html: html || "",
      createdAt: new Date().toISOString()
    });
    return { provider: "memory", id: String(outbox.length) };
  }

  if (provider === "console") {
    console.log(`\n[email:console] To: ${to}\nSubject: ${subject}\n${text || ""}\n`);
    return { provider: "console", id: null };
  }

  if (provider === "resend") {
    return sendViaResend({ to, subject, text, html });
  }

  throw new Error(`Unsupported EMAIL_PROVIDER: ${config.emailProvider}`);
}

module.exports = { sendEmail, getOutbox, clearOutbox };
