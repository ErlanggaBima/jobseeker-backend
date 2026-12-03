/**
 * Send uniform CareerFlow JSON API success response.
 */
function sendSuccess(res, statusCode = 200, message = 'Berhasil', data = null) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    errors: null,
  });
}

/**
 * Send uniform CareerFlow JSON API error response.
 */
function sendError(res, statusCode = 500, message = 'Terjadi kesalahan sistem', errors = null) {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    errors,
  });
}

module.exports = {
  sendSuccess,
  sendError,
};
