const { body, param } = require("express-validator");
const { validate } = require("../middleware/validate");

const mongoIdParam = (name = "id") =>
  param(name).isMongoId().withMessage("Invalid identifier.");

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
  body("password")
    .exists({ checkFalsy: true })
    .withMessage("Password is required.")
    .bail()
    .isString()
    .withMessage("Password must be text.")
    .bail()
    .isLength({ min: 6, max: 72 })
    .withMessage("Password must be between 6 and 72 characters."),
  body("role")
    .optional()
    .isIn(["applicant", "employer"])
    .withMessage("Role must be applicant or employer."),
  validate
];

const loginValidators = [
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

module.exports = { registerValidators, loginValidators, mongoIdParam };
