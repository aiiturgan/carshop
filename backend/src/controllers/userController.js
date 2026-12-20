const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');

// A user may touch only their own account; admins may touch any account.
function assertSelfOrAdmin(req) {
  const id = Number(req.params.id);
  if (req.user.id !== id && req.user.role !== 'admin') throw new HttpError(403, 'You can only access your own account');
  return id;
}

// GET /api/users/:id
exports.getUser = asyncHandler(async (req, res) => {
  const id = assertSelfOrAdmin(req);
  const { rows } = await pool.query(
    'SELECT id, full_name, email, role, is_verified, created_at, twofa_enabled, twofa_method FROM users WHERE id = $1', [id]);
  if (!rows[0]) throw new HttpError(404, 'User not found');
  res.json({ user: rows[0] });
});

// PUT /api/users/:id   (full_name, and optionally a new password)
exports.updateUser = asyncHandler(async (req, res) => {
  const id = assertSelfOrAdmin(req);
  const { full_name, password, current_password } = req.body;
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  const user = rows[0];
  if (!user) throw new HttpError(404, 'User not found');

  let password_hash = user.password_hash;
  if (password) {
    // Users must prove they know the old password; admins resetting someone else do not need to
    if (req.user.id === id && !(current_password && (await bcrypt.compare(current_password, user.password_hash)))) {
      throw new HttpError(400, 'Current password is incorrect');
    }
    password_hash = await bcrypt.hash(password, 12);
  }
  const result = await pool.query(
    `UPDATE users SET full_name = COALESCE($1, full_name), password_hash = $2 WHERE id = $3
     RETURNING id, full_name, email, role, is_verified, created_at, twofa_enabled, twofa_method`,
    [full_name || null, password_hash, id]
  );
  res.json({ user: result.rows[0] });
});

// DELETE /api/users/:id
exports.deleteUser = asyncHandler(async (req, res) => {
  const id = assertSelfOrAdmin(req);
  const { rows } = await pool.query('SELECT role FROM users WHERE id = $1', [id]);
  if (!rows[0]) throw new HttpError(404, 'User not found');
  if (rows[0].role === 'admin') {
    const { rows: c } = await pool.query(`SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin'`);
    if (c[0].n <= 1) throw new HttpError(400, 'You cannot delete the last administrator');
  }
  await pool.query('DELETE FROM users WHERE id = $1', [id]); // favorites, inquiries, otp are removed by ON DELETE CASCADE
  res.json({ message: 'Account deleted' });
});
