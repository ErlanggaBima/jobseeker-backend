const { pool, withTransaction } = require('../../config/db');

class SeekerProfileEntityService {
  static async ensureProfile(userId, connection = pool) {
    await connection.query(
      `INSERT IGNORE INTO job_seeker_profiles (user_id) VALUES (?)`,
      [userId]
    );
    const [rows] = await connection.query(
      `SELECT * FROM job_seeker_profiles WHERE user_id = ? LIMIT 1`,
      [userId]
    );
    return rows[0];
  }

  static async getByUserId(userId) {
    const profile = await this.ensureProfile(userId);
    const [[user]] = await pool.query(
      `SELECT id, name, email, role, email_verified_at FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      [userId]
    );

    const [skills] = await pool.query(
      `SELECT id, skill_name FROM seeker_skills WHERE profile_id = ? ORDER BY id ASC`,
      [profile.id]
    );
    const [experiences] = await pool.query(
      `SELECT id, company, role, DATE_FORMAT(start_date, '%Y-%m-%d') AS startDate,
              DATE_FORMAT(end_date, '%Y-%m-%d') AS endDate, description
       FROM seeker_experiences WHERE profile_id = ? ORDER BY start_date DESC`,
      [profile.id]
    );
    const [educations] = await pool.query(
      `SELECT id, institution, degree, field_of_study AS fieldOfStudy, start_year AS startYear, end_year AS endYear
       FROM seeker_educations WHERE profile_id = ? ORDER BY start_year DESC`,
      [profile.id]
    );

    return {
      user,
      profile: {
        id: profile.id,
        userId: profile.user_id,
        headline: profile.headline,
        phone: profile.phone,
        location: profile.location,
        summary: profile.summary,
        cvFilePath: profile.cv_file_path,
        cvOriginalName: profile.cv_original_name,
        skills: skills.map((s) => s.skill_name),
        experiences,
        educations,
      },
    };
  }

  static async upsertProfile(userId, { name, headline, phone, location, summary, skills, experiences, educations }) {
    await withTransaction(async (conn) => {
      if (name) {
        await conn.query(`UPDATE users SET name = ? WHERE id = ? AND deleted_at IS NULL`, [name, userId]);
      }

      const profile = await this.ensureProfile(userId, conn);

      await conn.query(
        `UPDATE job_seeker_profiles
         SET headline = ?, phone = ?, location = ?, summary = ?
         WHERE id = ?`,
        [
          headline !== undefined ? headline : profile.headline,
          phone !== undefined ? phone : profile.phone,
          location !== undefined ? location : profile.location,
          summary !== undefined ? summary : profile.summary,
          profile.id,
        ]
      );

      if (Array.isArray(skills)) {
        await conn.query(`DELETE FROM seeker_skills WHERE profile_id = ?`, [profile.id]);
        if (skills.length > 0) {
          const values = skills.map((s) => [profile.id, s]);
          await conn.query(`INSERT INTO seeker_skills (profile_id, skill_name) VALUES ?`, [values]);
        }
      }

      if (Array.isArray(experiences)) {
        await conn.query(`DELETE FROM seeker_experiences WHERE profile_id = ?`, [profile.id]);
        if (experiences.length > 0) {
          const values = experiences.map((exp) => [
            profile.id,
            exp.company,
            exp.role,
            exp.startDate,
            exp.endDate || null,
            exp.description || null,
          ]);
          await conn.query(
            `INSERT INTO seeker_experiences (profile_id, company, role, start_date, end_date, description) VALUES ?`,
            [values]
          );
        }
      }

      if (Array.isArray(educations)) {
        await conn.query(`DELETE FROM seeker_educations WHERE profile_id = ?`, [profile.id]);
        if (educations.length > 0) {
          const values = educations.map((edu) => [
            profile.id,
            edu.institution,
            edu.degree,
            edu.fieldOfStudy || null,
            edu.startYear,
            edu.endYear || null,
          ]);
          await conn.query(
            `INSERT INTO seeker_educations (profile_id, institution, degree, field_of_study, start_year, end_year) VALUES ?`,
            [values]
          );
        }
      }
    });

    return this.getByUserId(userId);
  }

  static async updateCvFile(userId, { cvFilePath, cvOriginalName }) {
    const profile = await this.ensureProfile(userId);
    const oldPath = profile.cv_file_path;
    await pool.query(
      `UPDATE job_seeker_profiles SET cv_file_path = ?, cv_original_name = ? WHERE id = ?`,
      [cvFilePath, cvOriginalName, profile.id]
    );
    return {
      oldPath,
      profile: await this.getByUserId(userId),
    };
  }
}

module.exports = SeekerProfileEntityService;
