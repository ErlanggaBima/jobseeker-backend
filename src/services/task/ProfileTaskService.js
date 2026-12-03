const fs = require('fs');
const AppError = require('../../utils/AppError');
const ValidationUtility = require('../utility/ValidationUtility');
const FileStorageUtility = require('../utility/FileStorageUtility');
const SeekerProfileEntityService = require('../entity/SeekerProfileEntityService');
const CompanyProfileEntityService = require('../entity/CompanyProfileEntityService');
const ApplicationEntityService = require('../entity/ApplicationEntityService');

class ProfileTaskService {
  static async getSeekerProfile(userId) {
    return SeekerProfileEntityService.getByUserId(userId);
  }

  static async updateSeekerProfile(userId, payload) {
    const data = ValidationUtility.validate(ValidationUtility.schemas.seekerProfileSchema, payload);
    return SeekerProfileEntityService.upsertProfile(userId, data);
  }

  static async uploadSeekerCv(userId, file) {
    const saved = FileStorageUtility.saveCvFile(file);
    const { oldPath, profile } = await SeekerProfileEntityService.updateCvFile(userId, {
      cvFilePath: saved.filePath,
      cvOriginalName: saved.originalName,
    });
    if (oldPath && oldPath !== saved.filePath) {
      FileStorageUtility.deleteFileIfExists(oldPath);
    }
    return profile;
  }

  static async getAuthorizedCvDownload({ seekerId, requester }) {
    const targetId = Number(seekerId);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      throw new AppError('ID pelamar tidak valid', 400);
    }

    if (requester.role === 'JOB_SEEKER' && Number(requester.id) !== targetId) {
      throw new AppError('Anda tidak diizinkan mengakses CV pelamar lain', 403);
    }

    if (requester.role === 'MERCHANT') {
      const company = await CompanyProfileEntityService.getByUserId(requester.id);
      if (!company) {
        throw new AppError('Profil perusahaan tidak ditemukan', 403);
      }
      const hasApplied = await ApplicationEntityService.hasSeekerAppliedToCompany(
        targetId,
        company.id
      );
      if (!hasApplied) {
        throw new AppError('Anda hanya dapat melihat CV kandidat yang melamar ke perusahaan Anda', 403);
      }
    }

    const seekerData = await SeekerProfileEntityService.getByUserId(targetId);
    if (!seekerData.profile.cvFilePath) {
      throw new AppError('Kandidat belum mengunggah file CV', 404);
    }

    const absPath = FileStorageUtility.resolveAbsoluteUploadPath(seekerData.profile.cvFilePath);
    if (!absPath || !fs.existsSync(absPath)) {
      throw new AppError('File CV tidak ditemukan di penyimpanan', 404);
    }

    return {
      absPath,
      originalName: seekerData.profile.cvOriginalName || 'cv.pdf',
    };
  }

  static async getCompanyProfile(userId) {
    const company = await CompanyProfileEntityService.getByUserId(userId);
    return company;
  }

  static async updateCompanyProfile(userId, payload) {
    const data = ValidationUtility.validate(ValidationUtility.schemas.companyProfileSchema, payload);
    return CompanyProfileEntityService.upsertProfile(userId, data);
  }

  static async uploadCompanyLogo(userId, file) {
    const saved = FileStorageUtility.saveLogoFile(file);
    const { oldLogoPath, company } = await CompanyProfileEntityService.updateLogo(
      userId,
      saved.filePath
    );
    if (oldLogoPath && oldLogoPath !== saved.filePath) {
      FileStorageUtility.deleteFileIfExists(oldLogoPath);
    }
    return company;
  }

  static async getPublicCompanyById(companyId) {
    return CompanyProfileEntityService.getById(companyId);
  }
}

module.exports = ProfileTaskService;
