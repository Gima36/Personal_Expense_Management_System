export default class AppError extends Error {
  constructor(message, status = 400, fields) {
    super(message);
    this.status = status;
    if (fields) this.fields = fields;
  }
}

/** Wraps an async route handler so thrown errors reach the error middleware. */
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
