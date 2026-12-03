const bcrypt = require('bcryptjs');
const { pool } = require('../../src/config/db');

const EXTRA_MERCHANTS = [
  {
    user: {
      name: 'People Ops PT FinTech Amanah',
      email: 'careers@fintechamanah.id',
    },
    company: {
      company_name: 'PT FinTech Amanah Indonesia',
      industry: 'Financial Technology',
      description:
        'Platform pembayaran digital dan manajemen kas UMKM berizin resmi yang mengutamakan keamanan transaksi dan kepatuhan regulasi.',
      address: 'Menara Karya Lt. 14, Kuningan, Jakarta Selatan',
      website_url: 'https://fintechamanah.id',
      verification_note: 'Terverifikasi melalui akta pendirian, NIB, dan izin operasional.',
    },
  },
  {
    user: {
      name: 'HR Recruitment Cloud Medika',
      email: 'hr@cloudmedika.co.id',
    },
    company: {
      company_name: 'PT Cloud Medika Nusantara',
      industry: 'HealthTech & SaaS',
      description:
        'Penyedia sistem rekam medis elektronik dan manajemen klinik berbasis cloud untuk ratusan fasilitas kesehatan di Indonesia.',
      address: 'Jl. Diponegoro No. 45, Bandung',
      website_url: 'https://cloudmedika.co.id',
      verification_note: 'Dokumen legalitas dan domain resmi perusahaan tervalidasi.',
    },
  },
];

