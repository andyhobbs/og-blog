// Налаштування Express-застосунку: middleware, маршрути, обробник помилок.
// HTTP-сервер запускає server.js — так застосунок можна тестувати через supertest без прослуховування порту.
import express from 'express';
import { authenticate } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import routes from './routes/index.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true); // коректні протокол і хост за reverse proxy
  app.use(express.json({ limit: '1mb' }));
  app.use(authenticate); // req.user з cookie сесії

  app.use(routes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
