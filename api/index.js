// Точка входу для Vercel: Express-застосунок як serverless-функція (без listen).
// База — Neon Postgres (DATABASE_URL від інтеграції Vercel). На холодному старті лише міграції схеми,
// без демо-даних: продакшн-база заповнюється тільки через API.
import { createApp } from '../src/app.js';
import { migrateDatabase } from '../src/config/database.js';

await migrateDatabase();

export default createApp();
