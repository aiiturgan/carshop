const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/inquiryController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

router.use(protect);
router.post('/', [
  body('car_id').optional({ nullable: true, checkFalsy: true }).isInt({ min: 1 }).withMessage('Invalid car id'),
  body('message').trim().isLength({ min: 5, max: 2000 }).withMessage('Message must be 5-2000 characters'),
], validate, c.create);
router.get('/mine', c.mine);
const id = param('id').isInt({ min: 1 }).withMessage('Invalid inquiry id');
router.put('/:id', [id, body('message').trim().isLength({ min: 5, max: 2000 }).withMessage('Message must be 5-2000 characters')], validate, c.update);
router.delete('/:id', [id], validate, c.remove);

module.exports = router;
