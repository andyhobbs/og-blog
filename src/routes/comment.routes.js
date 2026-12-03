import { Router } from 'express';
import * as commentController from '../controllers/comment.controller.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { commentBodySchema } from '../models/comment.schema.js';
import { postIdParamsSchema } from '../models/post.schema.js';

// Монтується на /api/posts/:id/comments — mergeParams дає доступ до :id
const router = Router({ mergeParams: true });

router.get('/', validate({ params: postIdParamsSchema }), commentController.list);
router.post(
  '/',
  rateLimit({ windowMs: 60_000, max: 10 }),
  validate({ params: postIdParamsSchema, body: commentBodySchema }),
  commentController.create,
);

export default router;
