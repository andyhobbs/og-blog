import { defineConfig } from 'vitest/config';

// Окремо від vite.config.js: той налаштований на фронтенд (root: web)
export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
    setupFiles: ['tests/setup.js'],
    pool: 'forks', // better-sqlite3 — нативний модуль, окремі процеси надійніші за потоки
  },
});
