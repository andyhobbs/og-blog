// Zod-схеми запитів, пов'язаних з постами. Використовуються в middleware validate() на рівні маршрутів.
import { z } from 'zod';

const COVER_UPLOAD = /^\/uploads\/[\w.-]+$/;
const COVER_URL = /^https:\/\/\S+$/;

const tags = z
  .union([z.array(z.string()), z.string()], { error: 'Теги: рядок через кому або масив' })
  .transform((value) =>
    // без порожніх і дублікатів (на фронтенді тег — ключ у {#each})
    [
      ...new Set(
        (Array.isArray(value) ? value : value.split(',')).map((t) => t.trim().replace(/^#/, '')).filter(Boolean),
      ),
    ],
  )
  .pipe(z.array(z.string().max(30, 'Тег не довше 30 символів')).max(5, 'Не більше 5 тегів'));

const fields = {
  title: z
    .string({ error: "Заголовок обов'язковий" })
    .trim()
    .min(1, "Заголовок обов'язковий")
    .max(200, 'Не довше 200 символів'),
  excerpt: z.string().trim().max(300, 'Не довше 300 символів'),
  body: z.string().trim().max(100_000, 'Текст завеликий'),
  author: z.string().trim().max(80, 'Не довше 80 символів'),
  cover: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || COVER_UPLOAD.test(v) || COVER_URL.test(v),
      'Обкладинка: завантажений файл або https-посилання',
    ),
  tags,
};

// POST і PUT: повний набір полів (відсутні необов'язкові стають порожніми)
export const postBodySchema = z.object({
  title: fields.title,
  excerpt: fields.excerpt.default(''),
  body: fields.body.default(''),
  author: fields.author.default(''),
  cover: fields.cover.default(''),
  tags: fields.tags.default([]),
});

// PATCH: лише передані поля
export const postPatchSchema = z
  .object(fields)
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, 'Передайте хоча б одне поле');

export const postIdParamsSchema = z.object({
  id: z.coerce.number({ error: 'Некоректний id' }).int('Некоректний id').positive('Некоректний id'),
});

export const postListQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Сторінка від 1').default(1),
  limit: z.coerce.number().int().min(1).max(50, 'Не більше 50 на сторінку').default(12),
  q: z.string().trim().max(100, 'Запит не довше 100 символів').default(''),
  tag: z.string().trim().max(30).default(''),
});
