const { withTransaction } = require('../../config/db');
const AppError = require('../../utils/AppError');
const ValidationUtility = require('../utility/ValidationUtility');
const StatisticsUtility = require('../utility/StatisticsUtility');
const AccountEntityService = require('../entity/AccountEntityService');
const CompanyProfileEntityService = require('../entity/CompanyProfileEntityService');
const VacancyEntityService = require('../entity/VacancyEntityService');
const ApplicationEntityService = require('../entity/ApplicationEntityService');

class ApplicationTaskService {
  static async applyToVacancy({ seekerId, vacancyId, payload }) {
    const data = ValidationUtility.validate(ValidationUtility.schemas.applyVacancySchema, payload || {});
    const vacancy = await VacancyEntityService.findByIdWithCompany(vacancyId);
    if (!vacancy || vacancy.status !== 'PUBLISHED') {
      throw new AppError('Lowongan tidak tersedia untuk dilamar', 404);
    }

    if (vacancy.deadline_at && new Date(vacancy.deadline_at) < new Date()) {
      throw new AppError('Batas waktu lamaran untuk lowongan ini sudah berakhir', 400);
    }

    const application = await withTransaction(async (conn) => {
      const created = await ApplicationEntityService.createApplication(
        {
          vacancyId: vacancy.id,
          jobSeekerId: seekerId,
          coverLetter: data.coverLetter,
        },
        conn
      );
      await AccountEntityService.logActivity(
        {
          actorId: seekerId,
          action: 'APPLICATION_SUBMITTED',
          entityType: 'APPLICATION',
          entityId: created.id,
        },
        conn
      );
      return created;
    });

    return application;
  }

  static async listMyApplications(seekerId) {
    const [items, metrics] = await Promise.all([
      ApplicationEntityService.listBySeeker(seekerId),
      StatisticsUtility.getSeekerApplicationMetrics(seekerId),
    ]);
    return { items, metrics };
  }

  static async listVacancyApplicants({ merchantUserId, vacancyId }) {
    const company = await CompanyProfileEntityService.getByUserId(merchantUserId);
    const vacancy = await VacancyEntityService.findByIdWithCompany(vacancyId);
    if (!vacancy) {
      throw new AppError('Lowongan tidak ditemukan', 404);
    }
    if (!company || Number(vacancy.company_id) !== Number(company.id)) {
      throw new AppError('Anda tidak berhak mengakses daftar pelamar lowongan ini', 403);
    }

    const applicants = await ApplicationEntityService.listByVacancyId(vacancyId);
    return {
      vacancy: {
        id: vacancy.id,
        title: vacancy.title,
        status: vacancy.status,
      },
      applicants,
    };
  }

  static async updateApplicationStatus({ merchantUserId, applicationId, payload }) {
    const data = ValidationUtility.validate(
      ValidationUtility.schemas.applicationStatusSchema,
      payload
    );

    const company = await CompanyProfileEntityService.getByUserId(merchantUserId);
    const application = await ApplicationEntityService.findByIdWithCompany(applicationId);
    if (!application) {
      throw new AppError('Lamaran tidak ditemukan', 404);
    }
    if (!company || Number(application.company_id) !== Number(company.id)) {
      throw new AppError('Anda tidak berhak mengubah status lamaran ini', 403);
    }

    const updated = await withTransaction(async (conn) => {
      const res = await ApplicationEntityService.updateStatus(
        applicationId,
        {
          status: data.status,
          merchantNote: data.merchantNote,
        },
        conn
      );
      await AccountEntityService.logActivity(
        {
          actorId: merchantUserId,
          action: `APPLICATION_${data.status}`,
          entityType: 'APPLICATION',
          entityId: Number(applicationId),
        },
        conn
      );
      return res;
    });

    return updated;
  }
}

module.exports = ApplicationTaskService;
