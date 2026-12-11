// Zod-схеми запитів до завантажених файлів.
import { z } from 'zod';

export const uploadParamsSchema = z.object({
  name: z.string().regex(/^[\w.-]+$/, 'Некоректна назва файлу'),
});
