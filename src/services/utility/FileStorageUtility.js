const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AppError = require('../../utils/AppError');

const UPLOADS_ROOT = path.resolve(__dirname, '../../../uploads');
const CV_DIR = path.join(UPLOADS_ROOT, 'cv');
const LOGO_DIR = path.join(UPLOADS_ROOT, 'logos');
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;

const LOGO_MIME_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

class FileStorageUtility {
  static ensureDirectories() {
    fs.mkdirSync(CV_DIR, { recursive: true });
    fs.mkdirSync(LOGO_DIR, { recursive: true });
  }

  static saveCvFile(file) {
    if (!file) {
      throw new AppError('File CV PDF wajib diunggah', 400);
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new AppError('Ukuran file CV maksimal 2 MB', 413);
    }
    if (file.mimetype !== 'application/pdf') {
      throw new AppError('Format CV harus berupa PDF (application/pdf)', 400);
    }
    const header = file.buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      throw new AppError('Isi file bukan dokumen PDF yang valid', 400);
    }

    this.ensureDirectories();
    const safeFileName = `${crypto.randomUUID()}.pdf`;
    const targetPath = path.join(CV_DIR, safeFileName);
    fs.writeFileSync(targetPath, file.buffer);

    return {
      filePath: `cv/${safeFileName}`,
      originalName: path.basename(file.originalname || 'cv.pdf').slice(0, 255),
    };
  }

  static saveLogoFile(file) {
    if (!file) {
      throw new AppError('File logo perusahaan wajib diunggah', 400);
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new AppError('Ukuran file logo maksimal 2 MB', 413);
    }
    const ext = LOGO_MIME_EXT[file.mimetype];
    if (!ext) {
      throw new AppError('Format logo harus PNG, JPEG, atau WEBP', 400);
    }

    this.ensureDirectories();
    const safeFileName = `${crypto.randomUUID()}.${ext}`;
    const targetPath = path.join(LOGO_DIR, safeFileName);
    fs.writeFileSync(targetPath, file.buffer);

    return {
      filePath: `/uploads/logos/${safeFileName}`,
    };
  }

  static resolveAbsoluteUploadPath(storedPath) {
    if (!storedPath) return null;
    const normalized = storedPath.replace(/^\/?uploads\//, '');
    const resolved = path.resolve(UPLOADS_ROOT, normalized);
    if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) {
      throw new AppError('Path file tidak valid', 400);
    }
    return resolved;
  }

  static deleteFileIfExists(storedPath) {
    if (!storedPath) return;
    try {
      const absPath = this.resolveAbsoluteUploadPath(storedPath);
      if (absPath && fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
      }
    } catch {
      // Ignore cleanup errors for missing legacy files
    }
  }
}

module.exports = FileStorageUtility;
