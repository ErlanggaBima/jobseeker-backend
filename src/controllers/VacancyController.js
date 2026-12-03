const { sendSuccess } = require('../utils/apiResponse');
const VacancyTaskService = require('../services/task/VacancyTaskService');

class VacancyController {
  static async listPublic(req, res) {
    const data = await VacancyTaskService.listPublic(req.query, req.user || null);
    return sendSuccess(res, 200, 'Daftar lowongan dipublikasikan berhasil diambil', data);
  }

  static async getDetail(req, res) {
    const vacancy = await VacancyTaskService.getDetail(req.params.id, req.user || null);
    return sendSuccess(res, 200, 'Detail lowongan berhasil diambil', { vacancy });
  }

  static async listMerchant(req, res) {
    const data = await VacancyTaskService.listMerchantVacancies(req.user.id, req.query);
    return sendSuccess(res, 200, 'Daftar lowongan Merchant berhasil diambil', data);
  }

  static async createMerchant(req, res) {
    const vacancy = await VacancyTaskService.createMerchantVacancy(req.user.id, req.body);
    return sendSuccess(
      res,
      201,
      'Lowongan berhasil dibuat dan menunggu persetujuan Super Admin',
      { vacancy }
    );
  }

  static async updateMerchant(req, res) {
    const vacancy = await VacancyTaskService.updateMerchantVacancy({
      userId: req.user.id,
      vacancyId: req.params.id,
      payload: req.body,
    });
    return sendSuccess(res, 200, 'Lowongan berhasil diperbarui', { vacancy });
  }

  static async deleteMerchant(req, res) {
    await VacancyTaskService.deleteMerchantVacancy({
      userId: req.user.id,
      vacancyId: req.params.id,
    });
    return sendSuccess(res, 200, 'Lowongan berhasil dihapus', null);
  }

  static async listAdmin(req, res) {
    const data = await VacancyTaskService.listAdminVacancies(req.query);
    return sendSuccess(res, 200, 'Daftar moderasi lowongan berhasil diambil', data);
  }

  static async reviewAdmin(req, res) {
    const vacancy = await VacancyTaskService.reviewVacancy({
      adminId: req.user.id,
      vacancyId: req.params.id,
      payload: req.body,
    });
    return sendSuccess(res, 200, 'Hasil moderasi lowongan berhasil disimpan', { vacancy });
  }

  static async listSaved(req, res) {
    const items = await VacancyTaskService.listSavedVacancies(req.user.id);
    return sendSuccess(res, 200, 'Daftar lowongan tersimpan berhasil diambil', { items });
  }

  static async bookmark(req, res) {
    await VacancyTaskService.bookmarkVacancy(req.user.id, req.params.id);
    return sendSuccess(res, 201, 'Lowongan berhasil disimpan ke bookmark', null);
  }

  static async unbookmark(req, res) {
    await VacancyTaskService.unbookmarkVacancy(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Bookmark lowongan berhasil dihapus', null);
  }
}

module.exports = VacancyController;
