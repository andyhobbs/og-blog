import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { asAdmin } from '../helpers/auth.js';
import { validPost } from '../helpers/fixtures.js';

const app = createApp();
const admin = await asAdmin(app);
let post;

beforeAll(async () => {
  post = (await admin.post('/api/posts').send(validPost({ title: 'Лапки "та" <теги>' }))).body.data.post;
});

describe('GET /posts/:id (сторінка для ботів і людей)', () => {
  it('вставляє OG-теги поста з абсолютними URL', async () => {
    const res = await request(app).get(`/posts/${post.id}`).set('Host', 'blog.example.com');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('<meta property="og:type" content="article">');
    expect(res.text).toMatch(
      new RegExp(
        `<meta property="og:image" content="http://blog\\.example\\.com/og/posts/${post.id}\\.png\\?v=[0-9a-f]{8}">`,
      ),
    );
    expect(res.text).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(res.text).not.toContain('<!--app-head-->');
  });

  it('екранує HTML у заголовку', async () => {
    const res = await request(app).get(`/posts/${post.id}`);
    expect(res.text).toContain('<title>Лапки &quot;та&quot; &lt;теги&gt; — Test Notes</title>');
    expect(res.text).not.toContain('<теги>');
  });

  it('враховує X-Forwarded-Proto за reverse proxy', async () => {
    const res = await request(app)
      .get(`/posts/${post.id}`)
      .set('Host', 'blog.example.com')
      .set('X-Forwarded-Proto', 'https');
    expect(res.text).toContain('content="https://blog.example.com/posts/');
  });

  it('повертає 404 зі сторінкою SPA для неіснуючого поста', async () => {
    const res = await request(app).get('/posts/999');
    expect(res.status).toBe(404);
    expect(res.text).toContain('<title>Не знайдено — Test Notes</title>');
  });
});

describe('інші сторінки', () => {
  it('головна має OG-теги сайту', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/og:image" content="http:\/\/127\.0\.0\.1:\d+\/og\/site\.png\?v=/);
    expect(res.text).not.toContain('noindex');
  });

  it('маршрути SPA віддають index.html, службові — з noindex', async () => {
    for (const path of ['/posts/new', '/preview', '/posts/1/edit', '/login']) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(200);
      expect(res.text).toContain('<div id="app">');
      expect(res.text, path).toContain('<meta name="robots" content="noindex">');
    }
  });

  it('невідомий шлях повертає 404 зі сторінкою SPA (вона покаже 404 користувачу)', async () => {
    const res = await request(app).get('/nope/deeper');
    expect(res.status).toBe(404);
    expect(res.text).toContain('<title>Не знайдено — Test Notes</title>');
    expect(res.text).toContain('<div id="app">');
  });

  it('відсутній файл у /assets повертає 404, а не index.html', async () => {
    const res = await request(app).get('/assets/missing.js');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});

describe('GET /healthz', () => {
  it('відповідає success', async () => {
    const res = await request(app).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'success', data: { ok: true } });
  });
});
