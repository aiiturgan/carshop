const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/carController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/auth');

const FUEL = ['Petrol', 'Diesel', 'Hybrid', 'Electric'];
const TRANSMISSION = ['Automatic', 'Manual'];
const BODY = ['Sedan', 'SUV', 'Coupe', 'Hatchback', 'Wagon', 'Convertible', 'Pickup'];
const maxYear = new Date().getFullYear() + 1;

const carRules = [
  body('brand').trim().isLength({ min: 1, max: 50 }).withMessage('Brand is required'),
  body('model').trim().isLength({ min: 1, max: 80 }).withMessage('Model is required'),
  body('year').isInt({ min: 1950, max: maxYear }).withMessage(`Year must be between 1950 and ${maxYear}`),
  body('price').isFloat({ gt: 0 }).withMessage('Price must be greater than 0'),
  body('mileage').optional().isInt({ min: 0 }).withMessage('Mileage must be 0 or more'),
  body('fuel_type').isIn(FUEL).withMessage(`Fuel type must be one of: ${FUEL.join(', ')}`),
  body('transmission').isIn(TRANSMISSION).withMessage(`Transmission must be one of: ${TRANSMISSION.join(', ')}`),
  body('engine').trim().isLength({ min: 1, max: 120 }).withMessage('Engine is required'),
  body('body_type').isIn(BODY).withMessage(`Body type must be one of: ${BODY.join(', ')}`),
  body('description').optional().isString().isLength({ max: 5000 }),
  body('image_url').optional({ checkFalsy: true }).isURL().withMessage('Image URL must be a valid URL'),
  body('gallery').optional().isArray({ max: 12 }).withMessage('Gallery must be a list of up to 12 URLs'),
  body('gallery.*').isURL().withMessage('Every gallery item must be a valid URL'),
];
const id = param('id').isInt({ min: 1 }).withMessage('Invalid car id');

// Public
router.get('/', c.list);
router.get('/brands', c.brands);
router.get('/:id', [id], validate, c.getOne);

// Admin only
router.post('/', protect, adminOnly, carRules, validate, c.create);
router.put('/:id', protect, adminOnly, [id, ...carRules], validate, c.update);
router.delete('/:id', protect, adminOnly, [id], validate, c.remove);

module.exports = router;
