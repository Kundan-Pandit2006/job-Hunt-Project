const { body, param } = require("express-validator");
const { validate } = require("../middleware/validate");

const mongoIdParam = (name = "id") =>
  param(name).isMongoId().withMessage("Invalid identifier.");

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

const passwordBody = () =>
  body("password")
    .exists({ checkFalsy: true })
    .withMessage("Password is required.")
    .bail()
    .isString()
    .withMessage("Password must be text.")
    .bail()
    .isLength({ min: 6, max: 72 })
    .withMessage("Password must be between 6 and 72 characters.");

const secureTokenBody = () =>
  body("token")
    .exists({ checkFalsy: true })
    .withMessage("Token is required.")
    .bail()
    .isString()
    .withMessage("Invalid token.")
    .bail()
    .trim()
    .isLength({ min: 32, max: 128 })
    .withMessage("Invalid or expired token.");

const registerValidators = [
  body("name")
    .exists({ checkFalsy: true })
    .withMessage("Name is required.")
    .bail()
    .isString()
    .withMessage("Name must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage("Name must be between 2 and 80 characters."),
  emailBody(),
  passwordBody(),
  body("role")
    .optional()
    .isIn(["applicant", "employer"])
    .withMessage("Role must be applicant or employer."),
  validate
];

const loginValidators = [
  emailBody(),
  body("password")
    .exists({ checkFalsy: true })
    .withMessage("Password is required.")
    .bail()
    .isString()
    .withMessage("Password must be text.")
    .bail()
    .isLength({ max: 72 })
    .withMessage("Invalid email or password."),
  validate
];

const verifyEmailValidators = [secureTokenBody(), validate];

const resendVerificationValidators = [emailBody(), validate];

const forgotPasswordValidators = [emailBody(), validate];

const resetPasswordValidators = [secureTokenBody(), passwordBody(), validate];

module.exports = {
  registerValidators,
  loginValidators,
  verifyEmailValidators,
  resendVerificationValidators,
  forgotPasswordValidators,
  resetPasswordValidators,
  mongoIdParam
};
