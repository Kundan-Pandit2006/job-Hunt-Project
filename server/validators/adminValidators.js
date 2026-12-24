const { body, param } = require("express-validator");
const { validate } = require("../middleware/validate");
const { REPORT_STATUSES } = require("../constants");

const adminUserIdValidators = [
  param("id").isMongoId().withMessage("Invalid user identifier."),
  validate
];

const adminJobIdValidators = [
  param("id").isMongoId().withMessage("Invalid job identifier."),
  validate
];

const adminApplicationIdValidators = [
  param("id").isMongoId().withMessage("Invalid application identifier."),
  validate
];

const adminReportIdValidators = [
  param("id").isMongoId().withMessage("Invalid report identifier."),
  validate
];

const blockUserValidators = [
  param("id").isMongoId().withMessage("Invalid user identifier."),
  body("blocked")
    .exists({ values: "null" })
    .withMessage("Blocked flag is required.")
    .bail()
    .isBoolean()
    .withMessage("Blocked flag must be true or false."),
  validate
];

const moderateJobValidators = [
  param("id").isMongoId().withMessage("Invalid job identifier."),
  body("flagged")
    .optional()
    .isBoolean()
    .withMessage("Flagged must be true or false."),
  body("featured")
    .optional()
    .isBoolean()
    .withMessage("Featured must be true or false."),
  body().custom((value) => {
    if (value.flagged === undefined && value.featured === undefined) {
      throw new Error("Provide flagged or featured to update.");
    }
    return true;
  }),
  validate
];

const reportCreateValidators = [
  param("id").isMongoId().withMessage("Invalid job identifier."),
  body("reason")
    .exists({ checkFalsy: true })
    .withMessage("Please describe why you are reporting this job.")
    .bail()
    .isString()
    .withMessage("Reason must be text.")
    .bail()
    .trim()
    .isLength({ min: 5, max: 500 })
    .withMessage("Reason must be between 5 and 500 characters."),
  validate
];

const reportUpdateValidators = [
  param("id").isMongoId().withMessage("Invalid report identifier."),
  body("status")
    .exists({ checkFalsy: true })
    .withMessage("Status is required.")
    .bail()
    .isIn(["Resolved", "Dismissed"])
    .withMessage(`Status must be one of: Resolved, Dismissed.`),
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

module.exports = {
  adminUserIdValidators,
  adminJobIdValidators,
  adminApplicationIdValidators,
  adminReportIdValidators,
  blockUserValidators,
  moderateJobValidators,
  reportCreateValidators,
  reportUpdateValidators,
  REPORT_STATUSES
};
