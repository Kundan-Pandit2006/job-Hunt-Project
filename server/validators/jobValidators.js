const { body, param } = require("express-validator");
const { validate } = require("../middleware/validate");
const {
  JOB_CATEGORIES,
  JOB_STATUSES,
  JOB_EXPERIENCE_LEVELS,
  APPLICATION_STATUS_INPUTS
} = require("../constants");
const { isValidDeadlineString } = require("../utils/dates");

const skillsValidator = body("skills")
  .optional({ values: "null" })
  .custom((value) => typeof value === "string" || Array.isArray(value))
  .withMessage("Skills must be a comma-separated list or an array.");

const deadlineValidator = body("deadline")
  .optional({ values: "null" })
  .custom((value) => value === "" || isValidDeadlineString(value))
  .withMessage("Application deadline must be a valid date.");

const createJobValidators = [
  body("title")
    .exists({ checkFalsy: true })
    .withMessage("Job title is required.")
    .bail()
    .isString()
    .withMessage("Job title must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage("Job title must be between 2 and 120 characters."),
  body("companyName")
    .optional({ values: "null" })
    .isString()
    .withMessage("Company name must be text.")
    .bail()
    .trim()
    .isLength({ max: 120 })
    .withMessage("Company name cannot exceed 120 characters."),
  body("location")
    .exists({ checkFalsy: true })
    .withMessage("Location is required.")
    .bail()
    .isString()
    .withMessage("Location must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage("Location must be between 2 and 120 characters."),
  body("type")
    .exists({ checkFalsy: true })
    .withMessage("Job type is required.")
    .bail()
    .isString()
    .withMessage("Job type must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 40 })
    .withMessage("Job type must be between 2 and 40 characters."),
  body("category")
    .exists({ checkFalsy: true })
    .withMessage("Category is required.")
    .bail()
    .isIn(JOB_CATEGORIES)
    .withMessage("Please choose a valid job category."),
  body("experienceLevel")
    .optional({ values: "falsy" })
    .isIn(JOB_EXPERIENCE_LEVELS)
    .withMessage(`Experience level must be one of: ${JOB_EXPERIENCE_LEVELS.join(", ")}.`),
  body("salary")
    .optional({ values: "null" })
    .isString()
    .withMessage("Salary must be text.")
    .bail()
    .trim()
    .isLength({ max: 60 })
    .withMessage("Salary cannot exceed 60 characters."),
  body("description")
    .exists({ checkFalsy: true })
    .withMessage("Job description is required.")
    .bail()
    .isString()
    .withMessage("Description must be text.")
    .bail()
    .trim()
    .isLength({ min: 20, max: 5000 })
    .withMessage("Description must be between 20 and 5000 characters."),
  body("requirements")
    .exists({ checkFalsy: true })
    .withMessage("Requirements are required.")
    .bail()
    .isString()
    .withMessage("Requirements must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 3000 })
    .withMessage("Requirements must be between 2 and 3000 characters."),
  skillsValidator,
  deadlineValidator,
  body("status").optional().isIn(JOB_STATUSES).withMessage("Status must be Open or Closed."),
  validate
];

const updateJobValidators = [
  body("title")
    .optional()
    .isString()
    .withMessage("Job title must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage("Job title must be between 2 and 120 characters."),
  body("companyName")
    .optional()
    .isString()
    .withMessage("Company name must be text.")
    .bail()
    .trim()
    .isLength({ min: 1, max: 120 })
    .withMessage("Company name must be between 1 and 120 characters."),
  body("location")
    .optional()
    .isString()
    .withMessage("Location must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage("Location must be between 2 and 120 characters."),
  body("type")
    .optional()
    .isString()
    .withMessage("Job type must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 40 })
    .withMessage("Job type must be between 2 and 40 characters."),
  body("category").optional().isIn(JOB_CATEGORIES).withMessage("Please choose a valid job category."),
  body("experienceLevel")
    .optional({ values: "falsy" })
    .isIn(JOB_EXPERIENCE_LEVELS)
    .withMessage(`Experience level must be one of: ${JOB_EXPERIENCE_LEVELS.join(", ")}.`),
  body("salary")
    .optional({ values: "null" })
    .isString()
    .withMessage("Salary must be text.")
    .bail()
    .trim()
    .isLength({ max: 60 })
    .withMessage("Salary cannot exceed 60 characters."),
  body("description")
    .optional()
    .isString()
    .withMessage("Description must be text.")
    .bail()
    .trim()
    .isLength({ min: 20, max: 5000 })
    .withMessage("Description must be between 20 and 5000 characters."),
  body("requirements")
    .optional()
    .isString()
    .withMessage("Requirements must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 3000 })
    .withMessage("Requirements must be between 2 and 3000 characters."),
  skillsValidator,
  deadlineValidator,
  body("status").optional().isIn(JOB_STATUSES).withMessage("Status must be Open or Closed."),
  validate
];

const applyValidators = [
  param("id").isMongoId().withMessage("Invalid job identifier."),
  validate
];

const updateApplicationStatusValidators = [
  param("id").isMongoId().withMessage("Invalid application identifier."),
  body("status")
    .exists({ checkFalsy: true })
    .withMessage("Status is required.")
    .bail()
    .isIn(APPLICATION_STATUS_INPUTS)
    .withMessage(`Status must be one of: ${APPLICATION_STATUS_INPUTS.join(", ")}.`),
  body("note")
    .optional({ values: "null" })
    .isString()
    .withMessage("Note must be text.")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Note cannot exceed 500 characters."),
  validate
];

const jobIdParamValidators = [param("jobId").isMongoId().withMessage("Invalid job identifier."), validate];
const applicationIdParamValidators = [
  param("id").isMongoId().withMessage("Invalid application identifier."),
  validate
];
const jobIdParamOnlyValidators = [
  param("id").isMongoId().withMessage("Invalid job identifier."),
  validate
];

module.exports = {
  createJobValidators,
  updateJobValidators,
  applyValidators,
  updateApplicationStatusValidators,
  jobIdParamValidators,
  applicationIdParamValidators,
  jobIdParamOnlyValidators
};
