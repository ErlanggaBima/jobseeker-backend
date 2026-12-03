const express = require('express');
const AuthController = require('../controllers/AuthController');
const jwtAuth = require('../middlewares/jwtAuth');
const {
  loginLimiter,
  registerLimiter,
  resendVerificationLimiter,
  passwordResetLimiter,
} = require('../middlewares/rateLimiter');

const router = express.Router();

router.post('/auth/register', registerLimiter, AuthController.register);
router.post('/auth/verify-email', AuthController.verifyEmail);
router.post('/auth/resend-verification', resendVerificationLimiter, AuthController.resendVerification);
router.post('/auth/login', loginLimiter, AuthController.login);
router.post('/auth/refresh', AuthController.refresh);
router.post('/auth/logout', jwtAuth, AuthController.logout);
router.get('/auth/me', jwtAuth, AuthController.getMe);

router.post('/password-resets', passwordResetLimiter, AuthController.requestPasswordReset);
router.post('/password-resets/confirm', AuthController.confirmPasswordReset);

module.exports = router;
