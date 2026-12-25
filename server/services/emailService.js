const { config } = require("../config/env");
const { sendViaBrevo } = require("./brevoProvider");

const outbox = [];

function getOutbox() {
  return outbox.map((entry) => ({ ...entry }));
}

function clearOutbox() {
  outbox.length = 0;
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

  if (provider === "brevo") {
    return sendViaBrevo({ to, subject, text, html });
  }

  throw new Error(`Unsupported EMAIL_PROVIDER: ${config.emailProvider}`);
}

module.exports = { sendEmail, getOutbox, clearOutbox };
