const JwtAccessUtility = require('../services/utility/JwtAccessUtility');
const AccountEntityService = require('../services/entity/AccountEntityService');
const AppError = require('../utils/AppError');

async function jwtAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Token autentikasi tidak ditemukan', 401);
    }
    const token = authHeader.slice(7).trim();
    const payload = JwtAccessUtility.verifyAccessToken(token);

    const user = await AccountEntityService.findActiveById(payload.sub);
    if (!user) {
      throw new AppError('Akun tidak aktif atau tidak ditemukan', 401);
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

async function optionalJwtAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      req.user = null;
      return next();
    }
    const token = authHeader.slice(7).trim();
    const payload = JwtAccessUtility.verifyAccessToken(token);
    const user = await AccountEntityService.findActiveById(payload.sub);
    req.user = user || null;
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

module.exports = jwtAuth;
module.exports.optionalJwtAuth = optionalJwtAuth;
