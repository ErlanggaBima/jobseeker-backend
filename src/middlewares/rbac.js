const AppError = require('../utils/AppError');

function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Autentikasi diperlukan', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Anda tidak memiliki izin untuk mengakses resource ini', 403));
    }
    return next();
  };
}

module.exports = authorizeRoles;
