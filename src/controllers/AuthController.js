const env = require('../config/env');
const { sendSuccess } = require('../utils/apiResponse');
const AuthTaskService = require('../services/task/AuthTaskService');

const REFRESH_COOKIE_NAME = 'cf_refresh_token';

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

class AuthController {
  static async register(req, res) {
    const result = await AuthTaskService.register(req.body);
    return sendSuccess(
      res,
      201,
      'Registrasi berhasil. Silakan periksa email Anda untuk tautan verifikasi.',
      result
    );
  }

  static async verifyEmail(req, res) {
    const result = await AuthTaskService.verifyEmail(req.body);
    return sendSuccess(res, 200, 'Email berhasil diverifikasi. Akun Anda telah aktif.', result);
  }

  static async resendVerification(req, res) {
    await AuthTaskService.resendVerification(req.body);
    return sendSuccess(
      res,
      202,
      'Jika email terdaftar dan belum diverifikasi, tautan baru telah dikirimkan.',
      null
    );
  }

  static async login(req, res) {
    const result = await AuthTaskService.login(req.body);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    return sendSuccess(res, 200, 'Login berhasil', {
      accessToken: result.accessToken,
      user: result.user,
    });
  }

  static async refresh(req, res) {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await AuthTaskService.refresh(refreshToken);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    return sendSuccess(res, 200, 'Token berhasil diperbarui', {
      accessToken: result.accessToken,
      user: result.user,
    });
  }

  static async logout(req, res) {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await AuthTaskService.logout(refreshToken);
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/api/v1/auth',
    });
    return sendSuccess(res, 200, 'Logout berhasil', null);
  }

  static async getMe(req, res) {
    const result = await AuthTaskService.getMe(req.user.id);
    return sendSuccess(res, 200, 'Profil pengguna berhasil diambil', result);
  }

  static async requestPasswordReset(req, res) {
    await AuthTaskService.requestPasswordReset(req.body);
    return sendSuccess(
      res,
      202,
      'Jika email terdaftar di sistem kami, instruksi reset password telah dikirimkan.',
      null
    );
  }

  static async confirmPasswordReset(req, res) {
    await AuthTaskService.confirmPasswordReset(req.body);
    return sendSuccess(res, 200, 'Password berhasil diperbarui. Silakan login kembali.', null);
  }
}

module.exports = AuthController;
