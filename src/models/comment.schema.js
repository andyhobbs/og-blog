// Zod-схеми запитів для коментарів
import { z } from 'zod';

export const commentBodySchema = z.object({
  author: z.string().trim().max(80, 'Не довше 80 символів').default(''),
  body: z.string({ error: 'Напишіть коментар' }).trim().min(1, 'Напишіть коментар').max(5000, 'Не довше 5000 символів'),
  // відповідь на інший коментар; без parentId — коментар верхнього рівня
  parentId: z.number({ error: 'Некоректний коментар' }).int().positive().nullable().default(null),
});
