const mongoose = require("mongoose");
const multer = require("multer");
const { config } = require("../config/env");

function notFoundHandler(req, res) {
  res.status(404).json({ success: false, message: "Route not found." });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = 500;
  let message = "Something went wrong on the server. Please try again.";
  let errors;

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === "LIMIT_FILE_SIZE") {
      message = `Resume must be ${config.maxResumeSizeMb} MB or smaller.`;
    } else if (err.code === "LIMIT_UNEXPECTED_FILE") {
      message = "Upload a single resume file using the 'resume' field.";
    } else {
      message = "Resume upload failed. Please try again.";
    }
  } else if (err && err.statusCode) {
    statusCode = err.statusCode;
    message = err.message || message;
    errors = err.errors;
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    const list = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message
    }));
    errors = list;
    message = list[0]?.message || "Validation failed.";
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = "Invalid identifier.";
  } else if (err && err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    if (field === "email") {
      message = "An account with this email already exists.";
    } else if (field === "job" || field === "user") {
      message = "This record already exists.";
    } else {
      message = "Duplicate entry is not allowed.";
    }
  } else if (err && err.type === "entity.too.large") {
    statusCode = 413;
    message = "Request payload is too large.";
  } else if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
    message = "Invalid JSON payload.";
  } else if (err && err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid authentication token.";
  } else if (err && err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Your session has expired. Please log in again.";
  } else if (err && Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
    statusCode = err.status;
    message = statusCode === 413 ? "Request payload is too large." : "Invalid request.";
  }

  if (statusCode >= 500) {
    console.error("[server error]", err);
  }

  const body = { success: false, message };
  if (typeof err?.code === "string") body.code = err.code;
  if (errors && errors.length) body.errors = errors;

  res.status(statusCode).json(body);
}

module.exports = { notFoundHandler, errorHandler };
