const AppError = require('../utils/AppError');

function merchantVerifiedGuard(req, _res, next) {
  if (!req.user || req.user.role !== 'MERCHANT') {
    return next(new AppError('Hanya Merchant yang dapat mengakses endpoint ini', 403));
  }
  if (req.user.merchant_status !== 'VERIFIED') {
    return next(
      new AppError(
        'Akun perusahaan belum tervalidasi oleh Super Admin. Tidak dapat memposting lowongan.',
        403
      )
    );
  }
  return next();
}

module.exports = merchantVerifiedGuard;
