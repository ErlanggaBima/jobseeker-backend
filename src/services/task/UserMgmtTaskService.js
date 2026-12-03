const bcrypt = require('bcryptjs');
const { withTransaction } = require('../../config/db');
const AppError = require('../../utils/AppError');
const ValidationUtility = require('../utility/ValidationUtility');
const NotificationUtility = require('../utility/NotificationUtility');
const AccountEntityService = require('../entity/AccountEntityService');
const TokenEntityService = require('../entity/TokenEntityService');
const CompanyProfileEntityService = require('../entity/CompanyProfileEntityService');
const SeekerProfileEntityService = require('../entity/SeekerProfileEntityService');

class UserMgmtTaskService {
  static async listUsers(query) {
    return AccountEntityService.listUsers({
      page: query.page,
      limit: query.limit,
      role: query.role,
      merchantStatus: query.merchantStatus,
      search: query.search,
    });
  }

  static async createUser({ adminId, payload }) {
    const data = ValidationUtility.validate(ValidationUtility.schemas.adminCreateUserSchema, payload);
    const existing = await AccountEntityService.findByEmail(data.email);
    if (existing) {
      throw new AppError('Email sudah digunakan oleh pengguna lain', 409);
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const merchantStatus =
      data.role === 'MERCHANT' ? data.merchantStatus || 'PENDING_VERIFICATION' : null;

    const user = await withTransaction(async (conn) => {
      const created = await AccountEntityService.createUser(
        {
          name: data.name,
          email: data.email,
          passwordHash,
          role: data.role,
          merchantStatus,
          emailVerifiedAt: new Date(),
          isActive: data.isActive,
        },
        conn
      );

      if (data.role === 'MERCHANT') {
        await CompanyProfileEntityService.createInitialProfile(
          created.id,
          data.companyName || data.name,
          conn
        );
      } else if (data.role === 'JOB_SEEKER') {
        await SeekerProfileEntityService.ensureProfile(created.id, conn);
      }

      await AccountEntityService.logActivity(
        {
          actorId: adminId,
          action: 'ADMIN_CREATE_USER',
          entityType: 'USER',
          entityId: created.id,
        },
        conn
      );

      return created;
    });

    return {
      ...user,
      is_active: Boolean(user.is_active),
    };
  }

  static async updateUser({ adminId, targetUserId, payload }) {
    const data = ValidationUtility.validate(ValidationUtility.schemas.adminUpdateUserSchema, payload);
    const existing = await AccountEntityService.findById(targetUserId);
    if (!existing) {
      throw new AppError('Pengguna tidak ditemukan', 404);
    }

    if (Number(adminId) === Number(targetUserId) && data.isActive === false) {
      throw new AppError('Tidak dapat menonaktifkan akun Anda sendiri', 400);
    }

    const updated = await withTransaction(async (conn) => {
      const nextRole = data.role || existing.role;
      let nextMerchantStatus = data.merchantStatus;
      if (nextRole !== 'MERCHANT') {
        nextMerchantStatus = null;
      } else if (nextMerchantStatus === undefined && !existing.merchant_status) {
        nextMerchantStatus = 'PENDING_VERIFICATION';
      }

      const result = await AccountEntityService.updateUser(
        targetUserId,
        {
          name: data.name,
          role: data.role,
          isActive: data.isActive,
          merchantStatus: nextMerchantStatus,
        },
        conn
      );

      if (data.isActive === false) {
        await TokenEntityService.revokeAllUserTokens(targetUserId, 'REFRESH', conn);
      }

      await AccountEntityService.logActivity(
        {
          actorId: adminId,
          action: 'ADMIN_UPDATE_USER',
          entityType: 'USER',
          entityId: Number(targetUserId),
        },
        conn
      );

      return result;
    });

    return {
      ...updated,
      is_active: Boolean(updated.is_active),
    };
  }

  static async softDeleteUser({ adminId, targetUserId }) {
    if (Number(adminId) === Number(targetUserId)) {
      throw new AppError('Tidak dapat menghapus akun Anda sendiri', 400);
    }

    await withTransaction(async (conn) => {
      await AccountEntityService.softDeleteUser(targetUserId, conn);
      await TokenEntityService.revokeAllUserTokens(targetUserId, 'REFRESH', conn);
      await AccountEntityService.logActivity(
        {
          actorId: adminId,
          action: 'ADMIN_DELETE_USER',
          entityType: 'USER',
          entityId: Number(targetUserId),
        },
        conn
      );
    });
  }

  static async validateMerchant({ adminId, merchantUserId, payload }) {
    const data = ValidationUtility.validate(
      ValidationUtility.schemas.merchantValidationSchema,
      payload
    );

    const merchantUser = await AccountEntityService.findById(merchantUserId);
    if (!merchantUser || merchantUser.role !== 'MERCHANT') {
      throw new AppError('Akun Merchant tidak ditemukan', 404);
    }

    const updatedUser = await withTransaction(async (conn) => {
      const user = await AccountEntityService.updateMerchantStatus(
        merchantUserId,
        data.status,
        conn
      );
      await CompanyProfileEntityService.updateVerificationNote(
        merchantUserId,
        data.verificationNote,
        conn
      );
      await AccountEntityService.logActivity(
        {
          actorId: adminId,
          action: data.status === 'VERIFIED' ? 'MERCHANT_VERIFIED' : 'MERCHANT_REJECTED',
          entityType: 'USER',
          entityId: Number(merchantUserId),
        },
        conn
      );
      return user;
    });

    const company = await CompanyProfileEntityService.getByUserId(merchantUserId);
    await NotificationUtility.sendMerchantValidationEmail({
      to: updatedUser.email,
      name: updatedUser.name,
      companyName: company?.company_name || updatedUser.name,
      status: data.status,
      note: data.verificationNote,
    });

    return {
      user: {
        ...updatedUser,
        is_active: Boolean(updatedUser.is_active),
      },
      company,
    };
  }
}

module.exports = UserMgmtTaskService;
