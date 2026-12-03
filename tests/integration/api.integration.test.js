const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/config/db');
const { migrate } = require('../../database/migrate');
const JwtAccessUtility = require('../../src/services/utility/JwtAccessUtility');
const TokenEntityService = require('../../src/services/entity/TokenEntityService');

describe('CareerFlow Critical Integration Scenarios (PRD Section 8)', () => {
  const uniqueSuffix = Date.now();
  const seekerEmail = `seeker.${uniqueSuffix}@test.careerflow.id`;
  const merchantEmail = `merchant.${uniqueSuffix}@test.careerflow.id`;
  const adminEmail = `admin.${uniqueSuffix}@test.careerflow.id`;
  const password = 'Password123';

  let seekerToken;
  let merchantToken;
  let merchantUserId;
  let adminToken;
  let vacancyId;

  beforeAll(async () => {
    await migrate();
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, email_verified_at, is_active)
       VALUES (?, ?, ?, 'SUPER_ADMIN', NOW(), 1)`,
      ['Test Super Admin', adminEmail, hash]
    );
  });

  afterAll(async () => {
    await pool.query('DELETE FROM users WHERE email IN (?, ?, ?)', [
      seekerEmail,
      merchantEmail,
      adminEmail,
    ]);
    await pool.end();
  });

  test('1. Register + Verify Email + Login Job Seeker activates account immediately', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Test Seeker',
      email: seekerEmail,
      password,
      role: 'JOB_SEEKER',
    });
    expect(regRes.status).toBe(201);
    const seekerId = regRes.body.data.user.id;

    // Issue deterministic verification token directly for test assertion
    const rawToken = JwtAccessUtility.generateOpaqueToken();
    await TokenEntityService.createToken({
      userId: seekerId,
      tokenType: 'EMAIL_VERIFY',
      tokenHash: JwtAccessUtility.hashToken(rawToken),
      expiresAt: new Date(Date.now() + 3600000),
    });

    const verifyRes = await request(app).post('/api/v1/auth/verify-email').send({ token: rawToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.email_verified_at).toBeTruthy();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: seekerEmail,
      password,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    seekerToken = loginRes.body.data.accessToken;
  });

  test('2. Unverified Merchant is blocked (403) when posting vacancy, allowed after Super Admin validation', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Test HR',
      email: merchantEmail,
      password,
      role: 'MERCHANT',
      companyName: `PT Test AntiScam ${uniqueSuffix}`,
    });
    expect(regRes.status).toBe(201);
    merchantUserId = regRes.body.data.user.id;

    const rawToken = JwtAccessUtility.generateOpaqueToken();
    await TokenEntityService.createToken({
      userId: merchantUserId,
      tokenType: 'EMAIL_VERIFY',
      tokenHash: JwtAccessUtility.hashToken(rawToken),
      expiresAt: new Date(Date.now() + 3600000),
    });
    await request(app).post('/api/v1/auth/verify-email').send({ token: rawToken });

    const merchantLogin = await request(app).post('/api/v1/auth/login').send({
      email: merchantEmail,
      password,
    });
    expect(merchantLogin.status).toBe(200);
    merchantToken = merchantLogin.body.data.accessToken;

    // Blocked 403 before Super Admin validation
    const blockedPost = await request(app)
      .post('/api/v1/merchant/vacancies')
      .set('Authorization', `Bearer ${merchantToken}`)
      .send({
        title: 'Backend Developer',
        description: 'Membuat layanan API terstruktur.',
        requirements: 'Node.js, MySQL',
        location: 'Jakarta',
        employmentType: 'FULL_TIME',
      });
    expect(blockedPost.status).toBe(403);

    // Admin logs in and validates Merchant
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: adminEmail,
      password,
    });
    adminToken = adminLogin.body.data.accessToken;

    const validateRes = await request(app)
      .patch(`/api/v1/admin/merchants/${merchantUserId}/validation`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED', verificationNote: 'NIB Valid' });
    expect(validateRes.status).toBe(200);

    // Merchant can now create vacancy (status starts as PENDING_APPROVAL)
    const createRes = await request(app)
      .post('/api/v1/merchant/vacancies')
      .set('Authorization', `Bearer ${merchantToken}`)
      .send({
        title: 'Backend Developer',
        description: 'Membuat layanan API terstruktur.',
        requirements: 'Node.js, MySQL',
        location: 'Jakarta',
        employmentType: 'FULL_TIME',
        salaryMin: 10000000,
        salaryMax: 15000000,
      });
    expect(createRes.status).toBe(201);
    vacancyId = createRes.body.data.vacancy.id;
    expect(createRes.body.data.vacancy.status).toBe('PENDING_APPROVAL');

    // Hidden from public GET /vacancies before Admin approval
    const publicBefore = await request(app).get('/api/v1/vacancies');
    expect(publicBefore.body.data.items.some((v) => v.id === vacancyId)).toBe(false);
  });

  test('3. Super Admin rejects -> Merchant edits (auto-reset PENDING_APPROVAL) -> Admin approves (PUBLISHED)', async () => {
    const rejectRes = await request(app)
      .patch(`/api/v1/admin/vacancies/${vacancyId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'REJECTED', reviewNote: 'Mohon perjelas tanggung jawab.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.vacancy.status).toBe('REJECTED');

    const resubmitRes = await request(app)
      .put(`/api/v1/merchant/vacancies/${vacancyId}`)
      .set('Authorization', `Bearer ${merchantToken}`)
      .send({
        title: 'Backend Developer (Updated)',
        description: 'Membuat layanan API Node.js SOA Modular Monolith dan optimasi MySQL.',
        requirements: 'Node.js, Express, MySQL',
        location: 'Jakarta',
        employmentType: 'FULL_TIME',
      });
    expect(resubmitRes.status).toBe(200);
    expect(resubmitRes.body.data.vacancy.status).toBe('PENDING_APPROVAL');

    const approveRes = await request(app)
      .patch(`/api/v1/admin/vacancies/${vacancyId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PUBLISHED', reviewNote: 'Disetujui' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.vacancy.status).toBe('PUBLISHED');
  });

  test('4. Job Seeker applies once (201) and duplicate apply returns 409 Conflict + bookmark works', async () => {
    const bookmarkRes = await request(app)
      .post(`/api/v1/vacancies/${vacancyId}/bookmark`)
      .set('Authorization', `Bearer ${seekerToken}`);
    expect(bookmarkRes.status).toBe(201);

    const firstApply = await request(app)
      .post(`/api/v1/vacancies/${vacancyId}/applications`)
      .set('Authorization', `Bearer ${seekerToken}`)
      .send({ coverLetter: 'Saya siap berkontribusi.' });
    expect(firstApply.status).toBe(201);

    const dupApply = await request(app)
      .post(`/api/v1/vacancies/${vacancyId}/applications`)
      .set('Authorization', `Bearer ${seekerToken}`)
      .send({ coverLetter: 'Melamar kedua kali.' });
    expect(dupApply.status).toBe(409);
  });

  test('5. Password reset returns 202 anti-enumeration and confirm validates token in body', async () => {
    const unknownReset = await request(app)
      .post('/api/v1/password-resets')
      .send({ email: 'tidak.ada@careerflow.id' });
    expect(unknownReset.status).toBe(202);

    const knownReset = await request(app)
      .post('/api/v1/password-resets')
      .send({ email: seekerEmail });
    expect(knownReset.status).toBe(202);

    const rawResetToken = JwtAccessUtility.generateOpaqueToken();
    const [[seekerRow]] = await pool.query('SELECT id FROM users WHERE email = ?', [seekerEmail]);
    await TokenEntityService.createToken({
      userId: seekerRow.id,
      tokenType: 'PASSWORD_RESET',
      tokenHash: JwtAccessUtility.hashToken(rawResetToken),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });

    const confirmRes = await request(app)
      .post('/api/v1/password-resets/confirm')
      .send({ token: rawResetToken, newPassword: 'NewPassword123' });
    expect(confirmRes.status).toBe(200);

    const reuseRes = await request(app)
      .post('/api/v1/password-resets/confirm')
      .send({ token: rawResetToken, newPassword: 'AnotherPassword123' });
    expect(reuseRes.status).toBe(410);
  });
});
