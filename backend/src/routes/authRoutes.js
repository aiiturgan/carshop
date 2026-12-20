const router = require('express').Router();
const { body, query } = require('express-validator');
const rateLimit = require('express-rate-limit');
const c = require('../controllers/authController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

// Slow down brute-force attempts on auth endpoints
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: Number(process.env.AUTH_RATE_LIMIT) || 30, standardHeaders: true, legacyHeaders: false,
  message: { message: 'Too many attempts, please try again in 15 minutes' },
});

const email = body('email').trim().toLowerCase().isEmail().withMessage('A valid e-mail is required');

router.post('/register', limiter, [
  body('full_name').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2-100 characters'),
  email,
  body('password').isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters'),
], validate, c.register);

router.get('/verify-email', [query('token').notEmpty().withMessage('Token is required')], validate, c.verifyEmail);
router.post('/resend-verification', limiter, [email], validate, c.resendVerification);

router.post('/login', limiter, [email, body('password').notEmpty().withMessage('Password is required')], validate, c.login);
router.post('/verify-otp', limiter, [
  body('pending_token').notEmpty().withMessage('Login session is missing'),
  body('code').trim().matches(/^\d{6}$/).withMessage('The code must be 6 digits'),
], validate, c.verifyOtp);

router.get('/me', protect, c.me);

// Two-factor authentication management (user must be logged in)
const code6 = body('code').trim().matches(/^\d{6}$/).withMessage('The code must be 6 digits');
router.post('/2fa/setup', protect, limiter, [body('method').isIn(['totp', 'email']).withMessage('Method must be totp or email')], validate, c.twofaSetup);
router.post('/2fa/enable', protect, limiter, [body('method').isIn(['totp', 'email']), code6], validate, c.twofaEnable);
router.post('/2fa/disable', protect, limiter, [body('password').notEmpty().withMessage('Password is required'),
  body('code').optional({ checkFalsy: true }).trim().matches(/^\d{6}$/).withMessage('The code must be 6 digits')], validate, c.twofaDisable);

module.exports = router;
