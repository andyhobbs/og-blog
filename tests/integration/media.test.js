import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { imageSize } from '../../src/utils/image.js';
import { validPost } from '../helpers/fixtures.js';

const app = createApp();
const binary = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

let postId;
beforeAll(async () => {
  postId = (await request(app).post('/api/posts').send(validPost())).body.data.post.id;
});

describe('GET /og/posts/:id.png', () => {
  it('генерує PNG 1200×630', async () => {
    const res = await request(app).get(`/og/posts/${postId}.png`).buffer(true).parse(binary);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toContain('max-age');
    expect(imageSize(res.body)).toEqual({ width: 1200, height: 630 });
  });

  it('повертає 404 для неіснуючого поста', async () => {
    const res = await request(app).get('/og/posts/999.png');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('POST_NOT_FOUND');
  });
});

describe('GET /og/site.png', () => {
  it('генерує PNG головної', async () => {
    const res = await request(app).get('/og/site.png').buffer(true).parse(binary);
    expect(res.status).toBe(200);
    expect(imageSize(res.body)).toEqual({ width: 1200, height: 630 });
  });
});

describe('GET /covers/posts/:id.svg', () => {
  it('віддає детерміновану SVG-обкладинку', async () => {
    const a = await request(app).get('/covers/posts/7.svg').buffer(true).parse(binary);
    const b = await request(app).get('/covers/posts/7.svg').buffer(true).parse(binary);
    const other = await request(app).get('/covers/posts/8.svg').buffer(true).parse(binary);

    expect(a.status).toBe(200);
    expect(a.headers['content-type']).toContain('image/svg+xml');
    expect(a.body.toString()).toMatch(/^<svg/);
    expect(a.body.equals(b.body)).toBe(true);
    expect(a.body.equals(other.body)).toBe(false);
  });

  it('повертає 422 для некоректного id', async () => {
    const res = await request(app).get('/covers/posts/abc.svg');
    expect(res.status).toBe(422);
  });
});
