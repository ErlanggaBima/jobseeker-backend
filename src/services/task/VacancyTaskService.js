const { withTransaction } = require('../../config/db');
const AppError = require('../../utils/AppError');
const ValidationUtility = require('../utility/ValidationUtility');
const NotificationUtility = require('../utility/NotificationUtility');
const AccountEntityService = require('../entity/AccountEntityService');
const CompanyProfileEntityService = require('../entity/CompanyProfileEntityService');
const VacancyEntityService = require('../entity/VacancyEntityService');

class VacancyTaskService {
  static async listPublic(query, requester = null) {
    const seekerId = requester?.role === 'JOB_SEEKER' ? requester.id : null;
    return VacancyEntityService.listPublic({
      keyword: query.keyword || '',
      location: query.location || '',
      employmentType: query.employmentType || '',
      tab: query.tab || 'all',
      seekerId,
      page: query.page,
      limit: query.limit,
    });
  }

  static async getDetail(vacancyId, requester = null) {
    const seekerId = requester?.role === 'JOB_SEEKER' ? requester.id : null;
    const vacancy = await VacancyEntityService.findByIdWithCompany(vacancyId, seekerId);
    if (!vacancy) {
      throw new AppError('Lowongan tidak ditemukan', 404);
    }

    if (vacancy.status !== 'PUBLISHED') {
      const isOwner = requester?.role === 'MERCHANT' && Number(vacancy.merchant_user_id) === Number(requester.id);
      const isAdmin = requester?.role === 'SUPER_ADMIN';
      if (!isOwner && !isAdmin) {
        throw new AppError('Lowongan tidak ditemukan', 404);
      }
    }

    return vacancy;
  }

  static async listMerchantVacancies(userId, query) {
    const company = await CompanyProfileEntityService.getByUserId(userId);
    if (!company) {
      throw new AppError('Profil perusahaan belum ditemukan', 404);
    }
    return VacancyEntityService.listByCompanyId({
      companyId: company.id,
      status: query.status || '',
      page: query.page,
      limit: query.limit,
    });
  }

  static async createMerchantVacancy(userId, payload) {
    const data = ValidationUtility.validate(ValidationUtility.schemas.vacancyPayloadSchema, payload);
    const company = await CompanyProfileEntityService.getByUserId(userId);
    if (!company) {
      throw new AppError('Lengkapi profil perusahaan sebelum membuat lowongan', 400);
    }

    const vacancy = await withTransaction(async (conn) => {
      const created = await VacancyEntityService.createVacancy(
        {
          companyId: company.id,
          title: data.title,
          description: data.description,
          requirements: data.requirements,
          location: data.location,
          employmentType: data.employmentType,
          salaryMin: data.salaryMin ?? null,
          salaryMax: data.salaryMax ?? null,
          deadlineAt: data.deadlineAt || null,
        },
        conn
      );

      await AccountEntityService.logActivity(
        {
          actorId: userId,
          action: 'VACANCY_CREATED',
          entityType: 'VACANCY',
          entityId: created.id,
        },
        conn
      );

      return created;
    });

    return vacancy;
  }

  static async updateMerchantVacancy({ userId, vacancyId, payload }) {
    const data = ValidationUtility.validate(ValidationUtility.schemas.vacancyPayloadSchema, payload);
    const existing = await VacancyEntityService.findByIdWithCompany(vacancyId);
    if (!existing) {
      throw new AppError('Lowongan tidak ditemukan', 404);
    }
    if (Number(existing.merchant_user_id) !== Number(userId)) {
      throw new AppError('Anda tidak berhak mengubah lowongan perusahaan lain', 403);
    }

    // PRD rule: editing a REJECTED vacancy ("Perbaiki & Ajukan Ulang") automatically resets status to PENDING_APPROVAL
    let nextStatus;
    let nextReviewNote;
    if (data.status === 'CLOSED') {
      nextStatus = 'CLOSED';
    } else if (existing.status === 'REJECTED') {
      nextStatus = 'PENDING_APPROVAL';
      nextReviewNote = null;
    }

    const updated = await withTransaction(async (conn) => {
      const vac = await VacancyEntityService.updateVacancy(
        vacancyId,
        {
          title: data.title,
          description: data.description,
          requirements: data.requirements,
          location: data.location,
          employmentType: data.employmentType,
          salaryMin: data.salaryMin ?? null,
          salaryMax: data.salaryMax ?? null,
          deadlineAt: data.deadlineAt || null,
          status: nextStatus,
          reviewNote: nextReviewNote,
        },
        conn
      );

      await AccountEntityService.logActivity(
        {
          actorId: userId,
          action: existing.status === 'REJECTED' ? 'VACANCY_RESUBMITTED' : 'VACANCY_UPDATED',
          entityType: 'VACANCY',
          entityId: Number(vacancyId),
        },
        conn
      );

      return vac;
    });

    return updated;
  }

  static async deleteMerchantVacancy({ userId, vacancyId }) {
    const existing = await VacancyEntityService.findByIdWithCompany(vacancyId);
    if (!existing) {
      throw new AppError('Lowongan tidak ditemukan', 404);
    }
    if (Number(existing.merchant_user_id) !== Number(userId)) {
      throw new AppError('Anda tidak berhak menghapus lowongan perusahaan lain', 403);
    }

    await withTransaction(async (conn) => {
      await VacancyEntityService.deleteVacancy(vacancyId, conn);
      await AccountEntityService.logActivity(
        {
          actorId: userId,
          action: 'VACANCY_DELETED',
          entityType: 'VACANCY',
          entityId: Number(vacancyId),
        },
        conn
      );
    });
  }

  static async listAdminVacancies(query) {
    return VacancyEntityService.listForAdmin({
      status: query.status || '',
      search: query.search || '',
      page: query.page,
      limit: query.limit,
    });
  }

  static async reviewVacancy({ adminId, vacancyId, payload }) {
    const data = ValidationUtility.validate(ValidationUtility.schemas.vacancyReviewSchema, payload);
    const existing = await VacancyEntityService.findByIdWithCompany(vacancyId);
    if (!existing) {
      throw new AppError('Lowongan tidak ditemukan', 404);
    }

    const reviewed = await withTransaction(async (conn) => {
      const vac = await VacancyEntityService.reviewVacancy(
        vacancyId,
        {
          status: data.status,
          reviewNote: data.reviewNote,
        },
        conn
      );
      await AccountEntityService.logActivity(
        {
          actorId: adminId,
          action: data.status === 'PUBLISHED' ? 'VACANCY_APPROVED' : 'VACANCY_REJECTED',
          entityType: 'VACANCY',
          entityId: Number(vacancyId),
        },
        conn
      );
      return vac;
    });

    await NotificationUtility.sendVacancyReviewEmail({
      to: existing.merchant_email,
      companyName: existing.company_name,
      vacancyTitle: existing.title,
      status: data.status,
      note: data.reviewNote,
    });

    return reviewed;
  }

  static async listSavedVacancies(seekerId) {
    return VacancyEntityService.listSavedBySeeker(seekerId);
  }

  static async bookmarkVacancy(seekerId, vacancyId) {
    const vacancy = await VacancyEntityService.findByIdWithCompany(vacancyId);
    if (!vacancy || vacancy.status !== 'PUBLISHED') {
      throw new AppError('Lowongan tidak ditemukan atau belum dipublikasikan', 404);
    }
    await VacancyEntityService.addBookmark(seekerId, vacancyId);
  }

  static async unbookmarkVacancy(seekerId, vacancyId) {
    await VacancyEntityService.removeBookmark(seekerId, vacancyId);
  }
}

module.exports = VacancyTaskService;
