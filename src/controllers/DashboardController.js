const { sendSuccess } = require('../utils/apiResponse');
const DashboardTaskService = require('../services/task/DashboardTaskService');

class DashboardController {
  static async getAdmin(req, res) {
    const data = await DashboardTaskService.getAdminDashboard(req.query);
    return sendSuccess(res, 200, 'Statistik dashboard Super Admin berhasil diambil', data);
  }

  static async getMerchant(req, res) {
    const data = await DashboardTaskService.getMerchantDashboard(req.user.id);
    return sendSuccess(res, 200, 'Statistik dashboard Merchant berhasil diambil', data);
  }
}

module.exports = DashboardController;
