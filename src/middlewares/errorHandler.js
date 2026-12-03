const multer = require('multer');
const AppError = require('../utils/AppError');
const { sendError } = require('../utils/apiResponse');

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.errors);
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, 413, 'Ukuran file melebihi batas maksimal 2 MB', null);
    }
    return sendError(res, 400, `Gagal memproses upload file: ${err.message}`, null);
  }

  if (err && err.code === 'ER_DUP_ENTRY') {
    return sendError(res, 409, 'Data duplikat terdeteksi', null);
  }

  console.error('Unhandled error:', err);
  return sendError(res, 500, 'Terjadi kesalahan internal pada server', null);
}

module.exports = errorHandler;
