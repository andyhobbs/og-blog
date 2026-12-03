import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

// Переводить помилки бібліотек (body-parser, serve-static) в AppError
function normalize(err) {
  if (err instanceof AppError) return err;
  if (err?.type === 'entity.parse.failed') return new AppError('Некоректний JSON у тілі запиту', 400, 'INVALID_JSON');
  if (err?.type === 'entity.too.large') return new AppError('Тіло запиту завелике', 413, 'PAYLOAD_TOO_LARGE');
  const status = err?.status || err?.statusCode;
  if (status === 404) return AppError.notFound();
  if (status >= 400 && status < 500) return new AppError(err.message || 'Некоректний запит', status, 'BAD_REQUEST');
  return new AppError('Внутрішня помилка сервера', 500, 'INTERNAL_ERROR');
}

// Помилка: { status: "error", message, code } (+ details для помилок валідації)
// Express розпізнає error-middleware за чотирма аргументами, тому _next потрібен, хоч і не використовується
export function errorHandler(err, req, res, _next) {
  const error = normalize(err);
  if (error.statusCode >= 500 && !env.isTest) console.error(err);
  res.status(error.statusCode).json({
    status: 'error',
    message: error.message,
    code: error.code,
    ...(error.details && { details: error.details }),
  });
}

export function notFoundHandler(req, res, next) {
  next(new AppError(`Маршрут ${req.method} ${req.originalUrl} не знайдено`, 404, 'ROUTE_NOT_FOUND'));
}
