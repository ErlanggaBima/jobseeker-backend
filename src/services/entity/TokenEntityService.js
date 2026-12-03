const { pool } = require('../../config/db');

class TokenEntityService {
  static async createToken({ userId, tokenType, tokenHash, expiresAt }, connection = pool) {
    const [result] = await connection.query(
      `INSERT INTO auth_tokens (user_id, token_type, token_hash, expires_at)
       VALUES (?, ?, ?, ?)`,
      [userId, tokenType, tokenHash, expiresAt]
    );
    return result.insertId;
  }

  static async findValidToken({ tokenHash, tokenType }, connection = pool) {
    const [rows] = await connection.query(
      `SELECT id, user_id, token_type, token_hash, expires_at, used_at, revoked_at, created_at
       FROM auth_tokens
       WHERE token_hash = ?
         AND token_type = ?
         AND used_at IS NULL
         AND revoked_at IS NULL
         AND expires_at > NOW()
       LIMIT 1`,
      [tokenHash, tokenType]
    );
    return rows[0] || null;
  }

  static async findTokenAnyState({ tokenHash, tokenType }, connection = pool) {
    const [rows] = await connection.query(
      `SELECT id, user_id, token_type, token_hash, expires_at, used_at, revoked_at, created_at
       FROM auth_tokens
       WHERE token_hash = ? AND token_type = ?
       LIMIT 1`,
      [tokenHash, tokenType]
    );
    return rows[0] || null;
  }

  static async markTokenUsed(id, connection = pool) {
    await connection.query(`UPDATE auth_tokens SET used_at = NOW() WHERE id = ?`, [id]);
  }

  static async revokeToken(id, connection = pool) {
    await connection.query(`UPDATE auth_tokens SET revoked_at = NOW() WHERE id = ?`, [id]);
  }

  static async revokeAllUserTokens(userId, tokenType, connection = pool) {
    await connection.query(
      `UPDATE auth_tokens
       SET revoked_at = NOW()
       WHERE user_id = ? AND token_type = ? AND revoked_at IS NULL AND used_at IS NULL`,
      [userId, tokenType]
    );
  }
}

module.exports = TokenEntityService;
