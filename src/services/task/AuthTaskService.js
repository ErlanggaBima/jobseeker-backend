const bcrypt = require('bcryptjs');
const { withTransaction } = require('../../config/db');
const AppError = require('../../utils/AppError');
const ValidationUtility = require('../utility/ValidationUtility');
const JwtAccessUtility = require('../utility/JwtAccessUtility');
const NotificationUtility = require('../utility/NotificationUtility');
const AccountEntityService = require('../entity/AccountEntityService');
const TokenEntityService = require('../entity/TokenEntityService');
const CompanyProfileEntityService = require('../entity/CompanyProfileEntityService');
const SeekerProfileEntityService = require('../entity/SeekerProfileEntityService');

const EMAIL_VERIFY_TTL_HOURS = 24;
const PASSWORD_RESET_TTL_MINUTES = 45;
const REFRESH_TTL_DAYS = 7;

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    email_verified_at: user.email_verified_at,
    merchant_status: user.merchant_status,
    is_active: Boolean(user.is_active),
  };
}

class AuthTaskService {
  static async register(payload) {
    const data = ValidationUtility.validate(ValidationUtility.schemas.registerSchema, payload);
    const existing = await AccountEntityService.findByEmail(data.email);
    if (existing) {
      throw new AppError('Email sudah terdaftar. Silakan gunakan email lain atau login.', 409);
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const rawVerifyToken = JwtAccessUtility.generateOpaqueToken();
    const tokenHash = JwtAccessUtility.hashToken(rawVerifyToken);
    const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_HOURS * 60 * 60 * 1000);

    const createdUser = await withTransaction(async (conn) => {
      const merchantStatus = data.role === 'MERCHANT' ? 'PENDING_VERIFICATION' : null;
      const user = await AccountEntityService.createUser(
        {
          name: data.name,
          email: data.email,
          passwordHash,
          role: data.role,
          merchantStatus,
          emailVerifiedAt: null,
          isActive: true,
        },
        conn
      );

      if (data.role === 'MERCHANT') {
        await CompanyProfileEntityService.createInitialProfile(user.id, data.companyName.trim(), conn);
      } else {
        await SeekerProfileEntityService.ensureProfile(user.id, conn);
      }

      await TokenEntityService.createToken(
        {
          userId: user.id,
          tokenType: 'EMAIL_VERIFY',
          tokenHash,
          expiresAt,
        },
        conn
      );

      await AccountEntityService.logActivity(
        {
          actorId: user.id,
          action: 'USER_REGISTERED',
          entityType: 'USER',
          entityId: user.id,
        },
        conn
      );

      return user;
    });

    await NotificationUtility.sendVerificationEmail({
      to: createdUser.email,
      name: createdUser.name,
      token: rawVerifyToken,
    });

    return {
      user: sanitizeUser(createdUser),
    };
  }

  static async verifyEmail(payload) {
    const { token } = ValidationUtility.validate(ValidationUtility.schemas.verifyEmailSchema, payload);
    const tokenHash = JwtAccessUtility.hashToken(token);
    const tokenRow = await TokenEntityService.findTokenAnyState({
      tokenHash,
      tokenType: 'EMAIL_VERIFY',
    });

    if (!tokenRow) {
      throw new AppError('Token verifikasi email tidak valid', 400);
    }

    if (tokenRow.used_at || tokenRow.revoked_at || new Date(tokenRow.expires_at) <= new Date()) {
      throw new AppError('Token verifikasi email sudah digunakan atau kedaluwarsa', 410);
    }

    const verifiedUser = await withTransaction(async (conn) => {
      await TokenEntityService.markTokenUsed(tokenRow.id, conn);
      const user = await AccountEntityService.markEmailVerified(tokenRow.user_id, conn);
      await AccountEntityService.logActivity(
        {
          actorId: user.id,
          action: 'EMAIL_VERIFIED',
          entityType: 'USER',
          entityId: user.id,
        },
        conn
      );
      return user;
    });

    return {
      user: sanitizeUser(verifiedUser),
    };
  }

  static async resendVerification(payload) {
    const { email } = ValidationUtility.validate(
      ValidationUtility.schemas.resendVerificationSchema,
      payload
    );
    const user = await AccountEntityService.findByEmail(email);

    if (user && !user.email_verified_at && user.is_active) {
      const rawVerifyToken = JwtAccessUtility.generateOpaqueToken();
      const tokenHash = JwtAccessUtility.hashToken(rawVerifyToken);
      const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_HOURS * 60 * 60 * 1000);

      await withTransaction(async (conn) => {
        await TokenEntityService.revokeAllUserTokens(user.id, 'EMAIL_VERIFY', conn);
        await TokenEntityService.createToken(
          {
            userId: user.id,
            tokenType: 'EMAIL_VERIFY',
            tokenHash,
            expiresAt,
          },
          conn
        );
      });

      await NotificationUtility.sendVerificationEmail({
        to: user.email,
        name: user.name,
        token: rawVerifyToken,
      });
    }

