import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { asAdmin } from '../helpers/auth.js';
import { env } from '../../src/config/env.js';
import { importLegacyUploads } from '../../src/services/upload.service.js';
import { pngHeader } from '../helpers/fixtures.js';

const app = createApp();
const admin = await asAdmin(app);

describe('POST /api/uploads', () => {
  it('зберігає зображення в базі і віддає його за повернутим URL', async () => {
    const file = pngHeader();
    const res = await admin.post('/api/uploads').set('Content-Type', 'image/png').send(file);

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      url: expect.stringMatching(/^\/uploads\/[0-9a-f]{24}\.png$/),
      type: 'image/png',
      bytes: file.length,
    });

    const served = await request(app).get(res.body.data.url);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toBe('image/png');
    expect(served.headers['cache-control']).toContain('immutable');
    expect(Buffer.from(served.body)).toEqual(file);
  });

  it('визначає тип за вмістом, а не за заголовком', async () => {
    const res = await admin
      .post('/api/uploads')
      .set('Content-Type', 'image/png')
      .send(Buffer.from('not an image at all'));
    expect(res.status).toBe(415);
    expect(res.body).toMatchObject({ status: 'error', code: 'UNSUPPORTED_MEDIA_TYPE' });
  });

  it('відхиляє запит без зображення', async () => {
    const res = await admin.post('/api/uploads').send({ file: 'x' });
    expect(res.status).toBe(415);
  });

  it('відхиляє файли, більші за 4 МБ', async () => {
    const big = Buffer.concat([pngHeader(), Buffer.alloc(4 * 1024 * 1024)]);
    const res = await admin.post('/api/uploads').set('Content-Type', 'image/png').send(big);
    expect(res.status).toBe(413);
    expect(res.body.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('GET /uploads/:file', () => {
  it('повертає 404 для відсутнього файлу', async () => {
    const res = await request(app).get('/uploads/missing.png');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('відхиляє некоректну назву файлу', async () => {
    const res = await request(app).get('/uploads/a%20b.png');
    expect(res.status).toBe(422);
  });

  it('віддає обкладинки, перенесені з диска попередньої версії', async () => {
    fs.mkdirSync(env.UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(env.UPLOADS_DIR, 'legacy.png'), pngHeader());

    expect(await importLegacyUploads()).toBe(1);
    expect(await importLegacyUploads()).toBe(0); // повторний запуск не дублює

    const res = await request(app).get('/uploads/legacy.png');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
  });
});
