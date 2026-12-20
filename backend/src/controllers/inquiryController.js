const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');

// POST /api/inquiries  { car_id?, message }
exports.create = asyncHandler(async (req, res) => {
  const { car_id, message } = req.body;
  if (car_id) {
    const car = await pool.query('SELECT 1 FROM cars WHERE id = $1', [car_id]);
    if (!car.rowCount) throw new HttpError(404, 'Car not found');
  }
  const { rows } = await pool.query(
    'INSERT INTO inquiries (user_id, car_id, message) VALUES ($1, $2, $3) RETURNING *',
    [req.user.id, car_id || null, message]);
  res.status(201).json(rows[0]);
});

// GET /api/inquiries/mine
exports.mine = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT i.*, c.brand, c.model FROM inquiries i LEFT JOIN cars c ON c.id = i.car_id
     WHERE i.user_id = $1 ORDER BY i.created_at DESC`, [req.user.id]);
  res.json(rows);
});

// PUT /api/inquiries/:id  { message }  - only the owner can edit
exports.update = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE inquiries SET message = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3 RETURNING *`,
    [req.body.message, req.params.id, req.user.id]);
  if (!rows[0]) throw new HttpError(404, 'Inquiry not found');
  res.json(rows[0]);
});

// DELETE /api/inquiries/:id  - only the owner can delete
exports.remove = asyncHandler(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM inquiries WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  if (!rowCount) throw new HttpError(404, 'Inquiry not found');
  res.json({ message: 'Inquiry deleted' });
});