    return null;
  }

  static async login(payload) {
    const { email, password } = ValidationUtility.validate(
      ValidationUtility.schemas.loginSchema,
      payload
    );

    const user = await AccountEntityService.findByEmail(email);
    if (!user) {
      throw new AppError('Email atau password yang Anda masukkan salah', 401);
    }

    const passwordValid = await bcrypt.compare(password, user.password_hash);
    if (!passwordValid) {
      throw new AppError('Email atau password yang Anda masukkan salah', 401);
    }

    if (!user.is_active) {
      throw new AppError('Akun Anda sedang dinonaktifkan oleh administrator', 403);
    }

    if (!user.email_verified_at) {
      throw new AppError('Email belum diverifikasi. Silakan cek kotak masuk email Anda.', 403);
    }

    const accessToken = JwtAccessUtility.signAccessToken(user);
    const refreshToken = JwtAccessUtility.signRefreshToken(user);
    const refreshHash = JwtAccessUtility.hashToken(refreshToken);
    const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    await TokenEntityService.createToken({
      userId: user.id,
      tokenType: 'REFRESH',
      tokenHash: refreshHash,
      expiresAt: refreshExpiresAt,
    });

    return {
      accessToken,
      refreshToken,
      user: sanitizeUser(user),
    };
  }

  static async refresh(refreshToken) {
    if (!refreshToken) {
      throw new AppError('Refresh token tidak ditemukan', 401);
    }

    const decoded = JwtAccessUtility.verifyRefreshToken(refreshToken);
    const tokenHash = JwtAccessUtility.hashToken(refreshToken);
    const storedToken = await TokenEntityService.findValidToken({
      tokenHash,
      tokenType: 'REFRESH',
    });

    if (!storedToken || storedToken.user_id !== decoded.sub) {
      throw new AppError('Sesi refresh token tidak valid atau telah dicabut', 401);
    }

    const user = await AccountEntityService.findActiveById(storedToken.user_id);
    if (!user) {
      throw new AppError('Akun tidak aktif atau tidak ditemukan', 401);
    }

    const newAccessToken = JwtAccessUtility.signAccessToken(user);
    const newRefreshToken = JwtAccessUtility.signRefreshToken(user);
    const newRefreshHash = JwtAccessUtility.hashToken(newRefreshToken);
    const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    await withTransaction(async (conn) => {
      await TokenEntityService.revokeToken(storedToken.id, conn);
      await TokenEntityService.createToken(
        {
          userId: user.id,
          tokenType: 'REFRESH',
          tokenHash: newRefreshHash,
          expiresAt: refreshExpiresAt,
        },
        conn
      );
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: sanitizeUser(user),
    };
  }

  static async logout(refreshToken) {
    if (!refreshToken) return;
    const tokenHash = JwtAccessUtility.hashToken(refreshToken);
    const storedToken = await TokenEntityService.findTokenAnyState({
      tokenHash,
      tokenType: 'REFRESH',
    });
    if (storedToken && !storedToken.revoked_at) {
      await TokenEntityService.revokeToken(storedToken.id);
    }
  }

  static async getMe(userId) {
    const user = await AccountEntityService.findActiveById(userId);
    if (!user) {
      throw new AppError('Pengguna tidak ditemukan', 401);
    }

    let company = null;
    if (user.role === 'MERCHANT') {
      company = await CompanyProfileEntityService.getByUserId(user.id);
    }

    return {
      user: sanitizeUser(user),
      company,
    };
  }

  static async requestPasswordReset(payload) {
    const { email } = ValidationUtility.validate(
      ValidationUtility.schemas.passwordResetRequestSchema,
      payload
    );

    const user = await AccountEntityService.findByEmail(email);
    if (user && user.is_active) {
      const rawResetToken = JwtAccessUtility.generateOpaqueToken();
      const tokenHash = JwtAccessUtility.hashToken(rawResetToken);
      const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000);

      await withTransaction(async (conn) => {
        await TokenEntityService.revokeAllUserTokens(user.id, 'PASSWORD_RESET', conn);
        await TokenEntityService.createToken(
          {
            userId: user.id,
            tokenType: 'PASSWORD_RESET',
            tokenHash,
            expiresAt,
          },
          conn
        );
      });

      await NotificationUtility.sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        token: rawResetToken,
      });
    }

    return null;
  }

  static async confirmPasswordReset(payload) {
    const { token, newPassword } = ValidationUtility.validate(
      ValidationUtility.schemas.passwordResetConfirmSchema,
      payload
    );

    const tokenHash = JwtAccessUtility.hashToken(token);
    const tokenRow = await TokenEntityService.findTokenAnyState({
      tokenHash,
      tokenType: 'PASSWORD_RESET',
    });

    if (!tokenRow) {
      throw new AppError('Token reset password tidak valid', 400);
    }

    if (tokenRow.used_at || tokenRow.revoked_at || new Date(tokenRow.expires_at) <= new Date()) {
      throw new AppError('Token reset password sudah digunakan atau kedaluwarsa', 410);
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    await withTransaction(async (conn) => {
      await AccountEntityService.updatePassword(tokenRow.user_id, newPasswordHash, conn);
      await TokenEntityService.markTokenUsed(tokenRow.id, conn);
      await TokenEntityService.revokeAllUserTokens(tokenRow.user_id, 'REFRESH', conn);
      await AccountEntityService.logActivity(
        {
          actorId: tokenRow.user_id,
          action: 'PASSWORD_RESET_COMPLETED',
          entityType: 'USER',
          entityId: tokenRow.user_id,
        },
        conn
      );
    });

    return null;
  }
}

module.exports = AuthTaskService;
