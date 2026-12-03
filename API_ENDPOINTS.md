# CareerFlow Backend — Daftar Endpoint Terdaftar

Base URL (Development): `http://localhost:5000/api/v1`

Semua endpoint mengembalikan format respons standar:
```json
{
  "success": true,
  "message": "...",
  "data": {},
  "errors": null
}
```

---

## 1. Health & Static Assets

| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Cek status server & API (`{ status: "OK" }`) |
| `GET` | `/uploads/logos/<filename>` | Public | Static file logo perusahaan |

---

## 2. Authentication & Password Reset (`auth.routes.js`)

| Method | Endpoint | Middleware / Guard | Controller | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | `registerLimiter` | `AuthController.register` | Registrasi akun baru (`JOB_SEEKER` / `MERCHANT`) & kirim email verifikasi |
| `POST` | `/api/v1/auth/verify-email` | Public | `AuthController.verifyEmail` | Verifikasi email menggunakan token pada body |
| `POST` | `/api/v1/auth/resend-verification` | `resendVerificationLimiter` | `AuthController.resendVerification` | Kirim ulang email verifikasi |
| `POST` | `/api/v1/auth/login` | `loginLimiter` | `AuthController.login` | Login, mengembalikan Access Token + set HttpOnly Refresh Cookie |
| `POST` | `/api/v1/auth/refresh` | Refresh Cookie | `AuthController.refresh` | Rotasi Refresh Token & menerbitkan Access Token baru |
| `POST` | `/api/v1/auth/logout` | `jwtAuth` | `AuthController.logout` | Revoke refresh token & hapus cookie sesi |
| `GET` | `/api/v1/auth/me` | `jwtAuth` | `AuthController.getMe` | Ambil data user & profil perusahaan/seeker yang sedang login |
| `POST` | `/api/v1/password-resets` | `passwordResetLimiter` | `AuthController.requestPasswordReset` | Minta token reset password (selalu `202` anti-enumerasi) |
| `POST` | `/api/v1/password-resets/confirm` | Public | `AuthController.confirmPasswordReset` | Konfirmasi reset password dengan token & password baru |

---

## 3. Vacancies & Bookmarks (`vacancy.routes.js`)

### Public & Job Seeker
| Method | Endpoint | Middleware / Guard | Controller | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/vacancies` | `optionalJwtAuth` | `VacancyController.listPublic` | Cari & filter lowongan `PUBLISHED` (`keyword`, `location`, `employmentType`, `tab`, `page`, `limit`) |
| `GET` | `/api/v1/vacancies/saved` | `jwtAuth`, `JOB_SEEKER` | `VacancyController.listSaved` | Daftar lowongan yang disimpan (bookmark) oleh Job Seeker |
| `POST` | `/api/v1/vacancies/:id/bookmark` | `jwtAuth`, `JOB_SEEKER` | `VacancyController.bookmark` | Simpan lowongan ke daftar bookmark |
| `DELETE` | `/api/v1/vacancies/:id/bookmark` | `jwtAuth`, `JOB_SEEKER` | `VacancyController.unbookmark` | Hapus lowongan dari daftar bookmark |
| `GET` | `/api/v1/vacancies/:id` | `optionalJwtAuth` | `VacancyController.getDetail` | Detail lowongan beserta profil perusahaan |

### Merchant
| Method | Endpoint | Middleware / Guard | Controller | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/merchant/vacancies` | `jwtAuth`, `MERCHANT` | `VacancyController.listMerchant` | Daftar lowongan milik Merchant (filter `status`, pagination) |
| `POST` | `/api/v1/merchant/vacancies` | `jwtAuth`, `MERCHANT`, `merchantVerifiedGuard` | `VacancyController.createMerchant` | Buat lowongan baru (wajib `merchant_status = VERIFIED`, status awal `PENDING_APPROVAL`) |
| `PUT` | `/api/v1/merchant/vacancies/:id` | `jwtAuth`, `MERCHANT` | `VacancyController.updateMerchant` | Edit lowongan milik sendiri (status `REJECTED` otomatis di-reset ke `PENDING_APPROVAL`) |
| `DELETE` | `/api/v1/merchant/vacancies/:id` | `jwtAuth`, `MERCHANT` | `VacancyController.deleteMerchant` | Hapus lowongan milik sendiri |

