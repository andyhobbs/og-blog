import { AppError } from '../utils/AppError.js';

/**
 * Простий ліміт запитів у пам'яті процесу (фіксоване вікно, ключ — IP).
 * Для кількох інстансів потрібне спільне сховище (Redis).
 */
export function rateLimit({ windowMs = 60_000, max = 60 } = {}) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    res.set('RateLimit-Limit', String(max));
    res.set('RateLimit-Remaining', String(Math.max(0, max - entry.count)));

    if (hits.size > 10_000) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    }

    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return next(new AppError('Забагато запитів, спробуйте пізніше', 429, 'RATE_LIMITED'));
    }
    next();
  };
}
