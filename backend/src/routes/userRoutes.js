const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/userController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

const id = param('id').isInt({ min: 1 }).withMessage('Invalid user id');

router.use(protect);
router.get('/:id', [id], validate, c.getUser);
router.put('/:id', [
  id,
  body('full_name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2-100 characters'),
  body('password').optional({ checkFalsy: true }).isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters'),
], validate, c.updateUser);
router.delete('/:id', [id], validate, c.deleteUser);

module.exports = router;
