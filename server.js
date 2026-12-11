// Точка входу: заповнює базу при першому запуску, стартує HTTP-сервер і коректно зупиняється.
import { createApp } from './src/app.js';
import { closeDatabase } from './src/config/database.js';
import { env } from './src/config/env.js';
import { seedDatabase, seedUsers } from './src/services/seed.service.js';
import { importLegacyUploads } from './src/services/upload.service.js';

const seeded = await seedDatabase();
if (seeded.count) console.log(`База заповнена: ${seeded.count} постів (${seeded.source})`);
const users = await seedUsers();
if (users === 'created') console.log('Створено користувача admin / admin123 (лише в режимі розробки)');
if (users === 'missing')
  console.warn('Користувачів немає. Створіть адміністратора: node scripts/users.js add <логін> --role admin');
const uploads = await importLegacyUploads();
if (uploads) console.log(`Обкладинки з диска перенесено в базу: ${uploads}`);

const server = createApp().listen(env.PORT, () => {
  console.log(`${env.SITE_NAME} on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal}: зупиняю сервер…`);
  // Через 10 с завершуємо примусово, якщо якісь з'єднання не закрилися
  const force = setTimeout(() => {
    console.error('Примусове завершення');
    process.exit(1);
  }, 10_000);
  force.unref();

  server.close(async (err) => {
    await closeDatabase().catch((e) => console.error(e));
    if (err) {
      console.error(err);
      process.exit(1);
    }
    process.exit(0);
  });
  server.closeIdleConnections?.();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
