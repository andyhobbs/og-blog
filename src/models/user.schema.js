// Zod-схеми користувачів (CLI scripts/users.js і сервіс).
import { z } from 'zod';

export const ROLES = ['admin', 'user'];

export const usernameSchema = z
  .string({ error: 'Вкажіть логін' })
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.-]{3,32}$/, 'Логін: 3–32 символи, латиниця, цифри, _ . -');

export const passwordSchema = z
  .string({ error: 'Вкажіть пароль' })
  .min(8, 'Пароль щонайменше 8 символів')
  .max(200, 'Пароль задовгий');

export const roleSchema = z.enum(ROLES, { error: `Роль: ${ROLES.join(' або ')}` });
