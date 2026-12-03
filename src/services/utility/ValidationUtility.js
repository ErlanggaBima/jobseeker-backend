const { z } = require('zod');
const AppError = require('../../utils/AppError');

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
    email: z.string().trim().email('Format email tidak valid').max(191).toLowerCase(),
    password: z
      .string()
      .min(8, 'Password minimal 8 karakter')
      .max(100)
      .regex(/[A-Z]/, 'Password harus mengandung minimal 1 huruf kapital')
      .regex(/[0-9]/, 'Password harus mengandung minimal 1 angka'),
    role: z.enum(['JOB_SEEKER', 'MERCHANT'], {
      message: 'Role harus JOB_SEEKER atau MERCHANT',
    }),
    companyName: z.string().trim().min(2).max(160).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.role === 'MERCHANT' && (!val.companyName || val.companyName.trim().length < 2)) {
      ctx.addIssue({
        code: 'custom',
        path: ['companyName'],
        message: 'Nama perusahaan wajib diisi untuk akun Perusahaan',
      });
    }
  });

const verifyEmailSchema = z.object({
  token: z.string().trim().min(10, 'Token verifikasi tidak valid'),
});

const resendVerificationSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
  password: z.string().min(1, 'Password wajib diisi'),
});

const passwordResetRequestSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
});

const passwordResetConfirmSchema = z.object({
  token: z.string().trim().min(10, 'Token reset password tidak valid'),
  newPassword: z
    .string()
    .min(8, 'Password baru minimal 8 karakter')
    .max(100)
    .regex(/[A-Z]/, 'Password baru harus mengandung minimal 1 huruf kapital')
    .regex(/[0-9]/, 'Password baru harus mengandung minimal 1 angka'),
});

const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(191).toLowerCase(),
  password: z.string().min(8).max(100),
  role: z.enum(['SUPER_ADMIN', 'MERCHANT', 'JOB_SEEKER']),
  companyName: z.string().trim().min(2).max(160).optional(),
  merchantStatus: z.enum(['PENDING_VERIFICATION', 'VERIFIED', 'REJECTED']).optional(),
  isActive: z.boolean().optional().default(true),
});

const adminUpdateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['SUPER_ADMIN', 'MERCHANT', 'JOB_SEEKER']).optional(),
  isActive: z.boolean().optional(),
  merchantStatus: z.enum(['PENDING_VERIFICATION', 'VERIFIED', 'REJECTED']).nullable().optional(),
});

const merchantValidationSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED']),
  verificationNote: z.string().trim().max(1000).optional().default(''),
});

const vacancyPayloadSchema = z
  .object({
    title: z.string().trim().min(3, 'Judul lowongan minimal 3 karakter').max(160),
    description: z.string().trim().min(10, 'Deskripsi minimal 10 karakter'),
    requirements: z.string().trim().min(5, 'Persyaratan minimal 5 karakter'),
    location: z.string().trim().min(2, 'Lokasi wajib diisi').max(120),
    employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'REMOTE']),
    salaryMin: z.coerce.number().int().nonnegative().nullable().optional(),
    salaryMax: z.coerce.number().int().nonnegative().nullable().optional(),
    deadlineAt: z.string().trim().nullable().optional(),
    status: z.enum(['CLOSED']).optional(),
  })
  .superRefine((val, ctx) => {
    if (
      val.salaryMin != null &&
      val.salaryMax != null &&
      val.salaryMax > 0 &&
      val.salaryMin > val.salaryMax
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['salaryMax'],
        message: 'Gaji maksimal harus lebih besar atau sama dengan gaji minimal',
      });
    }
  });

const vacancyReviewSchema = z
  .object({
    status: z.enum(['PUBLISHED', 'REJECTED']),
    reviewNote: z.string().trim().max(1000).optional().default(''),
  })
  .superRefine((val, ctx) => {
    if (val.status === 'REJECTED' && (!val.reviewNote || val.reviewNote.trim().length < 5)) {
      ctx.addIssue({
        code: 'custom',
        path: ['reviewNote'],
        message: 'Alasan penolakan wajib diisi minimal 5 karakter',
      });
    }
  });

const applyVacancySchema = z.object({
  coverLetter: z.string().trim().max(3000).optional().default(''),
});

const applicationStatusSchema = z.object({
  status: z.enum(['PENDING', 'REVIEWED', 'INTERVIEW', 'ACCEPTED', 'REJECTED']),
  merchantNote: z.string().trim().max(1500).optional().default(''),
});

const seekerProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  headline: z.string().trim().max(160).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  summary: z.string().trim().max(3000).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  experiences: z
    .array(
      z.object({
        company: z.string().trim().min(1).max(120),
        role: z.string().trim().min(1).max(120),
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD'),
        endDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD')
          .nullable()
          .optional(),
        description: z.string().trim().max(2000).nullable().optional(),
      })
    )
    .max(20)
    .optional(),
  educations: z
    .array(
      z.object({
        institution: z.string().trim().min(1).max(150),
        degree: z.string().trim().min(1).max(100),
        fieldOfStudy: z.string().trim().max(120).nullable().optional(),
        startYear: z.coerce.number().int().min(1950).max(2100),
        endYear: z.coerce.number().int().min(1950).max(2100).nullable().optional(),
      })
    )
    .max(15)
    .optional(),
});

const companyProfileSchema = z.object({
  companyName: z.string().trim().min(2, 'Nama perusahaan minimal 2 karakter').max(160),
  industry: z.string().trim().max(100).nullable().optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  address: z.string().trim().max(255).nullable().optional(),
  websiteUrl: z
    .string()
    .trim()
    .url('Format URL website tidak valid (gunakan https://...)')
    .max(255)
    .or(z.literal(''))
    .nullable()
    .optional(),
});

class ValidationUtility {
  static schemas = {
    registerSchema,
    verifyEmailSchema,
    resendVerificationSchema,
    loginSchema,
    passwordResetRequestSchema,
    passwordResetConfirmSchema,
    adminCreateUserSchema,
    adminUpdateUserSchema,
    merchantValidationSchema,
    vacancyPayloadSchema,
    vacancyReviewSchema,
    applyVacancySchema,
    applicationStatusSchema,
    seekerProfileSchema,
    companyProfileSchema,
  };

  static validate(schema, payload) {
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      const formatted = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      throw new AppError('Data permintaan tidak valid', 400, formatted);
    }
    return parsed.data;
  }
}

module.exports = ValidationUtility;
