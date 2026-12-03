import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { rateLimit } from '../../src/middleware/rateLimit.js';
import { validate } from '../../src/middleware/validate.js';
import { AppError } from '../../src/utils/AppError.js';

function mockRes() {
  const res = { headers: {} };
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.set = vi.fn((k, v) => ((res.headers[k] = v), res));
  return res;
}

describe('validate', () => {
  const schemas = {
    params: z.object({ id: z.coerce.number() }),
    body: z.object({ name: z.string().min(1, 'Порожньо') }),
  };

  it('кладе перетворені дані в req.validated', () => {
    const req = { params: { id: '7' }, body: { name: 'x' } };
    const next = vi.fn();
    validate(schemas)(req, {}, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.validated).toEqual({ params: { id: 7 }, body: { name: 'x' } });
  });

  it('збирає помилки всіх частин запиту в одну AppError', () => {
    const next = vi.fn();
    validate(schemas)({ params: { id: 'abc' }, body: { name: '' } }, {}, next);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({ statusCode: 422, code: 'VALIDATION_ERROR' });
    expect(Object.keys(err.details)).toEqual(['id', 'name']);
  });
});

describe('errorHandler', () => {
  it('форматує AppError', () => {
    const res = mockRes();
    errorHandler(new AppError('Нема', 404, 'X_NOT_FOUND'), {}, res, () => {});
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ status: 'error', message: 'Нема', code: 'X_NOT_FOUND' });
  });

  it('ховає деталі несподіваних помилок', () => {
    const res = mockRes();
    errorHandler(new Error('secret db password'), {}, res, () => {});
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      status: 'error',
      message: 'Внутрішня помилка сервера',
      code: 'INTERNAL_ERROR',
    });
  });

  it('перекладає помилки body-parser', () => {
    const res = mockRes();
    errorHandler({ type: 'entity.too.large', status: 413 }, {}, res, () => {});
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'PAYLOAD_TOO_LARGE' }));
  });
});

describe('rateLimit', () => {
  it('пропускає max запитів, далі — 429 з Retry-After', () => {
    const limiter = rateLimit({ windowMs: 1000, max: 2 });
    const req = { ip: '1.2.3.4' };
    const results = [1, 2, 3].map(() => {
      const next = vi.fn();
      const res = mockRes();
      limiter(req, res, next);
      return { err: next.mock.calls[0][0], res };
    });

    expect(results[0].err).toBeUndefined();
    expect(results[1].err).toBeUndefined();
    expect(results[2].err).toMatchObject({ statusCode: 429, code: 'RATE_LIMITED' });
    expect(results[2].res.headers['Retry-After']).toBe('1');
  });

  it('рахує окремо для різних IP', () => {
    const limiter = rateLimit({ max: 1 });
    const next = vi.fn();
    limiter({ ip: 'a' }, mockRes(), next);
    limiter({ ip: 'b' }, mockRes(), next);
    expect(next.mock.calls.every(([err]) => err === undefined)).toBe(true);
  });
});
