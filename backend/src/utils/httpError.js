// An error with an HTTP status. The error handler turns it into a JSON response.
class HttpError extends Error {
  constructor(status, message, appCode) {
    super(message);
    this.status = status;
    this.appCode = appCode; // optional machine-readable code, e.g. NOT_VERIFIED
  }
}
module.exports = HttpError;
