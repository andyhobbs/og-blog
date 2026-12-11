import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { asAdmin } from '../helpers/auth.js';
import { MAX_DEPTH } from '../../src/services/comment.service.js';
import { validPost } from '../helpers/fixtures.js';

const app = createApp();
const admin = await asAdmin(app);
let postId;
const url = () => `/api/posts/${postId}/comments`;
// ліміт — 10 коментарів на хвилину з IP; кожен запит тесту йде з «нової» адреси (app має trust proxy)
let ip = 0;
const add = (data, id = postId) =>
  request(app).post(`/api/posts/${id}/comments`).set('X-Forwarded-For', `10.0.0.${++ip}`).send(data);

beforeAll(async () => {
  postId = (await admin.post('/api/posts').send(validPost())).body.data.post.id;
});

describe('GET /api/posts/:id/comments', () => {
  it('порожній пост повертає порожнє дерево', async () => {
    const other = (await admin.post('/api/posts').send(validPost())).body.data.post.id;
    const res = await request(app).get(`/api/posts/${other}/comments`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'success', data: { comments: [], total: 0, maxDepth: MAX_DEPTH } });
  });

  it('404 для неіснуючого поста', async () => {
    const res = await request(app).get('/api/posts/99999/comments');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('POST_NOT_FOUND');
  });

  it('422 для некоректного id', async () => {
    const res = await request(app).get('/api/posts/abc/comments');
    expect(res.status).toBe(422);
  });
});

describe('POST /api/posts/:id/comments', () => {
  it('створює коментар і будує дерево відповідей', async () => {
    const root = (await add({ author: 'Оля', body: 'Перший 🎉' })).body.data.comment;
    expect(root).toMatchObject({ author: 'Оля', body: 'Перший 🎉', parentId: null, depth: 0, replies: [] });

    const reply = await add({ body: 'Відповідь', parentId: root.id });
    expect(reply.status).toBe(201);
    expect(reply.body.data.comment).toMatchObject({ author: 'Анонім', parentId: root.id, depth: 1 });
    const nested = (await add({ body: 'Глибше', parentId: reply.body.data.comment.id })).body.data.comment;

    const res = await request(app).get(url());
    expect(res.body.data.total).toBe(3);
    const [tree] = res.body.data.comments;
    expect(tree.id).toBe(root.id);
    expect(tree.replies[0].replies[0].id).toBe(nested.id);

    // кількість коментарів у пості рахується з таблиці
    const post = await request(app).get(`/api/posts/${postId}`);
    expect(post.body.data.post.comments).toBe(3);
  });

  it('422 з details для порожнього тексту', async () => {
    const res = await add({ body: '   ' });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details.body).toBeTruthy();
  });

  it('422, якщо батьківський коментар з іншого поста', async () => {
    const other = (await admin.post('/api/posts').send(validPost())).body.data.post.id;
    const foreign = (await add({ body: 'чужий' }, other)).body.data.comment;
    const res = await add({ body: 'x', parentId: foreign.id });
    expect(res.status).toBe(422);
    expect(res.body.details.parentId).toBeTruthy();
  });

  it(`не дозволяє глибину більше ${MAX_DEPTH}`, async () => {
    let parentId = null;
    for (let depth = 0; depth <= MAX_DEPTH; depth++) {
      parentId = (await add({ body: `рівень ${depth}`, parentId })).body.data.comment.id;
    }
    const res = await add({ body: 'занадто глибоко', parentId });
    expect(res.status).toBe(422);
    expect(res.body.details.parentId).toMatch(/глибока/);
  });

  it('ліміт: 11-й коментар за хвилину з одного IP — 429', async () => {
    const send = () => request(app).post(url()).set('X-Forwarded-For', '10.9.9.9').send({ body: 'спам' });
    for (let i = 0; i < 10; i++) expect((await send()).status).toBe(201);
    const res = await send();
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('RATE_LIMITED');
  });

  it('404 для неіснуючого поста', async () => {
    const res = await add({ body: 'x' }, 99999);
    expect(res.status).toBe(404);
  });

  it('видалення поста видаляє його коментарі', async () => {
    const id = (await admin.post('/api/posts').send(validPost())).body.data.post.id;
    await add({ body: 'зникну' }, id);
    await admin.delete(`/api/posts/${id}`).expect(200);
    expect((await request(app).get(`/api/posts/${id}/comments`)).status).toBe(404);
  });
});
