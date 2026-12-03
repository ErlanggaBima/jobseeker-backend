const { pool } = require('../../config/db');
const AppError = require('../../utils/AppError');

class CompanyProfileEntityService {
  static async getByUserId(userId, connection = pool) {
    const [rows] = await connection.query(
      `SELECT cp.*, u.name AS owner_name, u.email AS owner_email, u.merchant_status
       FROM company_profiles cp
       INNER JOIN users u ON u.id = cp.user_id
       WHERE cp.user_id = ? AND u.deleted_at IS NULL
       LIMIT 1`,
      [userId]
    );
    return rows[0] || null;
  }

  static async getById(companyId, connection = pool) {
    const [rows] = await connection.query(
      `SELECT cp.id, cp.user_id, cp.company_name, cp.industry, cp.description, cp.address,
              cp.website_url, cp.logo_path, cp.verification_note, cp.created_at,
              u.merchant_status
       FROM company_profiles cp
       INNER JOIN users u ON u.id = cp.user_id
       WHERE cp.id = ? AND u.deleted_at IS NULL AND u.is_active = 1
       LIMIT 1`,
      [companyId]
    );
    if (!rows[0]) {
      throw new AppError('Profil perusahaan tidak ditemukan', 404);
    }
    return rows[0];
  }

  static async createInitialProfile(userId, companyName, connection = pool) {
    await connection.query(
      `INSERT INTO company_profiles (user_id, company_name) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE company_name = VALUES(company_name)`,
      [userId, companyName]
    );
    return this.getByUserId(userId, connection);
  }

  static async upsertProfile(userId, { companyName, industry, description, address, websiteUrl }) {
    const existing = await this.getByUserId(userId);
    if (!existing) {
      await pool.query(
        `INSERT INTO company_profiles (user_id, company_name, industry, description, address, website_url)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, companyName, industry || null, description || null, address || null, websiteUrl || null]
      );
    } else {
      await pool.query(
        `UPDATE company_profiles
         SET company_name = ?, industry = ?, description = ?, address = ?, website_url = ?
         WHERE user_id = ?`,
        [companyName, industry || null, description || null, address || null, websiteUrl || null, userId]
      );
    }
    return this.getByUserId(userId);
  }

  static async updateLogo(userId, logoPath) {
    const existing = await this.getByUserId(userId);
    if (!existing) {
      throw new AppError('Lengkapi profil perusahaan terlebih dahulu sebelum mengunggah logo', 400);
    }
    const oldLogoPath = existing.logo_path;
    await pool.query(`UPDATE company_profiles SET logo_path = ? WHERE user_id = ?`, [logoPath, userId]);
    return {
      oldLogoPath,
      company: await this.getByUserId(userId),
    };
  }

  static async updateVerificationNote(userId, verificationNote, connection = pool) {
    await connection.query(`UPDATE company_profiles SET verification_note = ? WHERE user_id = ?`, [
      verificationNote || null,
      userId,
    ]);
  }
}

module.exports = CompanyProfileEntityService;
