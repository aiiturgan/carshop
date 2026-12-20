const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');

const SORTS = {
  price_asc: 'price ASC', price_desc: 'price DESC',
  year_asc: 'year ASC', year_desc: 'year DESC', newest: 'created_at DESC',
};
const num = (v) => (v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : null);

// GET /api/cars?search=&brand=&fuel_type=&transmission=&body_type=&minPrice=&maxPrice=&minYear=&maxYear=&sort=&page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const q = req.query;
  const where = [];
  const params = [];
  const add = (sql, value) => { params.push(value); where.push(sql.replace('?', `$${params.length}`)); };

  if (q.search) add(`(brand || ' ' || model) ILIKE ?`, `%${q.search}%`);
  if (q.brand) add('brand ILIKE ?', q.brand);
  if (q.fuel_type) add('fuel_type = ?', q.fuel_type);
  if (q.transmission) add('transmission = ?', q.transmission);
  if (q.body_type) add('body_type = ?', q.body_type);
  if (num(q.minPrice) !== null) add('price >= ?', num(q.minPrice));
  if (num(q.maxPrice) !== null) add('price <= ?', num(q.maxPrice));
  if (num(q.minYear) !== null) add('year >= ?', num(q.minYear));
  if (num(q.maxYear) !== null) add('year <= ?', num(q.maxYear));

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql = SORTS[q.sort] || SORTS.newest; // whitelist -> safe from SQL injection
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 12, 1), 100);
  const page = Math.max(parseInt(q.page, 10) || 1, 1);

  const total = (await pool.query(`SELECT COUNT(*)::int AS n FROM cars ${whereSql}`, params)).rows[0].n;
  const { rows } = await pool.query(
    `SELECT * FROM cars ${whereSql} ORDER BY ${orderSql}, id DESC LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
    params
  );
  res.json({ data: rows, total, page, pages: Math.ceil(total / limit) });
});

// GET /api/cars/brands  -> [{ brand, count }]
exports.brands = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT brand, COUNT(*)::int AS count FROM cars GROUP BY brand ORDER BY brand');
  res.json(rows);
});

// GET /api/cars/:id
exports.getOne = asyncHandler(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM cars WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Car not found');
  res.json(rows[0]);
});

const fields = (b) => [
  b.brand, b.model, b.year, b.price, b.mileage ?? 0, b.fuel_type, b.transmission,
  b.engine, b.body_type, b.description || '', b.image_url || '', b.gallery || [],
];

// POST /api/cars  (admin)
exports.create = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `INSERT INTO cars (brand, model, year, price, mileage, fuel_type, transmission, engine, body_type, description, image_url, gallery)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    fields(req.body)
  );
  res.status(201).json(rows[0]);
});

// PUT /api/cars/:id  (admin)
exports.update = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE cars SET brand=$1, model=$2, year=$3, price=$4, mileage=$5, fuel_type=$6, transmission=$7,
       engine=$8, body_type=$9, description=$10, image_url=$11, gallery=$12
     WHERE id=$13 RETURNING *`,
    [...fields(req.body), req.params.id]
  );
  if (!rows[0]) throw new HttpError(404, 'Car not found');
  res.json(rows[0]);
});

// DELETE /api/cars/:id  (admin)
exports.remove = asyncHandler(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM cars WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Car not found');
  res.json({ message: 'Car deleted' });
});
