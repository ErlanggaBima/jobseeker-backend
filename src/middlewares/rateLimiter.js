const rateLimit = require('express-rate-limit');
const env = require('../config/env');

function createAuthRateLimiter({ windowMs = 15 * 60 * 1000, max = 30, message }) {
  return rateLimit({
    windowMs,
    max: env.NODE_ENV === 'test' ? 1000 : max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: message || 'Terlalu banyak percobaan. Silakan coba beberapa saat lagi.',
        data: null,
        errors: null,
      });
    },
  });
}

const loginLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Terlalu banyak percobaan login. Silakan tunggu 15 menit.',
});

const registerLimiter = createAuthRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 15,
  message: 'Terlalu banyak permintaan registrasi dari IP ini.',
});

const resendVerificationLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Batas pengiriman ulang verifikasi tercapai. Coba lagi nanti.',
});

const passwordResetLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Terlalu banyak permintaan reset password. Coba lagi nanti.',
});

module.exports = {
  loginLimiter,
  registerLimiter,
  resendVerificationLimiter,
  passwordResetLimiter,
};
