const AppError = require('../../utils/AppError');
const StatisticsUtility = require('../utility/StatisticsUtility');
const AccountEntityService = require('../entity/AccountEntityService');
const CompanyProfileEntityService = require('../entity/CompanyProfileEntityService');

class DashboardTaskService {
  static async getAdminDashboard(query) {
    const [stats, recentActivities] = await Promise.all([
      StatisticsUtility.getAdminStatistics(),
      AccountEntityService.listActivities({
        page: query.page || 1,
        limit: query.limit || 8,
      }),
    ]);

    return {
      ...stats,
      recentActivities,
    };
  }

  static async getMerchantDashboard(userId) {
    const company = await CompanyProfileEntityService.getByUserId(userId);
    if (!company) {
      throw new AppError('Profil perusahaan tidak ditemukan', 404);
    }

    const stats = await StatisticsUtility.getMerchantStatistics(company.id);
    return {
      company,
      ...stats,
    };
  }
}

module.exports = DashboardTaskService;
