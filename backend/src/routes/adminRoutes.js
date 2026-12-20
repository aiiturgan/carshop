const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/adminController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/auth');

const id = param('id').isInt({ min: 1 }).withMessage('Invalid id');

router.use(protect, adminOnly);
router.get('/stats', c.stats);
router.get('/users', c.users);
router.patch('/users/:id/role', [id, body('role').isIn(['user', 'admin']).withMessage('Role must be user or admin')], validate, c.setRole);
router.get('/inquiries', c.inquiries);
router.delete('/inquiries/:id', [id], validate, c.deleteInquiry);

module.exports = router;
