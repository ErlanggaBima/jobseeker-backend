const bcrypt = require('bcryptjs');
const { pool } = require('../../src/config/db');

async function seed() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const defaultPasswordHash = await bcrypt.hash('CareerFlow123!', 10);

    // 1. Seed SUPER_ADMIN
    await conn.query(
      `INSERT INTO users (name, email, password_hash, role, email_verified_at, merchant_status, is_active)
       VALUES (?, ?, ?, 'SUPER_ADMIN', NOW(), NULL, 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      ['Super Admin CareerFlow', 'admin@careerflow.id', defaultPasswordHash]
    );
    const [[adminUser]] = await conn.query('SELECT id FROM users WHERE email = ?', ['admin@careerflow.id']);

    // 2. Seed Verified Merchant
    await conn.query(
      `INSERT INTO users (name, email, password_hash, role, email_verified_at, merchant_status, is_active)
       VALUES (?, ?, ?, 'MERCHANT', NOW(), 'VERIFIED', 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      ['HRD PT Teknologi Nusantara', 'hr@teknologinusantara.id', defaultPasswordHash]
    );
    const [[verifiedMerchant]] = await conn.query('SELECT id FROM users WHERE email = ?', [
      'hr@teknologinusantara.id',
    ]);

    await conn.query(
      `INSERT INTO company_profiles (user_id, company_name, industry, description, address, website_url, verification_note)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE company_name = VALUES(company_name)`,
      [
        verifiedMerchant.id,
        'PT Teknologi Nusantara',
        'Software & Cloud Engineering',
        'Perusahaan teknologi nasional yang membangun platform layanan keuangan dan enterprise cloud di Indonesia.',
        'Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan',
        'https://teknologinusantara.id',
        'Dokumen NIB dan NPWP perusahaan telah diverifikasi oleh Super Admin.',
      ]
    );
    const [[verifiedCompany]] = await conn.query('SELECT id FROM company_profiles WHERE user_id = ?', [
      verifiedMerchant.id,
    ]);

    // 3. Seed Pending Verification Merchant
    await conn.query(
      `INSERT INTO users (name, email, password_hash, role, email_verified_at, merchant_status, is_active)
       VALUES (?, ?, ?, 'MERCHANT', NOW(), 'PENDING_VERIFICATION', 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      ['Talent Team Kreasi Digital', 'talent@kreasidigital.co.id', defaultPasswordHash]
    );
    const [[pendingMerchant]] = await conn.query('SELECT id FROM users WHERE email = ?', [
      'talent@kreasidigital.co.id',
    ]);

    await conn.query(
      `INSERT INTO company_profiles (user_id, company_name, industry, description, address, website_url)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE company_name = VALUES(company_name)`,
      [
        pendingMerchant.id,
        'CV Kreasi Digital Mandiri',
        'Digital Agency & Design',
        'Agensi produk digital yang fokus pada UI/UX design dan pengembangan aplikasi web modern.',
        'Jl. Dago No. 88, Bandung',
        'https://kreasidigital.co.id',
      ]
    );

    // 4. Seed Job Seekers
    await conn.query(
      `INSERT INTO users (name, email, password_hash, role, email_verified_at, merchant_status, is_active)
       VALUES (?, ?, ?, 'JOB_SEEKER', NOW(), NULL, 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      ['Budi Santoso', 'budi.seeker@careerflow.id', defaultPasswordHash]
    );
    const [[seeker1]] = await conn.query('SELECT id FROM users WHERE email = ?', ['budi.seeker@careerflow.id']);

    await conn.query(
      `INSERT INTO job_seeker_profiles (user_id, headline, phone, location, summary)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE headline = VALUES(headline)`,
      [
        seeker1.id,
        'Full-Stack JavaScript & Node.js Engineer',
        '081234567890',
        'Jakarta Selatan',
        'Berpengalaman 3 tahun membangun aplikasi REST API Node.js, MySQL, dan React/Next.js.',
      ]
    );
    const [[seeker1Profile]] = await conn.query('SELECT id FROM job_seeker_profiles WHERE user_id = ?', [seeker1.id]);

    const [[skillCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM seeker_skills WHERE profile_id = ?', [
      seeker1Profile.id,
    ]);
    if (skillCount.cnt === 0) {
      await conn.query('INSERT INTO seeker_skills (profile_id, skill_name) VALUES (?, ?), (?, ?), (?, ?)', [
        seeker1Profile.id,
        'Node.js',
        seeker1Profile.id,
        'React / Next.js',
        seeker1Profile.id,
        'MySQL',
      ]);
      await conn.query(
        `INSERT INTO seeker_experiences (profile_id, company, role, start_date, end_date, description)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          seeker1Profile.id,
          'PT Solusi Data Indonesia',
          'Backend Developer',
          '2023-02-01',
          null,
          'Mengembangkan layanan API berbasis ExpressJS dan optimasi query MySQL.',
        ]
      );
      await conn.query(
        `INSERT INTO seeker_educations (profile_id, institution, degree, field_of_study, start_year, end_year)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [seeker1Profile.id, 'Institut Teknologi Bandung', 'S1', 'Teknik Informatika', 2018, 2022]
      );
    }

    await conn.query(
      `INSERT INTO users (name, email, password_hash, role, email_verified_at, merchant_status, is_active)
       VALUES (?, ?, ?, 'JOB_SEEKER', NOW(), NULL, 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      ['Siti Rahmawati', 'siti.seeker@careerflow.id', defaultPasswordHash]
    );

    // 5. Seed Sample Vacancies (only if empty for verifiedCompany)
    const [[vacancyCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM vacancies WHERE company_id = ?', [
      verifiedCompany.id,
    ]);

    if (vacancyCount.cnt === 0) {
      const sampleVacancies = [
        {
          title: 'Senior Backend Engineer (Node.js & MySQL)',
          description:
            'Merancang dan memelihara arsitektur Modular Monolith SOA yang scalable dan aman dari kerentanan web modern.',
          requirements:
            '- Minimal 3 tahun pengalaman Node.js & ExpressJS\n- Menguasai MySQL InnoDB, indexing, dan optimasi query\n- Memahami keamanan JWT & REST API',
          location: 'Jakarta Selatan',
          employment_type: 'FULL_TIME',
          salary_min: 14000000,
          salary_max: 22000000,
          status: 'PUBLISHED',
          review_note: 'Lowongan tervalidasi sesuai standar anti-scam.',
          deadline_at: '2026-12-31 23:59:59',
        },
        {
          title: 'Frontend Engineer (React & Next.js)',
          description:
            'Membangun antarmuka dashboard enterprise yang responsif, aksesibel, dan konsisten dengan design system.',
          requirements:
            '- Menguasai React 19, Next.js App Router, dan Tailwind CSS\n- Terbiasa integrasi REST API asinkron dengan Axios',
          location: 'Remote (Indonesia)',
          employment_type: 'REMOTE',
          salary_min: 11000000,
          salary_max: 17000000,
          status: 'PUBLISHED',
          review_note: 'Disetujui untuk publikasi.',
          deadline_at: '2026-12-31 23:59:59',
        },
        {
          title: 'UI/UX Product Designer',
          description:
            'Merancang alur pengguna end-to-end serta mengelola token komponen design system CareerFlow.',
          requirements:
            '- Portofolio produk web/mobile di Figma\n- Pemahaman kuat tentang usability testing',
          location: 'Bandung',
          employment_type: 'CONTRACT',
          salary_min: 8000000,
          salary_max: 12000000,
          status: 'PENDING_APPROVAL',
          review_note: null,
          deadline_at: '2026-12-25 23:59:59',
        },
        {
          title: 'Data Analyst Intern',
          description:
            'Membantu tim produk menganalisis metrik rekrutmen dan membuat laporan SQL mingguan.',
          requirements: '- Mahasiswa tingkat akhir / fresh graduate\n- Menguasai dasar SQL & Excel',
          location: 'Jakarta Pusat',
          employment_type: 'INTERNSHIP',
          salary_min: 3000000,
          salary_max: 4500000,
          status: 'REJECTED',
          review_note: 'Mohon lengkapi detail durasi magang dan kompensasi uang saku pada deskripsi.',
          deadline_at: '2026-12-20 23:59:59',
        },
      ];

      const insertedIds = [];
      for (const vac of sampleVacancies) {
        const [res] = await conn.query(
          `INSERT INTO vacancies
           (company_id, title, description, requirements, location, employment_type, salary_min, salary_max, status, review_note, deadline_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            verifiedCompany.id,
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
        insertedIds.push({ id: res.insertId, status: vac.status });
      }

      const publishedFirst = insertedIds.find((v) => v.status === 'PUBLISHED');
      if (publishedFirst) {
        await conn.query(
          `INSERT INTO applications (vacancy_id, job_seeker_id, status, cover_letter, merchant_note)
           VALUES (?, ?, 'INTERVIEW', ?, ?)
           ON DUPLICATE KEY UPDATE status = VALUES(status)`,
          [
            publishedFirst.id,
            seeker1.id,
            'Saya sangat tertarik bergabung sebagai Senior Backend Engineer dengan pengalaman 3 tahun di Node.js & MySQL.',
            'Kandidat lolos screening CV, dijadwalkan wawancara teknis.',
          ]
        );

        await conn.query(
          `INSERT IGNORE INTO saved_vacancies (job_seeker_id, vacancy_id) VALUES (?, ?)`,
          [seeker1.id, publishedFirst.id]
        );
      }

      await conn.query(
        `INSERT INTO activity_logs (actor_id, action, entity_type, entity_id)
         VALUES (?, 'SEED_INITIAL_DATA', 'SYSTEM', NULL)`,
        [adminUser.id]
      );
    }

    await conn.commit();
    console.log('Seed completed successfully!');
    console.log('Demo accounts (Password: CareerFlow123!):');
    console.log('- SUPER_ADMIN : admin@careerflow.id');
    console.log('- MERCHANT (VERIFIED) : hr@teknologinusantara.id');
    console.log('- MERCHANT (PENDING)  : talent@kreasidigital.co.id');
    console.log('- JOB_SEEKER : budi.seeker@careerflow.id');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
    await pool.end();
  }
}

if (require.main === module) {
  seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

module.exports = { seed };
