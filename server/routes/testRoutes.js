const express = require("express");
const { getOutbox, clearOutbox } = require("../services/emailService");

const router = express.Router();

// Test-only inspection endpoint for captured emails. Mounted only when NODE_ENV=test.
router.get("/emails", (req, res) => {
  const to = String(req.query.to || "").trim().toLowerCase();
  let emails = getOutbox();
  if (to) {
    emails = emails.filter((email) => String(email.to || "").toLowerCase() === to);
  }
  res.json({ success: true, emails });
});

router.delete("/emails", (req, res) => {
  clearOutbox();
  res.json({ success: true });
});

module.exports = router;
