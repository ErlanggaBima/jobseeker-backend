jest.mock('../../src/config/db', () => ({
  pool: {
    query: jest.fn(),
  },
  withTransaction: jest.fn(async (cb) => cb({ query: jest.fn() })),
  pingDatabase: jest.fn(async () => true),
}));

const { pool } = require('../../src/config/db');
const AccountEntityService = require('../../src/services/entity/AccountEntityService');
const CompanyProfileEntityService = require('../../src/services/entity/CompanyProfileEntityService');
const VacancyEntityService = require('../../src/services/entity/VacancyEntityService');
const ApplicationEntityService = require('../../src/services/entity/ApplicationEntityService');
const AppError = require('../../src/utils/AppError');

describe('Entity Services Core Operations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('AccountEntityService.createUser throws 409 on ER_DUP_ENTRY', async () => {
    const dupErr = new Error('Duplicate');
    dupErr.code = 'ER_DUP_ENTRY';
    pool.query.mockRejectedValueOnce(dupErr);

    await expect(
      AccountEntityService.createUser({
        name: 'Dup User',
        email: 'dup@careerflow.id',
        passwordHash: 'hash',
        role: 'JOB_SEEKER',
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  test('CompanyProfileEntityService.getById throws 404 when company does not exist', async () => {
    pool.query.mockResolvedValueOnce([[]]);

    await expect(CompanyProfileEntityService.getById(999)).rejects.toThrow(AppError);
  });

  test('VacancyEntityService.createVacancy inserts with PENDING_APPROVAL and returns details', async () => {
    pool.query
      .mockResolvedValueOnce([{ insertId: 15 }])
      .mockResolvedValueOnce([
        [
          {
            id: 15,
            company_id: 2,
            title: 'QA Engineer',
            status: 'PENDING_APPROVAL',
            isSaved: 0,
            hasApplied: 0,
          },
        ],
      ]);

    const vacancy = await VacancyEntityService.createVacancy({
      companyId: 2,
      title: 'QA Engineer',
      description: 'Menulis automated test suite.',
      requirements: 'Jest, Playwright',
      location: 'Jakarta',
      employmentType: 'FULL_TIME',
    });

    expect(vacancy.id).toBe(15);
    expect(vacancy.status).toBe('PENDING_APPROVAL');
    expect(pool.query.mock.calls[0][0]).toContain("'PENDING_APPROVAL'");
  });

  test('ApplicationEntityService.createApplication throws 409 on duplicate application', async () => {
    const dupErr = new Error('Duplicate');
    dupErr.code = 'ER_DUP_ENTRY';
    pool.query.mockRejectedValueOnce(dupErr);

    await expect(
      ApplicationEntityService.createApplication({
        vacancyId: 10,
        jobSeekerId: 5,
        coverLetter: 'Halo HRD',
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});
