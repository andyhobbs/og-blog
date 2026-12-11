import { SESSION_COOKIE, verifySession } from '../services/auth.service.js';
import { AppError } from '../utils/AppError.js';
import { parseCookies } from '../utils/cookie.js';

/** Кладе в req.user користувача з cookie сесії (або null). Підключається для всіх запитів. */
export async function authenticate(req, res, next) {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  req.user = token ? await verifySession(token) : null;
  next();
}

/** Пропускає лише користувачів з однією з ролей: без входу — 401, з іншою роллю — 403 */
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return next(new AppError('Потрібно увійти', 401, 'UNAUTHORIZED'));
    if (!roles.includes(req.user.role)) return next(new AppError('Недостатньо прав', 403, 'FORBIDDEN'));
    next();
  };

export const requireAdmin = requireRole('admin');
