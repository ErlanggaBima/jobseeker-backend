const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const AppError = require('../../utils/AppError');

class JwtAccessUtility {
  static signAccessToken(user) {
    return jwt.sign(
      {
        sub: user.id,
        role: user.role,
        merchant_status: user.merchant_status || null,
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
    );
  }

  static signRefreshToken(user) {
    return jwt.sign(
      {
        sub: user.id,
        jti: crypto.randomUUID(),
      },
      env.JWT_REFRESH_SECRET,
      { expiresIn: env.JWT_REFRESH_EXPIRES_IN }
    );
  }

  static verifyAccessToken(token) {
    try {
      return jwt.verify(token, env.JWT_ACCESS_SECRET);
    } catch {
      throw new AppError('Access token tidak valid atau sudah kedaluwarsa', 401);
    }
  }

  static verifyRefreshToken(token) {
    try {
      return jwt.verify(token, env.JWT_REFRESH_SECRET);
    } catch {
      throw new AppError('Refresh token tidak valid atau sudah kedaluwarsa', 401);
    }
  }

  static generateOpaqueToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  static hashToken(rawToken) {
    return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
  }
}

module.exports = JwtAccessUtility;
