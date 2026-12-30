/**
 * Expected, client-safe failures. `message` and `details` are sent to the
 * client, so never put internals in them; attach those as `cause`.
 */
export class AppError extends Error {
  constructor(code, message, { status = 500, details, retryAfter, cause } = {}) {
    super(message, { cause });
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
    /** Seconds. Sent as the Retry-After header. */
    this.retryAfter = retryAfter;
  }
}

const define = (code, status, fallback) =>
  function create(message = fallback, options = {}) {
    return new AppError(code, message, { ...options, status });
  };

export const badRequest = define("BAD_REQUEST", 400, "The request could not be read.");
export const unauthenticated = define("UNAUTHENTICATED", 401, "Sign in to continue.");
export const forbidden = define("FORBIDDEN", 403, "You do not have access to this.");
export const notFoundError = define("NOT_FOUND", 404, "Not found.");
export const conflict = define("CONFLICT", 409, "This was changed elsewhere. Refresh and try again.");
export const payloadTooLarge = define("PAYLOAD_TOO_LARGE", 413, "The request is too large.");
export const unsupportedMediaType = define("UNSUPPORTED_MEDIA_TYPE", 415, "Send the request as JSON.");
export const validationError = define("VALIDATION_ERROR", 422, "Some fields need attention.");
export const tooManyRequests = define(
  "TOO_MANY_REQUESTS",
  429,
  "Too many attempts. Wait a while, then try again.",
);
export const serviceUnavailable = define(
  "SERVICE_UNAVAILABLE",
  503,
  "Temporarily unavailable. Try again shortly.",
);
