import express, { Router } from 'express';
import * as uploadController from '../controllers/upload.controller.js';
import { requireAdmin } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { MAX_UPLOAD_BYTES } from '../services/upload.service.js';

const router = Router();

router.post(
  '/',
  requireAdmin,
  rateLimit({ windowMs: 60_000, max: 20 }),
  express.raw({ type: 'image/*', limit: MAX_UPLOAD_BYTES }),
  uploadController.create,
);

export default router;
