import { Router } from 'express';
import { z } from 'zod';
import * as previewController from '../controllers/preview.controller.js';
import { requireAdmin } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const querySchema = z.object({
  url: z.string({ error: 'Вкажіть посилання' }).trim().min(1, 'Вкажіть посилання').max(2048, 'Посилання задовге'),
});

// Сервер ходить за довільними URL — інструмент лише для адміністратора
router.get(
  '/',
  requireAdmin,
  rateLimit({ windowMs: 60_000, max: 30 }),
  validate({ query: querySchema }),
  previewController.inspect,
);

export default router;
