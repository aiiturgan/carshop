const router = require('express').Router();
const { param } = require('express-validator');
const c = require('../controllers/favoriteController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

const carId = param('carId').isInt({ min: 1 }).withMessage('Invalid car id');

router.use(protect);
router.get('/', c.list);
router.post('/:carId', [carId], validate, c.add);
router.delete('/:carId', [carId], validate, c.remove);

module.exports = router;
