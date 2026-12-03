const { sendSuccess } = require('../utils/apiResponse');
const ApplicationTaskService = require('../services/task/ApplicationTaskService');

class ApplicationController {
  static async apply(req, res) {
    const application = await ApplicationTaskService.applyToVacancy({
      seekerId: req.user.id,
      vacancyId: req.params.id,
      payload: req.body,
    });
    return sendSuccess(res, 201, 'Lamaran berhasil dikirim', { application });
  }

  static async listMine(req, res) {
    const data = await ApplicationTaskService.listMyApplications(req.user.id);
    return sendSuccess(res, 200, 'Daftar lamaran Anda berhasil diambil', data);
  }

  static async listByVacancyForMerchant(req, res) {
    const data = await ApplicationTaskService.listVacancyApplicants({
      merchantUserId: req.user.id,
      vacancyId: req.params.id,
    });
    return sendSuccess(res, 200, 'Daftar pelamar lowongan berhasil diambil', data);
  }

  static async updateStatus(req, res) {
    const application = await ApplicationTaskService.updateApplicationStatus({
      merchantUserId: req.user.id,
      applicationId: req.params.id,
      payload: req.body,
    });
    return sendSuccess(res, 200, 'Status lamaran berhasil diperbarui', { application });
  }
}

module.exports = ApplicationController;
