import { Router } from 'express';
import { env } from '../config/env.js';
import * as healthController from '../controllers/health.controller.js';
import { notFoundHandler } from '../middleware/errorHandler.js';
import authRoutes from './auth.routes.js';
import commentRoutes from './comment.routes.js';
import mediaRoutes from './media.routes.js';
import pageRoutes from './page.routes.js';
import postRoutes from './post.routes.js';
import previewRoutes from './preview.routes.js';
import statsRoutes from './stats.routes.js';
import uploadRoutes from './upload.routes.js';

const api = Router();
api.use('/auth', authRoutes);
api.use('/posts/:id/comments', commentRoutes);
api.use('/posts', postRoutes);
api.use('/stats', statsRoutes);
api.use('/uploads', uploadRoutes);
if (env.ENABLE_PREVIEW) api.use('/preview', previewRoutes);
api.use(notFoundHandler); // невідомий /api/* — JSON 404, а не сторінка SPA

const router = Router();
router.get('/healthz', healthController.health);
router.use('/api', api);
router.use(mediaRoutes);
router.use(pageRoutes);

export default router;
