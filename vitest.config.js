import { defineConfig } from 'vitest/config';

// Окремо від vite.config.js: той налаштований на фронтенд (root: web)
export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
    setupFiles: ['tests/setup.js'],
    pool: 'forks', // кожен файл — окремий процес зі своїм PGlite у пам'яті (DATABASE_URL у тестах порожній)
  },
});
