import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: false,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 15000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: 'test',
      PORT: '3000',
      DATABASE_URL:
        process.env.DATABASE_URL ??
        'postgresql://quiz_test:quiz_test@localhost:5433/quiz_api_test?schema=public',
      JWT_SECRET:
        process.env.JWT_SECRET ?? 'test-jwt-secret-key-must-be-at-least-32-characters-long',
      JWT_EXPIRES_IN: '1d',
      CORS_ORIGIN: '*',
      BCRYPT_SALT_ROUNDS: '10',
      RATE_LIMIT_WINDOW_MS: '900000',
      RATE_LIMIT_AUTH_MAX: '1000',
    },
  },
});
