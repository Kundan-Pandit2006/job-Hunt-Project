const { body } = require("express-validator");
const { validate } = require("../middleware/validate");

const newsletterValidators = [
  body("email")
    .exists({ checkFalsy: true })
    .withMessage("Email is required.")
    .bail()
    .isString()
    .withMessage("Email must be text.")
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address.")
    .bail()
    .toLowerCase(),
  validate
];

module.exports = { newsletterValidators };
