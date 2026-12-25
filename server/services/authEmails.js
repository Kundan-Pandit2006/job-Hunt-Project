const { config } = require("../config/env");
const { sendEmail } = require("./emailService");
const { buildVerificationEmail, buildPasswordResetEmail } = require("./emailTemplates");

function buildFrontendUrl(page, token) {
  const url = new URL(page, `${config.appBaseUrl}/`);
  url.searchParams.set("token", token);
  return url.toString();
}

async function sendVerificationEmail(user, token) {
  const verifyUrl = buildFrontendUrl("verify-email.html", token);
  const { subject, text, html } = buildVerificationEmail({
    name: user.name,
    verifyUrl,
    expiresInMinutes: config.emailVerificationTtlMinutes
  });

  try {
    await sendEmail({ to: user.email, subject, text, html });
    return true;
  } catch (error) {
    console.error(`[email] Failed to send verification email to ${user.email}: ${error.message}`);
    return false;
  }
}

async function sendPasswordResetEmail(user, token) {
  const resetUrl = buildFrontendUrl("reset-password.html", token);
  const { subject, text, html } = buildPasswordResetEmail({
    name: user.name,
    resetUrl,
    expiresInMinutes: config.passwordResetTtlMinutes
  });

  try {
    await sendEmail({ to: user.email, subject, text, html });
    return true;
  } catch (error) {
    console.error(`[email] Failed to send password reset email to ${user.email}: ${error.message}`);
    return false;
  }
}

module.exports = { buildFrontendUrl, sendVerificationEmail, sendPasswordResetEmail };
