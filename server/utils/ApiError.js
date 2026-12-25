class ApiError extends Error {
  constructor(statusCode, message, errors, code) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message, errors) {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message = "Please log in to continue.") {
    return new ApiError(401, message);
  }

  static forbidden(message = "You do not have permission to perform this action.", code) {
    return new ApiError(403, message, undefined, code);
  }

  static notFound(message = "Resource not found.") {
    return new ApiError(404, message);
  }

  static conflict(message) {
    return new ApiError(409, message);
  }

  static unprocessable(message = "Validation failed.", errors) {
    return new ApiError(422, message, errors);
  }
}

module.exports = ApiError;
