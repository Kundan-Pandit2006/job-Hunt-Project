function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatExpiry(minutes) {
  const value = Number(minutes) || 0;
  if (value >= 60) {
    const hours = Math.round(value / 60);
    return `${hours} hour${hours === 1 ? "" : "s"}`;
  }
  return `${value} minute${value === 1 ? "" : "s"}`;
}

function buildVerificationEmail({ name, verifyUrl, expiresInMinutes }) {
  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(verifyUrl);
  const expiry = formatExpiry(expiresInMinutes);
  const subject = "Verify your JobHunt email address";

  const text = [
    `Hi ${name || "there"},`,
    "",
    "Welcome to JobHunt! Please verify your email address to activate your account:",
    verifyUrl,
    "",
    `This link expires in ${expiry} and can be used only once.`,
    "If you did not create this account, you can safely ignore this email."
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827;">
      <h2 style="margin: 0 0 12px;">Verify your email address</h2>
      <p>Hi ${safeName},</p>
      <p>Welcome to JobHunt! Please verify your email address to activate your account.</p>
      <p><a href="${safeUrl}" style="display: inline-block; padding: 10px 18px; background: #fbbf24; color: #111827; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify email</a></p>
      <p>Or open this link in your browser:<br><a href="${safeUrl}">${safeUrl}</a></p>
      <p>This link expires in ${escapeHtml(expiry)} and can be used only once.</p>
      <p>If you did not create this account, you can safely ignore this email.</p>
    </div>
  `.trim();

  return { subject, text, html };
}

function buildPasswordResetEmail({ name, resetUrl, expiresInMinutes }) {
  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(resetUrl);
  const expiry = formatExpiry(expiresInMinutes);
  const subject = "Reset your JobHunt password";

  const text = [
    `Hi ${name || "there"},`,
    "",
    "We received a request to reset your JobHunt password.",
    "Use the link below to choose a new password:",
    resetUrl,
    "",
    `This link expires in ${expiry} and can be used only once.`,
    "If you did not request a password reset, you can safely ignore this email."
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827;">
      <h2 style="margin: 0 0 12px;">Reset your password</h2>
      <p>Hi ${safeName},</p>
      <p>We received a request to reset your JobHunt password. Use the button below to choose a new password.</p>
      <p><a href="${safeUrl}" style="display: inline-block; padding: 10px 18px; background: #fbbf24; color: #111827; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset password</a></p>
      <p>Or open this link in your browser:<br><a href="${safeUrl}">${safeUrl}</a></p>
      <p>This link expires in ${escapeHtml(expiry)} and can be used only once.</p>
      <p>If you did not request a password reset, you can safely ignore this email.</p>
    </div>
  `.trim();

  return { subject, text, html };
}

module.exports = { escapeHtml, buildVerificationEmail, buildPasswordResetEmail };
