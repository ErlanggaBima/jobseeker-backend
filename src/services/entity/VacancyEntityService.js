const { pool } = require('../../config/db');
const AppError = require('../../utils/AppError');

class VacancyEntityService {
  static async listPublic({
    keyword = '',
    location = '',
    employmentType = '',
    tab = 'all',
    seekerId = null,
    page = 1,
    limit = 12,
  }) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 12));
    const offset = (safePage - 1) * safeLimit;

    const where = ["v.status = 'PUBLISHED'", "u.is_active = 1", "u.deleted_at IS NULL", "u.merchant_status = 'VERIFIED'"];
    const params = [];

    if (keyword) {
      where.push('(v.title LIKE ? OR v.description LIKE ? OR v.requirements LIKE ? OR cp.company_name LIKE ?)');
      const like = `%${keyword}%`;
      params.push(like, like, like, like);
    }
    if (location) {
      where.push('v.location LIKE ?');
      params.push(`%${location}%`);
    }
    if (employmentType) {
      where.push('v.employment_type = ?');
      params.push(employmentType);
    }

    const whereSql = where.join(' AND ');

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM vacancies v
       INNER JOIN company_profiles cp ON cp.id = v.company_id
       INNER JOIN users u ON u.id = cp.user_id
       WHERE ${whereSql}`,
      params
    );

    let orderSql = 'v.created_at DESC';
    if (tab === 'highest_salary') {
      orderSql = 'COALESCE(v.salary_max, v.salary_min, 0) DESC, v.created_at DESC';
    } else if (tab === 'recommended' && seekerId) {
      orderSql = 'matchScore DESC, v.created_at DESC';
    }

    const seekerJoinSql = seekerId
      ? `LEFT JOIN saved_vacancies sv ON sv.vacancy_id = v.id AND sv.job_seeker_id = ?
         LEFT JOIN applications app ON app.vacancy_id = v.id AND app.job_seeker_id = ?`
      : '';
    const seekerSelectSql = seekerId
      ? `, CASE WHEN sv.id IS NOT NULL THEN 1 ELSE 0 END AS isSaved,
           CASE WHEN app.id IS NOT NULL THEN 1 ELSE 0 END AS hasApplied,
           (
             SELECT COUNT(*)
             FROM job_seeker_profiles jsp
             INNER JOIN seeker_skills ss ON ss.profile_id = jsp.id
             WHERE jsp.user_id = ?
               AND (v.title LIKE CONCAT('%', ss.skill_name, '%') OR v.requirements LIKE CONCAT('%', ss.skill_name, '%'))
           ) AS matchScore`
      : `, 0 AS isSaved, 0 AS hasApplied, 0 AS matchScore`;

    const queryParams = seekerId
      ? [seekerId, seekerId, seekerId, ...params, safeLimit, offset]
      : [...params, safeLimit, offset];

    const [rows] = await pool.query(
      `SELECT
        v.id,
        v.company_id,
        v.title,
        v.description,
        v.requirements,
        v.location,
        v.employment_type,
        v.salary_min,
        v.salary_max,
        v.status,
        v.deadline_at,
        v.created_at,
        cp.company_name,
        cp.industry,
        cp.logo_path
        ${seekerSelectSql}
       FROM vacancies v
       INNER JOIN company_profiles cp ON cp.id = v.company_id
       INNER JOIN users u ON u.id = cp.user_id
       ${seekerJoinSql}
       WHERE ${whereSql}
       ORDER BY ${orderSql}
       LIMIT ? OFFSET ?`,
      queryParams
    );

    return {
      items: rows.map((row) => ({
        ...row,
        isSaved: Boolean(row.isSaved),
        hasApplied: Boolean(row.hasApplied),
      })),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: Number(countRow.total || 0),
        totalPages: Math.ceil(Number(countRow.total || 0) / safeLimit) || 1,
      },
    };
  }

  static async findByIdWithCompany(vacancyId, seekerId = null) {
    const seekerSelect = seekerId
      ? `, CASE WHEN sv.id IS NOT NULL THEN 1 ELSE 0 END AS isSaved,
           CASE WHEN app.id IS NOT NULL THEN 1 ELSE 0 END AS hasApplied,
           app.status AS myApplicationStatus`
      : `, 0 AS isSaved, 0 AS hasApplied, NULL AS myApplicationStatus`;
    const seekerJoin = seekerId
      ? `LEFT JOIN saved_vacancies sv ON sv.vacancy_id = v.id AND sv.job_seeker_id = ?
         LEFT JOIN applications app ON app.vacancy_id = v.id AND app.job_seeker_id = ?`
      : '';
    const params = seekerId ? [seekerId, seekerId, vacancyId] : [vacancyId];

    const [rows] = await pool.query(
      `SELECT
        v.*,
        cp.user_id AS merchant_user_id,
        cp.company_name,
        cp.industry,
        cp.description AS company_description,
        cp.address AS company_address,
        cp.website_url,
        cp.logo_path,
        u.email AS merchant_email,
        u.merchant_status
        ${seekerSelect}
       FROM vacancies v
       INNER JOIN company_profiles cp ON cp.id = v.company_id
       INNER JOIN users u ON u.id = cp.user_id
       ${seekerJoin}
       WHERE v.id = ? AND u.deleted_at IS NULL
       LIMIT 1`,
      params
    );

    if (!rows[0]) {
      return null;
    }

    return {
      ...rows[0],
      isSaved: Boolean(rows[0].isSaved),
      hasApplied: Boolean(rows[0].hasApplied),
    };
  }

  static async listByCompanyId({ companyId, status = '', page = 1, limit = 20 }) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const offset = (safePage - 1) * safeLimit;

    const where = ['v.company_id = ?'];
    const params = [companyId];

    if (status) {
      where.push('v.status = ?');
      params.push(status);
    }

    const whereSql = where.join(' AND ');

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM vacancies v WHERE ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT
        v.*,
        COUNT(a.id) AS applicantCount,
        SUM(CASE WHEN a.status = 'PENDING' THEN 1 ELSE 0 END) AS pendingApplicantCount
       FROM vacancies v
       LEFT JOIN applications a ON a.vacancy_id = v.id
       WHERE ${whereSql}
       GROUP BY v.id
       ORDER BY v.updated_at DESC, v.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    return {
      items: rows.map((row) => ({
        ...row,
        applicantCount: Number(row.applicantCount || 0),
        pendingApplicantCount: Number(row.pendingApplicantCount || 0),
      })),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: Number(countRow.total || 0),
        totalPages: Math.ceil(Number(countRow.total || 0) / safeLimit) || 1,
      },
    };
  }

  static async listForAdmin({ status = '', search = '', page = 1, limit = 20 }) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const offset = (safePage - 1) * safeLimit;

    const where = ['u.deleted_at IS NULL'];
    const params = [];

    if (status) {
      where.push('v.status = ?');
      params.push(status);
    }
    if (search) {
      where.push('(v.title LIKE ? OR cp.company_name LIKE ? OR v.location LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereSql = where.join(' AND ');

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM vacancies v
       INNER JOIN company_profiles cp ON cp.id = v.company_id
       INNER JOIN users u ON u.id = cp.user_id
       WHERE ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT
        v.*,
        cp.company_name,
        cp.industry,
        cp.logo_path,
        u.merchant_status,
        COUNT(a.id) AS applicantCount
       FROM vacancies v
       INNER JOIN company_profiles cp ON cp.id = v.company_id
       INNER JOIN users u ON u.id = cp.user_id
       LEFT JOIN applications a ON a.vacancy_id = v.id
       WHERE ${whereSql}
       GROUP BY v.id
       ORDER BY FIELD(v.status, 'PENDING_APPROVAL', 'PUBLISHED', 'REJECTED', 'CLOSED'), v.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    return {
      items: rows.map((row) => ({
        ...row,
        applicantCount: Number(row.applicantCount || 0),
      })),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: Number(countRow.total || 0),
        totalPages: Math.ceil(Number(countRow.total || 0) / safeLimit) || 1,
      },
    };
  }

  static async createVacancy(
    {
      companyId,
      title,
      description,
      requirements,
      location,
      employmentType,
      salaryMin = null,
      salaryMax = null,
      deadlineAt = null,
    },
    connection = pool
  ) {
    const [result] = await connection.query(
      `INSERT INTO vacancies
       (company_id, title, description, requirements, location, employment_type, salary_min, salary_max, status, deadline_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_APPROVAL', ?)`,
      [
        companyId,
        title,
        description,
        requirements,
        location,
        employmentType,
        salaryMin,
        salaryMax,
        deadlineAt || null,
      ]
    );
    return this.findByIdWithCompany(result.insertId);
  }

  static async updateVacancy(
    id,
    {
      title,
      description,
      requirements,
      location,
      employmentType,
      salaryMin,
      salaryMax,
      deadlineAt,
      status,
      reviewNote,
    },
    connection = pool
  ) {
    const fields = [];
    const params = [];

    if (title !== undefined) {
      fields.push('title = ?');
      params.push(title);
    }
    if (description !== undefined) {
      fields.push('description = ?');
      params.push(description);
    }
    if (requirements !== undefined) {
      fields.push('requirements = ?');
      params.push(requirements);
    }
    if (location !== undefined) {
      fields.push('location = ?');
      params.push(location);
    }
    if (employmentType !== undefined) {
      fields.push('employment_type = ?');
      params.push(employmentType);
    }
    if (salaryMin !== undefined) {
      fields.push('salary_min = ?');
      params.push(salaryMin);
    }
    if (salaryMax !== undefined) {
      fields.push('salary_max = ?');
      params.push(salaryMax);
    }
    if (deadlineAt !== undefined) {
      fields.push('deadline_at = ?');
      params.push(deadlineAt || null);
    }
    if (status !== undefined) {
      fields.push('status = ?');
      params.push(status);
    }
    if (reviewNote !== undefined) {
      fields.push('review_note = ?');
      params.push(reviewNote);
    }

    if (fields.length === 0) {
      return this.findByIdWithCompany(id);
    }

    params.push(id);
    const [result] = await connection.query(
      `UPDATE vacancies SET ${fields.join(', ')} WHERE id = ?`,
      params
    );
    if (result.affectedRows === 0) {
      throw new AppError('Lowongan tidak ditemukan', 404);
    }
    return this.findByIdWithCompany(id);
  }

  static async deleteVacancy(id, connection = pool) {
    const [result] = await connection.query(`DELETE FROM vacancies WHERE id = ?`, [id]);
    if (result.affectedRows === 0) {
      throw new AppError('Lowongan tidak ditemukan', 404);
    }
  }

  static async reviewVacancy(id, { status, reviewNote }, connection = pool) {
    const [result] = await connection.query(
      `UPDATE vacancies SET status = ?, review_note = ? WHERE id = ?`,
      [status, reviewNote || null, id]
    );
    if (result.affectedRows === 0) {
      throw new AppError('Lowongan tidak ditemukan', 404);
    }
    return this.findByIdWithCompany(id);
  }

  static async listSavedBySeeker(seekerId) {
    const [rows] = await pool.query(
      `SELECT
        v.id,
        v.company_id,
        v.title,
        v.description,
        v.location,
        v.employment_type,
        v.salary_min,
        v.salary_max,
        v.status,
        v.deadline_at,
        v.created_at,
        cp.company_name,
        cp.industry,
        cp.logo_path,
        sv.created_at AS saved_at,
        1 AS isSaved,
        CASE WHEN app.id IS NOT NULL THEN 1 ELSE 0 END AS hasApplied
       FROM saved_vacancies sv
       INNER JOIN vacancies v ON v.id = sv.vacancy_id
       INNER JOIN company_profiles cp ON cp.id = v.company_id
       LEFT JOIN applications app ON app.vacancy_id = v.id AND app.job_seeker_id = ?
       WHERE sv.job_seeker_id = ? AND v.status = 'PUBLISHED'
       ORDER BY sv.created_at DESC`,
      [seekerId, seekerId]
    );
    return rows.map((row) => ({
      ...row,
      isSaved: true,
      hasApplied: Boolean(row.hasApplied),
    }));
  }

  static async addBookmark(seekerId, vacancyId) {
    try {
      await pool.query(
        `INSERT INTO saved_vacancies (job_seeker_id, vacancy_id) VALUES (?, ?)`,
        [seekerId, vacancyId]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw new AppError('Lowongan sudah ada di daftar tersimpan', 409);
      }
      throw err;
    }
  }

  static async removeBookmark(seekerId, vacancyId) {
    const [result] = await pool.query(
      `DELETE FROM saved_vacancies WHERE job_seeker_id = ? AND vacancy_id = ?`,
      [seekerId, vacancyId]
    );
    if (result.affectedRows === 0) {
      throw new AppError('Bookmark lowongan tidak ditemukan', 404);
    }
  }
}

module.exports = VacancyEntityService;
