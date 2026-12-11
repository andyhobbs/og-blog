// Виконується перед кожним тестовим файлом, до імпорту коду застосунку:
// окрема база (PGlite у пам'яті), фікстура фронтенду, без демо-даних.
import path from 'node:path';
import { afterAll } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.DIST_DIR = path.resolve('tests/fixtures/dist');
process.env.SEED_DEMO = 'false';
process.env.SITE_NAME = 'Test Notes';
process.env.BASE_URL = '';
process.env.ENABLE_PREVIEW = 'true';
process.env.SESSION_SECRET = '';

afterAll(async () => {
  const { closeDatabase } = await import('../src/config/database.js');
  await closeDatabase();
});
