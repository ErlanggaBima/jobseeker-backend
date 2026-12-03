const nodemailer = require('nodemailer');
const env = require('../../config/env');
const { getTransporter } = require('../../config/mailer');

class NotificationUtility {
  static async sendMail({ to, subject, html, text }) {
    const transporter = await getTransporter();
    const info = await transporter.sendMail({
      from: env.SMTP_FROM,
      to,
      subject,
      text,
      html,
    });

    if (env.NODE_ENV === 'development') {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.log(`[Email Preview] ${subject} -> ${to}: ${previewUrl}`);
      } else {
        console.log(`[Email Dev Log] ${subject} -> ${to}\n${text}`);
      }
    }

    return info;
  }

  static async sendVerificationEmail({ to, name, token }) {
    const verifyUrl = `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(token)}`;
    return this.sendMail({
      to,
      subject: 'Verifikasi Email Akun CareerFlow Anda',
      text: `Halo ${name},\n\nSilakan verifikasi akun CareerFlow Anda melalui tautan berikut:\n${verifyUrl}\n\nTautan berlaku selama 24 jam.`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #E2E8F0;border-radius:12px;">
          <h2 style="color:#1E3A8A;margin-top:0;">Verifikasi Email CareerFlow</h2>
          <p>Halo <strong>${name}</strong>,</p>
          <p>Terima kasih telah mendaftar di <strong>CareerFlow</strong>. Klik tombol di bawah ini untuk mengaktifkan akun Anda:</p>
          <p style="margin:24px 0;">
            <a href="${verifyUrl}" style="background:#2563EB;color:#FFFFFF;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Verifikasi Email</a>
          </p>
          <p style="color:#64748B;font-size:13px;">Atau salin tautan: ${verifyUrl}</p>
        </div>
      `,
    });
  }

  static async sendPasswordResetEmail({ to, name, token }) {
    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`;
    return this.sendMail({
      to,
      subject: 'Reset Password Akun CareerFlow',
      text: `Halo ${name},\n\nKami menerima permintaan reset password. Gunakan tautan berikut (berlaku 45 menit):\n${resetUrl}`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #E2E8F0;border-radius:12px;">
          <h2 style="color:#1E3A8A;margin-top:0;">Reset Password CareerFlow</h2>
          <p>Halo <strong>${name}</strong>,</p>
          <p>Klik tombol berikut untuk mengatur ulang password Anda. Tautan ini berlaku selama 45 menit dan hanya dapat digunakan satu kali.</p>
          <p style="margin:24px 0;">
            <a href="${resetUrl}" style="background:#2563EB;color:#FFFFFF;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Atur Ulang Password</a>
          </p>
          <p style="color:#64748B;font-size:13px;">Token: <code>${token}</code></p>
        </div>
      `,
    });
  }

  static async sendMerchantValidationEmail({ to, name, companyName, status, note }) {
    const approved = status === 'VERIFIED';
    return this.sendMail({
      to,
      subject: approved
        ? `Akun Perusahaan ${companyName} Terverifikasi — CareerFlow`
        : `Status Validasi Perusahaan ${companyName} — CareerFlow`,
      text: `Halo ${name},\n\nStatus validasi perusahaan ${companyName}: ${status}.\nCatatan Admin: ${note || '-'}`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #E2E8F0;border-radius:12px;">
          <h2 style="color:#1E3A8A;margin-top:0;">Update Validasi Perusahaan</h2>
          <p>Halo <strong>${name}</strong>,</p>
          <p>Status akun perusahaan <strong>${companyName}</strong> kini berstatus: <strong>${status}</strong>.</p>
          ${note ? `<p><strong>Catatan Super Admin:</strong> ${note}</p>` : ''}
        </div>
      `,
    });
  }

  static async sendVacancyReviewEmail({ to, companyName, vacancyTitle, status, note }) {
    return this.sendMail({
      to,
      subject: `Moderasi Lowongan "${vacancyTitle}" — ${status}`,
      text: `Halo tim ${companyName},\n\nLowongan "${vacancyTitle}" telah direview dengan status: ${status}.\nCatatan: ${note || '-'}`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #E2E8F0;border-radius:12px;">
          <h2 style="color:#1E3A8A;margin-top:0;">Hasil Moderasi Lowongan</h2>
          <p>Lowongan <strong>${vacancyTitle}</strong> milik <strong>${companyName}</strong> kini berstatus <strong>${status}</strong>.</p>
          ${note ? `<p><strong>Catatan Super Admin:</strong> ${note}</p>` : ''}
        </div>
      `,
    });
  }
}

module.exports = NotificationUtility;
