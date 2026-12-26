const { validate } = require("../middleware/validate");
const { emailBody } = require("./common");

const newsletterValidators = [emailBody(), validate];

module.exports = { newsletterValidators };
