const { pool } = require('../../config/db');
const AppError = require('../../utils/AppError');

class AccountEntityService {
  static async findByEmail(email, connection = pool) {
    const [rows] = await connection.query(
      `SELECT id, name, email, password_hash, role, email_verified_at, merchant_status, is_active, deleted_at, created_at, updated_at
       FROM users
       WHERE email = ? AND deleted_at IS NULL
       LIMIT 1`,
      [email]
    );
    return rows[0] || null;
  }

  static async findById(id, connection = pool) {
    const [rows] = await connection.query(
      `SELECT id, name, email, role, email_verified_at, merchant_status, is_active, deleted_at, created_at, updated_at
       FROM users
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async findActiveById(id, connection = pool) {
    const [rows] = await connection.query(
      `SELECT id, name, email, role, email_verified_at, merchant_status, is_active, created_at
       FROM users
       WHERE id = ? AND deleted_at IS NULL AND is_active = 1
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async createUser(
    { name, email, passwordHash, role, merchantStatus = null, emailVerifiedAt = null, isActive = true },
    connection = pool
  ) {
    try {
      const [result] = await connection.query(
        `INSERT INTO users (name, email, password_hash, role, email_verified_at, merchant_status, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [name, email, passwordHash, role, emailVerifiedAt, merchantStatus, isActive ? 1 : 0]
      );
      return this.findById(result.insertId, connection);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw new AppError('Email sudah terdaftar', 409);
      }
      throw err;
    }
  }

  static async markEmailVerified(userId, connection = pool) {
    await connection.query(
      `UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ? AND deleted_at IS NULL`,
      [userId]
    );
    return this.findById(userId, connection);
  }

  static async updatePassword(userId, passwordHash, connection = pool) {
    await connection.query(`UPDATE users SET password_hash = ? WHERE id = ? AND deleted_at IS NULL`, [
      passwordHash,
      userId,
    ]);
  }

  static async updateUser(id, { name, role, isActive, merchantStatus }, connection = pool) {
    const fields = [];
    const params = [];

    if (name !== undefined) {
      fields.push('name = ?');
      params.push(name);
    }
    if (role !== undefined) {
      fields.push('role = ?');
      params.push(role);
    }
    if (isActive !== undefined) {
      fields.push('is_active = ?');
      params.push(isActive ? 1 : 0);
    }
    if (merchantStatus !== undefined) {
      fields.push('merchant_status = ?');
      params.push(merchantStatus);
    }

    if (fields.length === 0) {
      return this.findById(id, connection);
    }

    params.push(id);
    const [result] = await connection.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
      params
    );
    if (result.affectedRows === 0) {
      throw new AppError('User tidak ditemukan', 404);
    }
    return this.findById(id, connection);
  }

  static async updateMerchantStatus(id, merchantStatus, connection = pool) {
    const [result] = await connection.query(
      `UPDATE users SET merchant_status = ? WHERE id = ? AND role = 'MERCHANT' AND deleted_at IS NULL`,
      [merchantStatus, id]
    );
    if (result.affectedRows === 0) {
      throw new AppError('Akun Merchant tidak ditemukan', 404);
    }
    return this.findById(id, connection);
  }

  static async softDeleteUser(id, connection = pool) {
    const [result] = await connection.query(
      `UPDATE users SET deleted_at = NOW(), is_active = 0 WHERE id = ? AND deleted_at IS NULL`,
      [id]
    );
    if (result.affectedRows === 0) {
      throw new AppError('User tidak ditemukan', 404);
    }
  }

  static async listUsers({ page = 1, limit = 10, role = '', merchantStatus = '', search = '' }) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
    const offset = (safePage - 1) * safeLimit;

    const whereClauses = ['u.deleted_at IS NULL'];
    const params = [];

    if (role) {
      whereClauses.push('u.role = ?');
      params.push(role);
    }
    if (merchantStatus) {
      whereClauses.push('u.merchant_status = ?');
      params.push(merchantStatus);
    }
    if (search) {
      whereClauses.push('(u.name LIKE ? OR u.email LIKE ? OR cp.company_name LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereSql = whereClauses.join(' AND ');

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM users u
       LEFT JOIN company_profiles cp ON cp.user_id = u.id
       WHERE ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT
        u.id,
        u.name,
        u.email,
        u.role,
        u.email_verified_at,
        u.merchant_status,
        u.is_active,
        u.created_at,
        cp.id AS company_id,
        cp.company_name,
        cp.industry,
        cp.website_url,
        cp.verification_note
       FROM users u
       LEFT JOIN company_profiles cp ON cp.user_id = u.id
       WHERE ${whereSql}
       ORDER BY u.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    return {
      items: rows.map((row) => ({
        ...row,
        is_active: Boolean(row.is_active),
      })),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: Number(countRow.total || 0),
        totalPages: Math.ceil(Number(countRow.total || 0) / safeLimit) || 1,
      },
    };
  }

  static async logActivity({ actorId = null, action, entityType, entityId = null }, connection = pool) {
    await connection.query(
      `INSERT INTO activity_logs (actor_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?)`,
      [actorId, action, entityType, entityId]
    );
  }

  static async listActivities({ page = 1, limit = 8 }) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 8));
    const offset = (safePage - 1) * safeLimit;

    const [[countRow]] = await pool.query('SELECT COUNT(*) AS total FROM activity_logs');

    const [rows] = await pool.query(
      `SELECT
        al.id,
        al.actor_id,
        u.name AS actor_name,
        u.role AS actor_role,
        al.action,
        al.entity_type,
        al.entity_id,
        al.created_at
       FROM activity_logs al
       LEFT JOIN users u ON u.id = al.actor_id
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT ? OFFSET ?`,
      [safeLimit, offset]
    );

    return {
      items: rows,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: Number(countRow.total || 0),
        totalPages: Math.ceil(Number(countRow.total || 0) / safeLimit) || 1,
      },
    };
  }
}

module.exports = AccountEntityService;
