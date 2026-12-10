import { Resvg } from '@resvg/resvg-js';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { imageSize } from '../../src/utils/image.js';
import { pngHeader, validPost } from '../helpers/fixtures.js';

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

  it('вбудовує завантажену обкладинку поста', async () => {
    const realPng = new Resvg(
      '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#f00"/></svg>',
    )
      .render()
      .asPng();
    const { url } = (await request(app).post('/api/uploads').set('Content-Type', 'image/png').send(realPng)).body.data;
    const id = (
      await request(app)
        .post('/api/posts')
        .send(validPost({ cover: url }))
    ).body.data.post.id;

    const res = await request(app).get(`/og/posts/${id}.png`).buffer(true).parse(binary);

    expect(res.status).toBe(200);
    expect(imageSize(res.body)).toEqual({ width: 1200, height: 630 });
  });

  it("пошкоджений файл обкладинки не ламає прев'ю (береться загальна)", async () => {
    const { url } = (await request(app).post('/api/uploads').set('Content-Type', 'image/png').send(pngHeader())).body
      .data;
    const id = (
      await request(app)
        .post('/api/posts')
        .send(validPost({ cover: url }))
    ).body.data.post.id;

    const res = await request(app).get(`/og/posts/${id}.png`).buffer(true).parse(binary);

    expect(res.status).toBe(200);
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

describe('лого та іконки', () => {
  it.each(['/logo.svg', '/favicon.svg'])('GET %s віддає SVG-лого', async (url) => {
    const res = await request(app).get(url).buffer(true).parse(binary);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('image/svg+xml');
    expect(res.headers['cache-control']).toContain('max-age');
    expect(res.body.toString()).toContain('<svg');
  });

  it('GET /favicon.ico віддає ICO з PNG 16, 32 і 48 px', async () => {
    const res = await request(app).get('/favicon.ico').buffer(true).parse(binary);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/x-icon');
    const ico = res.body;
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(3);
    const sizes = [0, 1, 2].map((i) => {
      const entry = 6 + i * 16;
      const png = ico.subarray(
        ico.readUInt32LE(entry + 12),
        ico.readUInt32LE(entry + 12) + ico.readUInt32LE(entry + 8),
      );
      return imageSize(png).width;
    });
    expect(sizes).toEqual([16, 32, 48]);
  });

  it('GET /apple-touch-icon.png віддає PNG 180×180', async () => {
    const res = await request(app).get('/apple-touch-icon.png').buffer(true).parse(binary);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(imageSize(res.body)).toEqual({ width: 180, height: 180 });
  });
});
