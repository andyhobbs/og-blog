import express, { Router } from 'express';
import { env } from '../config/env.js';
import * as mediaController from '../controllers/media.controller.js';
import { validate } from '../middleware/validate.js';
import { postIdParamsSchema } from '../models/post.schema.js';

const router = Router();

// OG-зображення — для ботів (посилання на них є лише в og:image / twitter:image)
router.get('/og/site.png', mediaController.siteOgImage);
router.get('/og/posts/:id.png', validate({ params: postIdParamsSchema }), mediaController.postOgImage);

// Обкладинки для сайту: загальні згенеровані та завантажені користувачами
router.get('/covers/posts/:id.svg', validate({ params: postIdParamsSchema }), mediaController.postCover);
router.use('/uploads', express.static(env.UPLOADS_DIR, { maxAge: '30d', immutable: true, fallthrough: false }));

export default router;
