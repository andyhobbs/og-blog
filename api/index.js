// Точка входу для Vercel: Express-застосунок як serverless-функція (без listen).
// Диск у Vercel тимчасовий — база в /tmp засівається демо-постами при кожному холодному старті.
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/services/seed.service.js';

seedDatabase();

export default createApp();
