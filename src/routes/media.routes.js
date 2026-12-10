import express, { Router } from 'express';
import { env } from '../config/env.js';
import * as mediaController from '../controllers/media.controller.js';
import { validate } from '../middleware/validate.js';
import { postIdParamsSchema } from '../models/post.schema.js';

const router = Router();

// Лого та іконки сайту (генеруються з одного SVG у brand.service.js)
router.get(['/logo.svg', '/favicon.svg'], mediaController.logo);
router.get('/favicon.ico', mediaController.favicon);
router.get('/apple-touch-icon.png', mediaController.appleTouchIcon);

// OG-зображення — для ботів (посилання на них є лише в og:image / twitter:image)
router.get('/og/site.png', mediaController.siteOgImage);
router.get('/og/posts/:id.png', validate({ params: postIdParamsSchema }), mediaController.postOgImage);

// Обкладинки для сайту: загальні згенеровані та завантажені користувачами
router.get('/covers/posts/:id.svg', validate({ params: postIdParamsSchema }), mediaController.postCover);
router.use('/uploads', express.static(env.UPLOADS_DIR, { maxAge: '30d', immutable: true, fallthrough: false }));

export default router;
