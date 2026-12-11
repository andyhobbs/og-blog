import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { loginBodySchema } from '../models/auth.schema.js';

const router = Router();

// Жорсткий ліміт на вхід — проти підбору пароля
router.post(
  '/login',
  rateLimit({ windowMs: 15 * 60_000, max: 10 }),
  validate({ body: loginBodySchema }),
  authController.login,
);
router.post('/logout', authController.logout);
router.get('/me', authController.me);

export default router;
