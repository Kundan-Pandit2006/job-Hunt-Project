const { body } = require("express-validator");

const emailBody = () =>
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
    .toLowerCase();

module.exports = { emailBody };
