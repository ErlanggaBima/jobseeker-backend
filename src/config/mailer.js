const nodemailer = require('nodemailer');
const env = require('./env');

let cachedTransporter = null;

/**
 * Resolve Nodemailer transporter.
 * Uses configured SMTP when SMTP_HOST is provided; otherwise falls back to Ethereal
 * or a JSON stream transport in development/test so links are always inspectable.
 */
async function getTransporter() {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  if (env.SMTP_HOST) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
    });
    return cachedTransporter;
  }

  if (env.NODE_ENV === 'development') {
    try {
      const testAccount = await nodemailer.createTestAccount();
      cachedTransporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      return cachedTransporter;
    } catch {
      // Offline or sandboxed environment: fall back to local JSON stream transport
    }
  }

  cachedTransporter = nodemailer.createTransport({
    jsonTransport: true,
  });
  return cachedTransporter;
}

function resetTransporterCache() {
  cachedTransporter = null;
}

module.exports = {
  getTransporter,
  resetTransporterCache,
};
