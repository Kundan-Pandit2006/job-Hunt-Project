const NewsletterSubscriber = require("../models/NewsletterSubscriber");

async function subscribe(req, res) {
  const email = req.body.email;

  const existing = await NewsletterSubscriber.findOne({ email }).lean();
  if (existing) {
    return res.json({
      success: true,
      message: "You are already subscribed to job updates."
    });
  }

  try {
    await NewsletterSubscriber.create({ email });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.json({
        success: true,
        message: "You are already subscribed to job updates."
      });
    }
    throw error;
  }

  return res.status(201).json({
    success: true,
    message: "Subscribed successfully. Watch your inbox for job updates."
  });
}

module.exports = { subscribe };
