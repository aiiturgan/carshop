const HttpError = require('../utils/httpError');

exports.notFound = (req, res) =>
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, code: err.appCode });
  }
  // PostgreSQL error codes
  if (err.code === '23505') return res.status(409).json({ message: 'This record already exists' });
  if (err.code === '22P02' || err.code === '23514') return res.status(400).json({ message: 'Invalid data' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON' });

  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
};