const DUMMY_VACANCIES = [
  {
    companyEmail: 'hr@teknologinusantara.id',
    title: 'Full-Stack Developer (Next.js & ExpressJS)',
    description:
      'Mengembangkan fitur end-to-end pada platform SaaS B2B mulai dari perancangan API modular hingga antarmuka React/Next.js.',
    requirements:
      '- Pengalaman minimal 2 tahun menggunakan Node.js, Express, dan React/Next.js\n- Menguasai TypeScript, Tailwind CSS, dan MySQL\n- Terbiasa dengan Git workflow dan code review',
    location: 'Jakarta Selatan',
    employment_type: 'FULL_TIME',
    salary_min: 12000000,
    salary_max: 18000000,
    status: 'PUBLISHED',
    review_note: 'Terverifikasi oleh tim moderasi CareerFlow.',
    deadline_at: '2026-12-31 23:59:59',
  },
  {
    companyEmail: 'hr@teknologinusantara.id',
    title: 'DevOps & Cloud Infrastructure Engineer',
    description:
      'Mengelola CI/CD pipeline, container orchestration, monitoring observability, dan keamanan infrastruktur cloud produksi.',
    requirements:
      '- Menguasai Docker, Kubernetes, dan Linux server administration\n- Pengalaman dengan AWS/GCP serta Terraform\n- Memahami hardening server, TLS, dan backup otomatis',
    location: 'Remote (Indonesia)',
    employment_type: 'REMOTE',
    salary_min: 16000000,
    salary_max: 26000000,
    status: 'PUBLISHED',
    review_note: 'Lowongan tervalidasi.',
    deadline_at: '2026-12-31 23:59:59',
  },
  {
    companyEmail: 'hr@teknologinusantara.id',
    title: 'QA Automation Engineer',
    description:
      'Menyusun skenario pengujian otomatis API dan E2E web untuk memastikan setiap rilis bebas regresi.',
    requirements:
      '- Pengalaman dengan Playwright, Cypress, atau Jest/Supertest\n- Memahami pengujian REST API dan CI integration\n- Teliti dalam mendokumentasikan bug dan reproduction steps',
    location: 'Bandung',
    employment_type: 'FULL_TIME',
    salary_min: 9000000,
    salary_max: 14000000,
    status: 'PUBLISHED',
    review_note: 'Disetujui untuk publikasi.',
    deadline_at: '2026-12-28 23:59:59',
  },
  {
    companyEmail: 'careers@fintechamanah.id',
    title: 'Senior Backend Engineer (Go & PostgreSQL/MySQL)',
    description:
      'Membangun layanan core ledger dan payment gateway berkecepatan tinggi dengan standar keamanan finansial.',
    requirements:
      '- Minimal 4 tahun pengalaman membangun sistem backend transaksi finansial\n- Menguasai concurrency, idempotency, dan database transaction isolation\n- Pengalaman audit keamanan API',
    location: 'Jakarta Selatan',
    employment_type: 'FULL_TIME',
    salary_min: 20000000,
    salary_max: 32000000,
    status: 'PUBLISHED',
    review_note: 'Lowongan dan rentang kompensasi tervalidasi.',
    deadline_at: '2026-12-31 23:59:59',
  },
  {
    companyEmail: 'careers@fintechamanah.id',
    title: 'Product Manager — Payment & Risk',
    description:
      'Memimpin roadmap produk pembayaran UMKM serta berkolaborasi erat dengan tim engineering, compliance, dan desain.',
    requirements:
      '- Pengalaman minimal 3 tahun sebagai Product Manager di industri FinTech/SaaS\n- Data-driven dengan pemahaman SQL dasar dan product analytics\n- Kemampuan komunikasi lintas divisi yang kuat',
    location: 'Jakarta Pusat',
    employment_type: 'FULL_TIME',
    salary_min: 18000000,
    salary_max: 28000000,
    status: 'PUBLISHED',
    review_note: 'Terverifikasi sesuai standar anti-scam.',
    deadline_at: '2026-12-30 23:59:59',
  },
  {
    companyEmail: 'careers@fintechamanah.id',
    title: 'Application Security Analyst',
    description:
      'Melakukan vulnerability assessment, threat modeling, dan review keamanan kode secara berkala.',
    requirements:
      '- Memahami OWASP Top 10, SAST/DAST, dan penetration testing web/API\n- Pengalaman membaca kode Node.js atau Go menjadi nilai tambah\n- Sertifikasi keamanan (CEH/OSCP) diutamakan',
    location: 'Remote (Indonesia)',
    employment_type: 'CONTRACT',
    salary_min: 15000000,
    salary_max: 23000000,
    status: 'PUBLISHED',
    review_note: 'Disetujui.',
    deadline_at: '2026-12-25 23:59:59',
  },
  {
    companyEmail: 'careers@fintechamanah.id',
    title: 'UI/UX Researcher (Part-Time)',
    description:
      'Melakukan user interview dan usability testing bersama merchant UMKM untuk menyempurnakan alur onboarding.',
    requirements:
      '- Pengalaman riset kualitatif & kuantitatif produk digital\n- Mampu menyusun research report yang actionable\n- Bersedia bekerja 20 jam/minggu secara fleksibel',
    location: 'Remote (Indonesia)',
    employment_type: 'PART_TIME',
    salary_min: 5500000,
    salary_max: 8000000,
    status: 'PUBLISHED',
    review_note: 'Disetujui untuk publikasi.',
    deadline_at: '2026-12-22 23:59:59',
  },
  {
    companyEmail: 'hr@cloudmedika.co.id',
    title: 'Mobile Developer (Flutter)',
    description:
      'Mengembangkan aplikasi mobile untuk dokter dan pasien guna memudahkan penjadwalan konsultasi serta akses resep digital.',
    requirements:
      '- Minimal 2 tahun pengalaman Flutter & Dart\n- Memahami state management (Bloc/Riverpod) dan REST API integration\n- Pernah merilis aplikasi ke Play Store / App Store',
    location: 'Bandung',
    employment_type: 'FULL_TIME',
    salary_min: 10000000,
    salary_max: 16000000,
    status: 'PUBLISHED',
    review_note: 'Terverifikasi.',
    deadline_at: '2026-12-31 23:59:59',
  },
  {
    companyEmail: 'hr@cloudmedika.co.id',
    title: 'Frontend Engineer (TypeScript & Tailwind)',
    description:
      'Membangun modul dashboard klinik dan tabel rekam medis yang cepat, bersih, dan mudah digunakan oleh tenaga kesehatan.',
    requirements:
      '- Menguasai React, TypeScript, dan Tailwind CSS\n- Memahami optimasi performa rendering data tabel besar\n- Peduli terhadap detail UI dan aksesibilitas',
    location: 'Yogyakarta',
    employment_type: 'REMOTE',
    salary_min: 9500000,
    salary_max: 14500000,
    status: 'PUBLISHED',
    review_note: 'Disetujui.',
    deadline_at: '2026-12-31 23:59:59',
  },
  {
    companyEmail: 'hr@cloudmedika.co.id',
    title: 'Digital Marketing & Content Specialist',
    description:
      'Merancang kampanye akuisisi klinik B2B melalui SEO, konten edukasi, dan webinar produk.',
    requirements:
      '- Pengalaman minimal 1-2 tahun di B2B SaaS marketing\n- Menguasai SEO copywriting, Google Analytics, dan Meta/LinkedIn Ads\n- Mampu membuat laporan performa kampanye bulanan',
    location: 'Surabaya',
    employment_type: 'FULL_TIME',
    salary_min: 6500000,
    salary_max: 9500000,
    status: 'PUBLISHED',
    review_note: 'Tervalidasi.',
    deadline_at: '2026-12-29 23:59:59',
  },
  {
    companyEmail: 'hr@cloudmedika.co.id',
    title: 'Software Engineering Intern (Backend)',
    description:
      'Program magang berbayar selama 4 bulan untuk membantu tim backend membangun fitur laporan klinik dan integrasi webhook.',
    requirements:
      '- Mahasiswa semester akhir atau fresh graduate Teknik Informatika / Sistem Informasi\n- Memahami dasar JavaScript/Node.js dan SQL\n- Mendapat bimbingan langsung dari Senior Engineer',
    location: 'Bandung',
    employment_type: 'INTERNSHIP',
    salary_min: 3500000,
    salary_max: 5000000,
    status: 'PUBLISHED',
    review_note: 'Program magang tervalidasi.',
    deadline_at: '2026-12-20 23:59:59',
  },
  {
    companyEmail: 'hr@teknologinusantara.id',
    title: 'Technical Writer & API Documentation Specialist',
    description:
      'Menyusun dokumentasi OpenAPI/Swagger, panduan integrasi developer, dan release notes produk enterprise.',
    requirements:
      '- Mampu membaca spesifikasi REST API dan contoh payload JSON\n- Penulisan Bahasa Indonesia dan Inggris yang rapi dan terstruktur\n- Terbiasa menggunakan Markdown / Git',
    location: 'Remote (Indonesia)',
    employment_type: 'PART_TIME',
    salary_min: 5000000,
    salary_max: 7500000,
    status: 'PUBLISHED',
    review_note: 'Disetujui.',
    deadline_at: '2026-12-27 23:59:59',
  },
  {
    companyEmail: 'careers@fintechamanah.id',
    title: 'Data Engineer (ETL & Data Warehouse)',
    description:
      'Membangun pipeline data analitik harian untuk pelaporan transaksi dan deteksi anomali.',
    requirements:
      '- Menguasai Python, SQL tingkat lanjut, dan konsep data warehousing\n- Pengalaman dengan Airflow atau dbt menjadi nilai plus',
    location: 'Jakarta Selatan',
    employment_type: 'FULL_TIME',
    salary_min: 14000000,
    salary_max: 21000000,
    status: 'PENDING_APPROVAL',
    review_note: null,
    deadline_at: '2026-12-31 23:59:59',
  },
  {
    companyEmail: 'hr@cloudmedika.co.id',
    title: 'Customer Success & Onboarding Specialist',
    description:
      'Mendampingi klien klinik baru selama proses migrasi data awal dan pelatihan penggunaan sistem.',
    requirements:
      '- Komunikatif, sabar, dan terbiasa menangani klien B2B\n- Memahami dasar spreadsheet/Excel untuk validasi data migrasi',
    location: 'Jakarta Timur',
    employment_type: 'CONTRACT',
    salary_min: 6000000,
    salary_max: 8500000,
    status: 'PENDING_APPROVAL',
    review_note: null,
    deadline_at: '2026-12-30 23:59:59',
  },
  {
    companyEmail: 'hr@teknologinusantara.id',
    title: 'IT Support & Helpdesk Staff',
    description:
      'Menangani troubleshooting perangkat karyawan serta manajemen akses akun internal.',
    requirements:
      '- Memahami dasar jaringan LAN/Wi-Fi, Windows, dan Linux\n- Bersedia bekerja on-site di kantor Jakarta',
    location: 'Jakarta Selatan',
    employment_type: 'FULL_TIME',
    salary_min: 5000000,
    salary_max: 7000000,
    status: 'CLOSED',
    review_note: 'Posisi sudah terisi dan ditutup oleh perusahaan.',
    deadline_at: '2026-11-15 23:59:59',
  },
];

