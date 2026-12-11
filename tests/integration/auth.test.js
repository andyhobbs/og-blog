import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { setPassword, setRole } from '../../src/services/user.service.js';
import { asUser, sessionFor, TEST_PASSWORD } from '../helpers/auth.js';
import { pngHeader, validPost } from '../helpers/fixtures.js';

const app = createApp();
const login = (body) => request(app).post('/api/auth/login').send(body);

beforeAll(async () => {
  await sessionFor('admin', 'admin');
  await sessionFor('reader', 'user');
});

describe('POST /api/auth/login', () => {
  it('ставить HttpOnly cookie сесії, з якою працюють захищені запити', async () => {
    const res = await login({ username: 'Admin', password: TEST_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'success',
      data: { user: { id: expect.any(Number), username: 'admin', role: 'admin' } },
    });
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/^session=[\w-]+\.[\w-]+;/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const session = cookie.split(';')[0];
    const me = await request(app).get('/api/auth/me').set('Cookie', session);
    expect(me.body.data.user).toMatchObject({ username: 'admin', role: 'admin' });

    const created = await request(app).post('/api/posts').set('Cookie', session).send(validPost());
    expect(created.status).toBe(201);
  });

  it('відхиляє неправильний пароль або неіснуючий логін', async () => {
    for (const body of [
      { username: 'admin', password: 'wrong' },
      { username: 'nobody', password: TEST_PASSWORD },
    ]) {
      const res = await login(body);
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ status: 'error', code: 'INVALID_CREDENTIALS' });
      expect(res.headers['set-cookie']).toBeUndefined();
    }
  });

  it('перевіряє поля форми', async () => {
    const res = await login({});
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.details)).toEqual(['username', 'password']);
  });
});

describe('GET /api/auth/me', () => {
  it('без сесії або з підробленою cookie повертає user: null', async () => {
    expect((await request(app).get('/api/auth/me')).body.data).toEqual({ user: null });
    const forged = await request(app).get('/api/auth/me').set('Cookie', 'session=eyJ1aWQiOjF9.forged');
    expect(forged.body.data).toEqual({ user: null });
  });

  it('зміна пароля завершує старі сесії, зміна ролі діє одразу', async () => {
    const { cookie } = await sessionFor('temp', 'admin');
    const me = () => request(app).get('/api/auth/me').set('Cookie', cookie);
    expect((await me()).body.data.user).toMatchObject({ username: 'temp', role: 'admin' });

    await setRole('temp', 'user');
    expect((await me()).body.data.user).toMatchObject({ role: 'user' });

    await setPassword('temp', 'another-password');
    expect((await me()).body.data.user).toBeNull();
  });
});

describe('POST /api/auth/logout', () => {
  it('стирає cookie сесії', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'][0]).toMatch(/^session=;.*Expires=Thu, 01 Jan 1970/i);
  });
});

describe('захищені маршрути', () => {
  const cases = [
    ['post', '/api/posts', validPost()],
    ['put', '/api/posts/1', validPost()],
    ['patch', '/api/posts/1', { title: 'x' }],
    ['delete', '/api/posts/1'],
    ['get', '/api/preview?url=https://example.com'],
  ];

  it.each(cases)('гість: %s %s → 401', async (method, url, body) => {
    const res = await request(app)[method](url).send(body);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ status: 'error', message: 'Потрібно увійти', code: 'UNAUTHORIZED' });
  });

  it.each(cases)('роль user: %s %s → 403', async (method, url, body) => {
    const reader = await asUser(app, 'reader', 'user');
    const res = await reader[method](url).send(body);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('POST /api/uploads без входу → 401', async () => {
    const res = await request(app).post('/api/uploads').set('Content-Type', 'image/png').send(pngHeader());
    expect(res.status).toBe(401);
  });

  it('читання постів лишається відкритим', async () => {
    expect((await request(app).get('/api/posts')).status).toBe(200);
  });
});
