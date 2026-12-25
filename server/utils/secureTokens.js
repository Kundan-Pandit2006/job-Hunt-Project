const crypto = require("crypto");

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function generateToken() {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, hash: hashToken(token) };
}

function expiryFromMinutes(minutes) {
  return new Date(Date.now() + Number(minutes) * 60 * 1000);
}

module.exports = { generateToken, hashToken, expiryFromMinutes };
