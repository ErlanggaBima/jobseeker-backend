const JwtAccessUtility = require('../../src/services/utility/JwtAccessUtility');
const AppError = require('../../src/utils/AppError');

describe('JwtAccessUtility', () => {
  const sampleUser = {
    id: 42,
    role: 'MERCHANT',
    merchant_status: 'VERIFIED',
  };

  test('signs and verifies access token payload', () => {
    const token = JwtAccessUtility.signAccessToken(sampleUser);
    const decoded = JwtAccessUtility.verifyAccessToken(token);

    expect(decoded.sub).toBe(42);
    expect(decoded.role).toBe('MERCHANT');
    expect(decoded.merchant_status).toBe('VERIFIED');
  });

  test('signs and verifies refresh token payload', () => {
    const refresh = JwtAccessUtility.signRefreshToken(sampleUser);
    const decoded = JwtAccessUtility.verifyRefreshToken(refresh);

    expect(decoded.sub).toBe(42);
    expect(typeof decoded.jti).toBe('string');
  });

  test('throws 401 AppError for tampered access token', () => {
    expect(() => JwtAccessUtility.verifyAccessToken('invalid.jwt.token')).toThrow(AppError);
  });

  test('produces deterministic SHA-256 hash for opaque tokens', () => {
    const raw = JwtAccessUtility.generateOpaqueToken();
    const h1 = JwtAccessUtility.hashToken(raw);
    const h2 = JwtAccessUtility.hashToken(raw);

    expect(raw).toHaveLength(64);
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(raw);
  });
});
