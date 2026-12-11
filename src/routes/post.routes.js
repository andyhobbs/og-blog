import { Router } from 'express';
import * as postController from '../controllers/post.controller.js';
import { requireAdmin } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { postBodySchema, postIdParamsSchema, postListQuerySchema, postPatchSchema } from '../models/post.schema.js';

const router = Router();
// Читати може будь-хто, змінювати — лише адміністратор
const writeLimit = [requireAdmin, rateLimit({ windowMs: 60_000, max: 60 })];

router.get('/', validate({ query: postListQuerySchema }), postController.list);
router.get('/:id', validate({ params: postIdParamsSchema }), postController.get);
router.post('/', writeLimit, validate({ body: postBodySchema }), postController.create);
router.put('/:id', writeLimit, validate({ params: postIdParamsSchema, body: postBodySchema }), postController.replace);
router.patch('/:id', writeLimit, validate({ params: postIdParamsSchema, body: postPatchSchema }), postController.patch);
router.delete('/:id', writeLimit, validate({ params: postIdParamsSchema }), postController.remove);

export default router;