async function seedVacancies() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const defaultPasswordHash = await bcrypt.hash('CareerFlow123!', 10);

    // Ensure extra verified merchants exist
    for (const entry of EXTRA_MERCHANTS) {
      await conn.query(
        `INSERT INTO users (name, email, password_hash, role, email_verified_at, merchant_status, is_active)
         VALUES (?, ?, ?, 'MERCHANT', NOW(), 'VERIFIED', 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [entry.user.name, entry.user.email, defaultPasswordHash]
      );
      const [[userRow]] = await conn.query('SELECT id FROM users WHERE email = ?', [entry.user.email]);

      await conn.query(
        `INSERT INTO company_profiles (user_id, company_name, industry, description, address, website_url, verification_note)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE company_name = VALUES(company_name)`,
        [
          userRow.id,
          entry.company.company_name,
          entry.company.industry,
          entry.company.description,
          entry.company.address,
          entry.company.website_url,
          entry.company.verification_note,
        ]
      );
    }

    // Map companyEmail -> company_profiles.id
    const [companyRows] = await conn.query(
      `SELECT cp.id AS company_id, u.email
       FROM company_profiles cp
       JOIN users u ON u.id = cp.user_id
       WHERE u.role = 'MERCHANT' AND u.merchant_status = 'VERIFIED'`
    );
    const companyMap = new Map(companyRows.map((row) => [row.email, row.company_id]));

    let insertedCount = 0;
    let skippedCount = 0;

    for (const vac of DUMMY_VACANCIES) {
      const companyId = companyMap.get(vac.companyEmail);
      if (!companyId) {
        console.warn(`Skipping "${vac.title}": verified merchant ${vac.companyEmail} not found.`);
        skippedCount += 1;
        continue;
      }

      const [[existing]] = await conn.query(
        `SELECT id FROM vacancies WHERE company_id = ? AND title = ? LIMIT 1`,
        [companyId, vac.title]
      );

      if (existing) {
        skippedCount += 1;
        continue;
      }

      await conn.query(
        `INSERT INTO vacancies
         (company_id, title, description, requirements, location, employment_type, salary_min, salary_max, status, review_note, deadline_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          companyId,
          vac.title,
          vac.description,
          vac.requirements,
          vac.location,
          vac.employment_type,
          vac.salary_min,
          vac.salary_max,
          vac.status,
          vac.review_note,
          vac.deadline_at,
        ]
      );
      insertedCount += 1;
    }

    await conn.commit();
    console.log(`Dummy vacancies seed completed! Inserted: ${insertedCount}, Skipped (already exists): ${skippedCount}`);
    console.log('Additional verified merchant accounts (Password: CareerFlow123!):');
    console.log('- careers@fintechamanah.id (PT FinTech Amanah Indonesia)');
    console.log('- hr@cloudmedika.co.id (PT Cloud Medika Nusantara)');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
    await pool.end();
  }
}

if (require.main === module) {
  seedVacancies().catch((err) => {
    console.error('Seed vacancies failed:', err);
    process.exit(1);
  });
}

module.exports = { seedVacancies, DUMMY_VACANCIES };
