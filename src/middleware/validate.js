import { AppError } from '../utils/AppError.js';

const PARTS = ['params', 'query', 'body'];

/**
 * Валідація запиту Zod-схемами до контролера.
 * Результат кладеться в req.validated = { params, query, body } (в Express 5 req.query лише для читання).
 * @param {{ params?: import('zod').ZodType, query?: import('zod').ZodType, body?: import('zod').ZodType }} schemas
 */
export const validate = (schemas) => (req, res, next) => {
  const validated = {};
  const details = {};

  for (const part of PARTS) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (result.success) {
      validated[part] = result.data;
    } else {
      for (const issue of result.error.issues) {
        const key = issue.path.length ? issue.path.join('.') : part;
        details[key] ??= issue.message;
      }
    }
  }

  if (Object.keys(details).length) {
    return next(new AppError('Перевірте введені дані', 422, 'VALIDATION_ERROR', details));
  }
  req.validated = validated;
  next();
};
