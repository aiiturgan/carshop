const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/stats
exports.stats = asyncHandler(async (req, res) => {
  const q = (sql) => pool.query(sql).then((r) => r.rows);
  const [[counts], topBrands, [value]] = await Promise.all([
    q(`SELECT (SELECT COUNT(*)::int FROM users) AS users, (SELECT COUNT(*)::int FROM cars) AS cars,
              (SELECT COUNT(*)::int FROM inquiries) AS inquiries, (SELECT COUNT(*)::int FROM favorites) AS favorites`),
    q('SELECT brand, COUNT(*)::int AS count FROM cars GROUP BY brand ORDER BY count DESC, brand LIMIT 5'),
    q('SELECT COALESCE(SUM(price),0) AS total, COALESCE(ROUND(AVG(price)),0) AS average FROM cars'),
  ]);
  res.json({ ...counts, inventoryValue: value.total, averagePrice: value.average, topBrands });
});

// GET /api/admin/users
exports.users = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, full_name, email, role, is_verified, created_at FROM users ORDER BY created_at DESC');
  res.json(rows);
});

// PATCH /api/admin/users/:id/role
exports.setRole = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.id) throw new HttpError(400, 'You cannot change your own role');
  const { rows } = await pool.query(
    `UPDATE users SET role = $1 WHERE id = $2 RETURNING id, full_name, email, role, is_verified, created_at`,
    [req.body.role, req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'User not found');
  res.json({ user: rows[0] });
});

// GET /api/admin/inquiries
exports.inquiries = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT i.id, i.message, i.created_at, u.full_name, u.email, c.id AS car_id, c.brand, c.model
     FROM inquiries i JOIN users u ON u.id = i.user_id LEFT JOIN cars c ON c.id = i.car_id
     ORDER BY i.created_at DESC`);
  res.json(rows);
});

// DELETE /api/admin/inquiries/:id
exports.deleteInquiry = asyncHandler(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM inquiries WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Inquiry not found');
  res.json({ message: 'Inquiry deleted' });
});
