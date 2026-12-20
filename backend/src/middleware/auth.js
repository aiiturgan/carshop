// JWT middleware: protect = must be logged in, adminOnly = must be an admin.
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');

exports.protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Authentication required');

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
  if (payload.purpose !== 'access') throw new HttpError(401, 'Invalid token');

  // Load the user fresh so role changes and deleted accounts take effect immediately
  const { rows } = await pool.query(
    'SELECT id, full_name, email, role, is_verified, created_at, twofa_enabled, twofa_method FROM users WHERE id = $1',
    [payload.id]
  );
  if (!rows[0]) throw new HttpError(401, 'User no longer exists');
  req.user = rows[0];
  next();
});

exports.adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') return next(new HttpError(403, 'Admin access required'));
  next();
};
