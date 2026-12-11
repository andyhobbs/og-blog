// Єдине місце, де читається process.env. Решта коду імпортує перевірений об'єкт `env`.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const boolean = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(8000),
    // Публічна адреса сайту для абсолютних URL в og:image. Порожньо — береться з заголовків запиту.
    BASE_URL: z
      .union([z.literal(''), z.url({ protocol: /^https?$/ })])
      .default('')
      .transform((v) => v.replace(/\/$/, '')),
    SITE_NAME: z.string().trim().min(1).default('Dev Notes'),
    SITE_TAGLINE: z.string().trim().default('Нотатки про бекенд, DevOps і фронтенд: практика, граблі, цифри'),
    // PostgreSQL (Neon на Vercel підставляє його сам). Порожньо — вбудований PGlite у DATA_DIR/pgdata (лише розробка)
    DATABASE_URL: z
      .union([z.literal(''), z.url({ protocol: /^postgres(ql)?$/, error: 'Очікується postgres://…' })])
      .default(''),
    // Файли PGlite (без DATABASE_URL) і завантажені обкладинки старих версій (DATA_DIR/uploads — імпортуються в базу).
    // На Vercel (VERCEL=1) диск проєкту лише для читання — тимчасовий /tmp
    DATA_DIR: z.string().default(process.env.VERCEL ? '/tmp/og-blog' : path.join(ROOT, 'data')),
    DIST_DIR: z.string().default(path.join(ROOT, 'dist')),
    FONT_DIR: z.string().default(path.join(ROOT, 'fonts')),
    // /api/preview ходить за довільними URL — на публічному сервері варто вимкнути
    ENABLE_PREVIEW: boolean.default(true),
    // Демо-пости при першому запуску з порожньою базою
    SEED_DEMO: boolean.default(true),
  })
  .refine((e) => e.NODE_ENV !== 'production' || e.DATABASE_URL, {
    path: ['DATABASE_URL'],
    message: "У production обов'язковий (PGlite — лише для розробки й тестів)",
  });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Некоректні змінні оточення:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const env = Object.freeze({
  ...parsed.data,
  DATA_DIR: path.resolve(parsed.data.DATA_DIR),
  DIST_DIR: path.resolve(parsed.data.DIST_DIR),
  FONT_DIR: path.resolve(parsed.data.FONT_DIR),
  UPLOADS_DIR: path.join(path.resolve(parsed.data.DATA_DIR), 'uploads'),
  isTest: parsed.data.NODE_ENV === 'test',
});
