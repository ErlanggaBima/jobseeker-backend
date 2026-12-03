const { pool } = require('../../config/db');
const AppError = require('../../utils/AppError');

class ApplicationEntityService {
  static async createApplication({ vacancyId, jobSeekerId, coverLetter = '' }, connection = pool) {
    try {
      const [result] = await connection.query(
        `INSERT INTO applications (vacancy_id, job_seeker_id, status, cover_letter)
         VALUES (?, ?, 'PENDING', ?)`,
        [vacancyId, jobSeekerId, coverLetter || null]
      );
      const [rows] = await connection.query(`SELECT * FROM applications WHERE id = ? LIMIT 1`, [
        result.insertId,
      ]);
      return rows[0];
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw new AppError('Anda sudah pernah melamar ke lowongan ini', 409);
      }
      throw err;
    }
  }

  static async listBySeeker(jobSeekerId) {
    const [rows] = await pool.query(
      `SELECT
        a.id,
        a.vacancy_id,
        a.status,
        a.cover_letter,
        a.merchant_note,
        a.applied_at,
        a.updated_at,
        v.title AS vacancy_title,
        v.location,
        v.employment_type,
        v.salary_min,
        v.salary_max,
        v.status AS vacancy_status,
        cp.id AS company_id,
        cp.company_name,
        cp.logo_path
       FROM applications a
       INNER JOIN vacancies v ON v.id = a.vacancy_id
       INNER JOIN company_profiles cp ON cp.id = v.company_id
       WHERE a.job_seeker_id = ?
       ORDER BY a.applied_at DESC`,
      [jobSeekerId]
    );
    return rows;
  }

  static async listByVacancyId(vacancyId) {
    const [rows] = await pool.query(
      `SELECT
        a.id,
        a.vacancy_id,
        a.job_seeker_id,
        a.status,
        a.cover_letter,
        a.merchant_note,
        a.applied_at,
        a.updated_at,
        u.name AS seeker_name,
        u.email AS seeker_email,
        jsp.headline,
        jsp.phone,
        jsp.location AS seeker_location,
        jsp.summary,
        jsp.cv_file_path,
        jsp.cv_original_name
       FROM applications a
       INNER JOIN users u ON u.id = a.job_seeker_id
       LEFT JOIN job_seeker_profiles jsp ON jsp.user_id = u.id
       WHERE a.vacancy_id = ? AND u.deleted_at IS NULL
       ORDER BY a.applied_at DESC`,
      [vacancyId]
    );
    return rows;
  }

  static async findByIdWithCompany(applicationId) {
    const [rows] = await pool.query(
      `SELECT a.*, v.company_id, v.title AS vacancy_title
       FROM applications a
       INNER JOIN vacancies v ON v.id = a.vacancy_id
       WHERE a.id = ?
       LIMIT 1`,
      [applicationId]
    );
    return rows[0] || null;
  }

  static async updateStatus(applicationId, { status, merchantNote }, connection = pool) {
    const [result] = await connection.query(
      `UPDATE applications SET status = ?, merchant_note = ? WHERE id = ?`,
      [status, merchantNote || null, applicationId]
    );
    if (result.affectedRows === 0) {
      throw new AppError('Lamaran tidak ditemukan', 404);
    }
    return this.findByIdWithCompany(applicationId);
  }

  static async hasSeekerAppliedToCompany(seekerId, companyId) {
    const [[row]] = await pool.query(
      `SELECT a.id
       FROM applications a
       INNER JOIN vacancies v ON v.id = a.vacancy_id
       WHERE a.job_seeker_id = ? AND v.company_id = ?
       LIMIT 1`,
      [seekerId, companyId]
    );
    return Boolean(row);
  }
}

module.exports = ApplicationEntityService;
