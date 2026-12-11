import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { asAdmin } from '../helpers/auth.js';
import { validPost } from '../helpers/fixtures.js';

const app = createApp();
const admin = await asAdmin(app);

describe('GET /api/stats', () => {
  it('рахує пости, авторів і популярні теги', async () => {
    await admin.post('/api/posts').send(validPost({ author: 'A', tags: ['Docker', 'DevOps'] }));
    await admin.post('/api/posts').send(validPost({ author: 'B', tags: ['Docker'] }));
    await admin.post('/api/posts').send(validPost({ author: 'A', tags: [] }));

    const res = await request(app).get('/api/stats');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.body.data.stats).toMatchObject({
      count: 3,
      authors: 2,
      siteName: 'Test Notes',
      topics: [
        { tag: 'Docker', n: 2 },
        { tag: 'DevOps', n: 1 },
      ],
    });
  });
});
