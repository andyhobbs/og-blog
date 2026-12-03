import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { db } from '../../src/config/database.js';
import { validPost } from '../helpers/fixtures.js';

const app = createApp();
const create = (overrides) => request(app).post('/api/posts').send(validPost(overrides));

beforeEach(() => {
  db.exec("DELETE FROM posts; DELETE FROM sqlite_sequence WHERE name = 'posts';");
});

describe('POST /api/posts', () => {
  it('створює пост і повертає стандартну відповідь', async () => {
    const res = await create({ tags: 'Node.js, #Backend' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('success');
    expect(res.body.data.post).toMatchObject({
      id: 1,
      title: 'Як ми прискорили API',
      tags: ['Node.js', 'Backend'],
      cover: '',
      coverUrl: '/covers/posts/1.svg',
    });
    expect(res.body.data.post.publishedAt).toEqual(res.body.data.post.updatedAt);
  });

  it('повертає 422 з деталями полів при некоректних даних', async () => {
    const res = await request(app)
      .post('/api/posts')
      .send({
        title: '',
        excerpt: 'x'.repeat(301),
        tags: ['a', 'b', 'c', 'd', 'e', 'f'],
        cover: 'javascript:alert(1)',
      });

    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(Object.keys(res.body.details).sort()).toEqual(['cover', 'excerpt', 'tags', 'title']);
  });

  it('вимагає заголовок, якщо поля немає зовсім', async () => {
    const res = await request(app).post('/api/posts').send({});
    expect(res.status).toBe(422);
    expect(res.body.details.title).toBe("Заголовок обов'язковий");
  });

  it('повертає 400 INVALID_JSON для зламаного JSON', async () => {
    const res = await request(app).post('/api/posts').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ status: 'error', message: expect.any(String), code: 'INVALID_JSON' });
  });
});

describe('GET /api/posts', () => {
  it('повертає список з пагінацією, новіші першими', async () => {
    for (let i = 1; i <= 3; i++) await create({ title: `Пост ${i}` });

    const res = await request(app).get('/api/posts').query({ limit: 2 });

    expect(res.status).toBe(200);
    expect(res.body.data.pagination).toEqual({ page: 1, limit: 2, total: 3, pages: 2 });
    expect(res.body.data.posts.map((p) => p.title)).toEqual(['Пост 3', 'Пост 2']);
  });

  it('фільтрує за пошуковим запитом і тегом', async () => {
    await create({ title: 'Docker у продакшні', tags: ['Docker'] });
    await create({ title: 'Svelte для початківців', tags: ['Frontend'] });

    const byQuery = await request(app).get('/api/posts').query({ q: 'docker' });
    const byTag = await request(app).get('/api/posts').query({ tag: 'Frontend' });

    expect(byQuery.body.data.posts.map((p) => p.title)).toEqual(['Docker у продакшні']);
    expect(byTag.body.data.posts.map((p) => p.title)).toEqual(['Svelte для початківців']);
  });

  it('відхиляє некоректні параметри запиту', async () => {
    const res = await request(app).get('/api/posts').query({ page: 0, limit: 500 });
    expect(res.status).toBe(422);
    expect(res.body.details).toHaveProperty('page');
    expect(res.body.details).toHaveProperty('limit');
  });
});

describe('GET /api/posts/:id', () => {
  it('повертає пост', async () => {
    await create();
    const res = await request(app).get('/api/posts/1');
    expect(res.status).toBe(200);
    expect(res.body.data.post.title).toBe('Як ми прискорили API');
  });

  it('повертає 404 POST_NOT_FOUND', async () => {
    const res = await request(app).get('/api/posts/999');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ status: 'error', message: 'Пост не знайдено', code: 'POST_NOT_FOUND' });
  });

  it('повертає 422 для нечислового id', async () => {
    const res = await request(app).get('/api/posts/abc');
    expect(res.status).toBe(422);
    expect(res.body.details).toHaveProperty('id');
  });
});

describe('PUT /api/posts/:id', () => {
  it("замінює пост повністю: відсутні необов'язкові поля стають порожніми", async () => {
    await create();
    const res = await request(app).put('/api/posts/1').send({ title: 'Новий заголовок' });

    expect(res.status).toBe(200);
    expect(res.body.data.post).toMatchObject({ title: 'Новий заголовок', excerpt: '', author: '', tags: [] });
  });

  it('повертає 404 для неіснуючого поста', async () => {
    const res = await request(app).put('/api/posts/999').send(validPost());
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('POST_NOT_FOUND');
  });
});

describe('PATCH /api/posts/:id', () => {
  it('оновлює лише передані поля і змінює updatedAt', async () => {
    const created = (await create()).body.data.post;
    await new Promise((r) => setTimeout(r, 5));

    const res = await request(app).patch('/api/posts/1').send({ title: 'Змінений' });

    expect(res.status).toBe(200);
    expect(res.body.data.post).toMatchObject({ title: 'Змінений', excerpt: created.excerpt, author: created.author });
    expect(res.body.data.post.updatedAt > created.updatedAt).toBe(true);
  });

  it('відхиляє порожній запит', async () => {
    await create();
    const res = await request(app).patch('/api/posts/1').send({});
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

describe('DELETE /api/posts/:id', () => {
  it('видаляє пост', async () => {
    await create();

    const res = await request(app).delete('/api/posts/1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'success', data: null });

    expect((await request(app).get('/api/posts/1')).status).toBe(404);
  });

  it('повертає 404 для неіснуючого поста', async () => {
    const res = await request(app).delete('/api/posts/999');
    expect(res.status).toBe(404);
  });
});

describe('невідомі маршрути API', () => {
  it('повертають JSON 404, а не сторінку SPA', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ status: 'error', code: 'ROUTE_NOT_FOUND' });
  });
});
