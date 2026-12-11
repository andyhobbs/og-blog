// Zod-схеми запитів авторизації.
import { z } from 'zod';

export const loginBodySchema = z.object({
  username: z.string({ error: 'Вкажіть логін' }).trim().min(1, 'Вкажіть логін').max(100),
  password: z.string({ error: 'Вкажіть пароль' }).min(1, 'Вкажіть пароль').max(200),
});
