const express = require("express");
const newsletterController = require("../controllers/newsletterController");
const { newsletterValidators } = require("../validators/newsletterValidators");

const router = express.Router();

router.post("/", newsletterValidators, newsletterController.subscribe);

module.exports = router;
