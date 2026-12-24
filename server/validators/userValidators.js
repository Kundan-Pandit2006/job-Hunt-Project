const { body, param } = require("express-validator");
const { validate } = require("../middleware/validate");

const optionalText = (field, max, label) =>
  body(field)
    .optional({ values: "null" })
    .isString()
    .withMessage(`${label} must be text.`)
    .bail()
    .trim()
    .isLength({ max })
    .withMessage(`${label} cannot exceed ${max} characters.`);

const updateProfileValidators = [
  body("name")
    .optional()
    .isString()
    .withMessage("Name must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage("Name must be between 2 and 80 characters."),
  body("email")
    .optional()
    .isString()
    .withMessage("Email must be text.")
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address.")
    .bail()
    .toLowerCase(),
  optionalText("title", 100, "Current role"),
  optionalText("location", 100, "Location"),
  optionalText("phone", 30, "Phone"),
  optionalText("bio", 2000, "About"),
  optionalText("companyName", 120, "Company name"),
  optionalText("experience", 60, "Experience"),
  body("website")
    .optional({ values: "null" })
    .isString()
    .withMessage("Website must be text.")
    .bail()
    .trim()
    .isLength({ max: 200 })
    .withMessage("Website cannot exceed 200 characters.")
    .bail()
    .custom((value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value))
    .withMessage("Website must be a valid URL starting with http:// or https://."),
  body("skills")
    .optional({ values: "null" })
    .custom((value) => typeof value === "string" || Array.isArray(value))
    .withMessage("Skills must be a comma-separated list or an array."),
  validate
];

const userIdValidators = [
  param("id").isMongoId().withMessage("Invalid user identifier."),
  validate
];

module.exports = { updateProfileValidators, userIdValidators };
