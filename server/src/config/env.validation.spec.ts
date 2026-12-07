import { validateEnv } from './env.validation.js';

const valid = {
  DATABASE_URL: 'mysql://u:p@localhost:3306/db',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'x'.repeat(32),
};

describe('validateEnv', () => {
  it('applies defaults and coerces numbers', () => {
    const env = validateEnv({ ...valid, PORT: '4000' });
    expect(env.PORT).toBe(4000);
    expect(env.BCRYPT_SALT_ROUNDS).toBe(12);
    expect(env.RATE_LIMIT_GENERAL).toBe(60);
    expect(env.RATE_LIMIT_LOGIN).toBe(10);
  });

  it('rejects a short JWT secret', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'short' })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('rejects a missing or non-mysql DATABASE_URL', () => {
    expect(() => validateEnv({ JWT_SECRET: valid.JWT_SECRET })).toThrow(
      /DATABASE_URL/,
    );
    expect(() =>
      validateEnv({ ...valid, DATABASE_URL: 'postgres://x' }),
    ).toThrow(/DATABASE_URL/);
  });

  it('requires a redis URL', () => {
    expect(() => validateEnv({ ...valid, REDIS_URL: 'http://x' })).toThrow(
      /REDIS_URL/,
    );
  });
});
