const { sendSuccess } = require('../utils/apiResponse');
const UserMgmtTaskService = require('../services/task/UserMgmtTaskService');

class UserMgmtController {
  static async listUsers(req, res) {
    const data = await UserMgmtTaskService.listUsers(req.query);
    return sendSuccess(res, 200, 'Daftar pengguna berhasil diambil', data);
  }

  static async createUser(req, res) {
    const user = await UserMgmtTaskService.createUser({
      adminId: req.user.id,
      payload: req.body,
    });
    return sendSuccess(res, 201, 'Pengguna berhasil dibuat', { user });
  }

  static async updateUser(req, res) {
    const user = await UserMgmtTaskService.updateUser({
      adminId: req.user.id,
      targetUserId: req.params.id,
      payload: req.body,
    });
    return sendSuccess(res, 200, 'Data pengguna berhasil diperbarui', { user });
  }

  static async softDeleteUser(req, res) {
    await UserMgmtTaskService.softDeleteUser({
      adminId: req.user.id,
      targetUserId: req.params.id,
    });
    return sendSuccess(res, 200, 'Akun pengguna berhasil dihapus', null);
  }

  static async validateMerchant(req, res) {
    const data = await UserMgmtTaskService.validateMerchant({
      adminId: req.user.id,
      merchantUserId: req.params.id,
      payload: req.body,
    });
    return sendSuccess(res, 200, 'Status validasi Merchant berhasil diperbarui', data);
  }
}

module.exports = UserMgmtController;
