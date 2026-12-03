import path from 'node:path';
import express, { Router } from 'express';
import { env } from '../config/env.js';
import * as pageController from '../controllers/page.controller.js';

const router = Router();

// Зібрані файли мають хеш в імені — кешуємо надовго; відсутній файл — 404, а не index.html
router.use(
  '/assets',
  express.static(path.join(env.DIST_DIR, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }),
);
router.use(express.static(env.DIST_DIR, { index: false }));

// Будь-який інший GET — сторінка SPA з OG-тегами для цього шляху
router.get('/{*path}', pageController.render);

export default router;