### Super Admin Moderation
| Method | Endpoint | Middleware / Guard | Controller | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/vacancies` | `jwtAuth`, `SUPER_ADMIN` | `VacancyController.listAdmin` | Daftar seluruh lowongan untuk moderasi (filter `status`, pagination) |
| `PATCH` | `/api/v1/admin/vacancies/:id/review` | `jwtAuth`, `SUPER_ADMIN` | `VacancyController.reviewAdmin` | Setujui (`PUBLISHED`) atau tolak (`REJECTED`) lowongan + catatan |

---

## 4. Applications (`application.routes.js`)

| Method | Endpoint | Middleware / Guard | Controller | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/vacancies/:id/applications` | `jwtAuth`, `JOB_SEEKER` | `ApplicationController.apply` | Kirim lamaran ke lowongan (`409` jika sudah pernah melamar) |
| `GET` | `/api/v1/applications/me` | `jwtAuth`, `JOB_SEEKER` | `ApplicationController.listMine` | Riwayat lamaran saya + metrik KPI Job Seeker |
| `GET` | `/api/v1/merchant/vacancies/:id/applications` | `jwtAuth`, `MERCHANT` | `ApplicationController.listByVacancyForMerchant` | Daftar pelamar pada lowongan milik Merchant |
| `PATCH` | `/api/v1/merchant/applications/:id/status` | `jwtAuth`, `MERCHANT` | `ApplicationController.updateStatus` | Ubah status lamaran (`PENDING`, `REVIEWED`, `INTERVIEW`, `ACCEPTED`, `REJECTED`) + catatan |

---

## 5. Profiles & Files (`profile.routes.js`)

| Method | Endpoint | Middleware / Guard | Controller | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/profiles/job-seeker` | `jwtAuth`, `JOB_SEEKER` | `ProfileController.getSeekerProfile` | Ambil profil Job Seeker beserta skills, experiences, & educations |
| `PUT` | `/api/v1/profiles/job-seeker` | `jwtAuth`, `JOB_SEEKER` | `ProfileController.updateSeekerProfile` | Update profil Job Seeker, skills, experiences, & educations |
| `POST` | `/api/v1/profiles/job-seeker/cv` | `jwtAuth`, `JOB_SEEKER`, `uploadSingleCv` | `ProfileController.uploadSeekerCv` | Upload CV (PDF, maksimal 2 MB) |
| `GET` | `/api/v1/files/cv/:seekerId` | `jwtAuth`, `JOB_SEEKER \| MERCHANT \| SUPER_ADMIN` | `ProfileController.downloadCv` | Unduh CV PDF dengan validasi otorisasi (pemilik / merchant tujuan lamaran / admin) |
| `GET` | `/api/v1/profiles/company` | `jwtAuth`, `MERCHANT` | `ProfileController.getCompanyProfile` | Ambil profil perusahaan Merchant |
| `PUT` | `/api/v1/profiles/company` | `jwtAuth`, `MERCHANT` | `ProfileController.updateCompanyProfile` | Update profil perusahaan Merchant |
| `POST` | `/api/v1/profiles/company/logo` | `jwtAuth`, `MERCHANT`, `uploadSingleLogo` | `ProfileController.uploadCompanyLogo` | Upload logo perusahaan (PNG/JPG/WEBP, maksimal 2 MB) |
| `GET` | `/api/v1/companies/:id` | Public | `ProfileController.getPublicCompany` | Profil publik perusahaan |

---

## 6. Admin User Management (`adminUser.routes.js`)

| Method | Endpoint | Middleware / Guard | Controller | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/users` | `jwtAuth`, `SUPER_ADMIN` | `UserMgmtController.listUsers` | Daftar user (filter `role`, `search`, `merchantStatus`, pagination) |
| `POST` | `/api/v1/admin/users` | `jwtAuth`, `SUPER_ADMIN` | `UserMgmtController.createUser` | Tambah user baru oleh Super Admin |
| `PATCH` | `/api/v1/admin/users/:id` | `jwtAuth`, `SUPER_ADMIN` | `UserMgmtController.updateUser` | Edit data user atau toggle `is_active` |
| `DELETE` | `/api/v1/admin/users/:id` | `jwtAuth`, `SUPER_ADMIN` | `UserMgmtController.softDeleteUser` | Soft-delete akun user |
| `PATCH` | `/api/v1/admin/merchants/:id/validation` | `jwtAuth`, `SUPER_ADMIN` | `UserMgmtController.validateMerchant` | Validasi perusahaan Merchant (`VERIFIED` / `REJECTED`) + email notifikasi |

---

## 7. Dashboards (`dashboard.routes.js`)

| Method | Endpoint | Middleware / Guard | Controller | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard/admin` | `jwtAuth`, `SUPER_ADMIN` | `DashboardController.getAdmin` | KPI Admin, tren lowongan, distribusi role, & activity logs terbaru |
| `GET` | `/api/v1/dashboard/merchant` | `jwtAuth`, `MERCHANT` | `DashboardController.getMerchant` | KPI Merchant, top 5 pelamar per lowongan, & lowongan terbaru |
