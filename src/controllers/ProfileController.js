const { sendSuccess } = require('../utils/apiResponse');
const ProfileTaskService = require('../services/task/ProfileTaskService');

class ProfileController {
  static async getSeekerProfile(req, res) {
    const data = await ProfileTaskService.getSeekerProfile(req.user.id);
    return sendSuccess(res, 200, 'Profil Job Seeker berhasil diambil', data);
  }

  static async updateSeekerProfile(req, res) {
    const data = await ProfileTaskService.updateSeekerProfile(req.user.id, req.body);
    return sendSuccess(res, 200, 'Profil Job Seeker berhasil diperbarui', data);
  }

  static async uploadSeekerCv(req, res) {
    const data = await ProfileTaskService.uploadSeekerCv(req.user.id, req.file);
    return sendSuccess(res, 200, 'CV PDF berhasil diunggah', data);
  }

  static async downloadCv(req, res) {
    const { absPath, originalName } = await ProfileTaskService.getAuthorizedCvDownload({
      seekerId: req.params.seekerId,
      requester: req.user,
    });
    return res.download(absPath, originalName);
  }

  static async getCompanyProfile(req, res) {
    const company = await ProfileTaskService.getCompanyProfile(req.user.id);
    return sendSuccess(res, 200, 'Profil perusahaan berhasil diambil', { company });
  }

  static async updateCompanyProfile(req, res) {
    const company = await ProfileTaskService.updateCompanyProfile(req.user.id, req.body);
    return sendSuccess(res, 200, 'Profil perusahaan berhasil diperbarui', { company });
  }

  static async uploadCompanyLogo(req, res) {
    const company = await ProfileTaskService.uploadCompanyLogo(req.user.id, req.file);
    return sendSuccess(res, 200, 'Logo perusahaan berhasil diunggah', { company });
  }

  static async getPublicCompany(req, res) {
    const company = await ProfileTaskService.getPublicCompanyById(req.params.id);
    return sendSuccess(res, 200, 'Detail perusahaan berhasil diambil', { company });
  }
}

module.exports = ProfileController;
