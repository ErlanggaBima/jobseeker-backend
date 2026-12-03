const ValidationUtility = require('../../src/services/utility/ValidationUtility');
const AppError = require('../../src/utils/AppError');

describe('ValidationUtility', () => {
  test('accepts valid JOB_SEEKER registration payload', () => {
    const result = ValidationUtility.validate(ValidationUtility.schemas.registerSchema, {
      name: 'Budi Santoso',
      email: 'BUDI@example.com',
      password: 'Password1',
      role: 'JOB_SEEKER',
    });

    expect(result.email).toBe('budi@example.com');
    expect(result.role).toBe('JOB_SEEKER');
  });

  test('rejects MERCHANT registration without companyName', () => {
    expect(() =>
      ValidationUtility.validate(ValidationUtility.schemas.registerSchema, {
        name: 'HR Team',
        email: 'hr@company.com',
        password: 'Password1',
        role: 'MERCHANT',
      })
    ).toThrow(AppError);
  });

  test('rejects vacancy where salaryMin exceeds salaryMax', () => {
    expect(() =>
      ValidationUtility.validate(ValidationUtility.schemas.vacancyPayloadSchema, {
        title: 'Backend Engineer',
        description: 'Membangun REST API Node.js yang handal.',
        requirements: 'Node.js, MySQL, ExpressJS',
        location: 'Jakarta',
        employmentType: 'FULL_TIME',
        salaryMin: 20000000,
        salaryMax: 10000000,
      })
    ).toThrow(AppError);
  });

  test('requires reviewNote when rejecting vacancy', () => {
    expect(() =>
      ValidationUtility.validate(ValidationUtility.schemas.vacancyReviewSchema, {
        status: 'REJECTED',
        reviewNote: 'no',
      })
    ).toThrow(AppError);
  });
});
