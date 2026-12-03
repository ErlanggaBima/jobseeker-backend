const { pool, pingDatabase } = require('../../config/db');

class StatisticsUtility {
  static async getAdminStatistics() {
    const [[kpiUsers]] = await pool.query(
      `SELECT
        COUNT(*) AS totalUsers,
        SUM(CASE WHEN role = 'MERCHANT' AND merchant_status = 'PENDING_VERIFICATION' THEN 1 ELSE 0 END) AS pendingMerchants,
        SUM(CASE WHEN role = 'MERCHANT' THEN 1 ELSE 0 END) AS totalMerchants,
        SUM(CASE WHEN role = 'JOB_SEEKER' THEN 1 ELSE 0 END) AS totalSeekers,
        SUM(CASE WHEN role = 'SUPER_ADMIN' THEN 1 ELSE 0 END) AS totalAdmins
       FROM users
       WHERE deleted_at IS NULL`
    );

    const [[kpiCompanies]] = await pool.query('SELECT COUNT(*) AS totalCompanies FROM company_profiles');

    const [[kpiVacancies]] = await pool.query(
      `SELECT
        SUM(CASE WHEN status = 'PUBLISHED' THEN 1 ELSE 0 END) AS publishedVacancies,
        SUM(CASE WHEN status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END) AS pendingApprovalVacancies,
        COUNT(*) AS totalVacancies
       FROM vacancies`
    );

    const [monthlyRows] = await pool.query(
      `SELECT
        DATE_FORMAT(created_at, '%Y-%m') AS monthKey,
        DATE_FORMAT(created_at, '%b %Y') AS label,
        COUNT(*) AS total
       FROM vacancies
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
       GROUP BY monthKey, label
       ORDER BY monthKey ASC`
    );

    const dbHealthy = await pingDatabase();

    return {
      kpis: {
        totalUsers: Number(kpiUsers.totalUsers || 0),
        totalCompanies: Number(kpiCompanies.totalCompanies || 0),
        publishedVacancies: Number(kpiVacancies.publishedVacancies || 0),
        pendingApproval:
          Number(kpiVacancies.pendingApprovalVacancies || 0) + Number(kpiUsers.pendingMerchants || 0),
        pendingVacancies: Number(kpiVacancies.pendingApprovalVacancies || 0),
        pendingMerchants: Number(kpiUsers.pendingMerchants || 0),
      },
      vacancyTrend: monthlyRows.map((row) => ({
        month: row.label,
        total: Number(row.total),
      })),
      roleDistribution: [
        { role: 'JOB_SEEKER', label: 'Job Seeker', count: Number(kpiUsers.totalSeekers || 0) },
        { role: 'MERCHANT', label: 'Merchant', count: Number(kpiUsers.totalMerchants || 0) },
        { role: 'SUPER_ADMIN', label: 'Super Admin', count: Number(kpiUsers.totalAdmins || 0) },
      ],
      serviceHealth: {
        api: 'OPERATIONAL',
        database: dbHealthy ? 'OPERATIONAL' : 'DEGRADED',
        checkedAt: new Date().toISOString(),
      },
    };
  }

  static async getMerchantStatistics(companyId) {
    const [[kpi]] = await pool.query(
      `SELECT
        SUM(CASE WHEN v.status = 'PUBLISHED' THEN 1 ELSE 0 END) AS activeVacancies,
        SUM(CASE WHEN v.status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END) AS pendingVacancies,
        SUM(CASE WHEN v.status = 'REJECTED' THEN 1 ELSE 0 END) AS rejectedVacancies,
        COUNT(DISTINCT v.id) AS totalVacancies
       FROM vacancies v
       WHERE v.company_id = ?`,
      [companyId]
    );

    const [[appStats]] = await pool.query(
      `SELECT
        COUNT(a.id) AS totalApplicants,
        SUM(CASE WHEN a.status = 'PENDING' THEN 1 ELSE 0 END) AS pendingReviewApplicants
       FROM applications a
       INNER JOIN vacancies v ON v.id = a.vacancy_id
       WHERE v.company_id = ?`,
      [companyId]
    );

    const [topVacancies] = await pool.query(
      `SELECT
        v.id,
        v.title,
        v.status,
        v.created_at,
        COUNT(a.id) AS applicantCount
       FROM vacancies v
       LEFT JOIN applications a ON a.vacancy_id = v.id
       WHERE v.company_id = ?
       GROUP BY v.id
       ORDER BY applicantCount DESC, v.created_at DESC
       LIMIT 5`,
      [companyId]
    );

    const [recentVacancies] = await pool.query(
      `SELECT
        v.id,
        v.title,
        v.location,
        v.employment_type,
        v.status,
        v.review_note,
        v.created_at,
        COUNT(a.id) AS applicantCount,
        SUM(CASE WHEN a.status = 'PENDING' THEN 1 ELSE 0 END) AS pendingApplicantCount
       FROM vacancies v
       LEFT JOIN applications a ON a.vacancy_id = v.id
       WHERE v.company_id = ?
       GROUP BY v.id
       ORDER BY v.created_at DESC
       LIMIT 6`,
      [companyId]
    );

    return {
      kpis: {
        activeVacancies: Number(kpi.activeVacancies || 0),
        totalApplicants: Number(appStats.totalApplicants || 0),
        pendingReview: Number(kpi.pendingVacancies || 0),
        pendingApplicantCount: Number(appStats.pendingReviewApplicants || 0),
        rejectedVacancies: Number(kpi.rejectedVacancies || 0),
      },
      topVacanciesByApplicants: topVacancies.map((item) => ({
        id: item.id,
        title: item.title,
        status: item.status,
        applicantCount: Number(item.applicantCount || 0),
      })),
      recentVacancies: recentVacancies.map((item) => ({
        ...item,
        applicantCount: Number(item.applicantCount || 0),
        pendingApplicantCount: Number(item.pendingApplicantCount || 0),
      })),
    };
  }

  static async getSeekerApplicationMetrics(seekerId) {
    const [[metrics]] = await pool.query(
      `SELECT
        COUNT(*) AS submittedCount,
        SUM(CASE WHEN status = 'INTERVIEW' THEN 1 ELSE 0 END) AS interviewCount,
        SUM(CASE WHEN status = 'ACCEPTED' THEN 1 ELSE 0 END) AS offerCount
       FROM applications
       WHERE job_seeker_id = ?`,
      [seekerId]
    );

    return {
      submittedCount: Number(metrics.submittedCount || 0),
      interviewCount: Number(metrics.interviewCount || 0),
      offerCount: Number(metrics.offerCount || 0),
    };
  }
}

module.exports = StatisticsUtility;
