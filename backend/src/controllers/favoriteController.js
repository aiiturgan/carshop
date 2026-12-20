const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/favorites -> the logged-in user's favorite cars
exports.list = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.* FROM favorites f JOIN cars c ON c.id = f.car_id
     WHERE f.user_id = $1 ORDER BY f.id DESC`, [req.user.id]);
  res.json(rows);
});

// POST /api/favorites/:carId
exports.add = asyncHandler(async (req, res) => {
  const car = await pool.query('SELECT 1 FROM cars WHERE id = $1', [req.params.carId]);
  if (!car.rowCount) throw new HttpError(404, 'Car not found');
  await pool.query(
    'INSERT INTO favorites (user_id, car_id) VALUES ($1, $2) ON CONFLICT (user_id, car_id) DO NOTHING',
    [req.user.id, req.params.carId]);
  res.status(201).json({ message: 'Added to favorites' });
});

// DELETE /api/favorites/:carId
exports.remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM favorites WHERE user_id = $1 AND car_id = $2', [req.user.id, req.params.carId]);
  res.json({ message: 'Removed from favorites' });
});
