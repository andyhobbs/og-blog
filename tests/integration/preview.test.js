import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { asAdmin } from '../helpers/auth.js';
import { pngHeader } from '../helpers/fixtures.js';

const app = createApp();
const admin = await asAdmin(app);

const html = `<!doctype html><html><head>
  <title>Fallback</title>
  <meta property="og:title" content="Зовнішня сторінка">
  <meta property="og:description" content="Опис &amp; деталі">
  <meta property="og:site_name" content="Example">
  <meta property="og:image" content="https://cdn.example.com/og.png">
  <meta name="twitter:card" content="summary_large_image">
</head><body></body></html>`;

// Зовнішній сайт мокаємо: тест не ходить в інтернет (supertest використовує http, а не fetch)
function mockExternalSite() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const res = String(url).endsWith('.png')
      ? new Response(pngHeader(1200, 630), { headers: { 'content-type': 'image/png' } })
      : new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    Object.defineProperty(res, 'url', { value: String(url) });
    return res;
  });
}

afterEach(() => vi.restoreAllMocks());

describe('GET /api/preview', () => {
  it('повертає звіт про OG-теги сторінки', async () => {
    const fetchMock = mockExternalSite();

    const res = await admin.get('/api/preview').query({ url: 'https://example.com/page' });

    expect(res.status).toBe(200);
    const { report } = res.body.data;
    expect(report.card).toMatchObject({
      siteName: 'Example',
      title: 'Зовнішня сторінка',
      description: 'Опис & деталі',
      image: 'https://cdn.example.com/og.png',
      large: true,
    });
    expect(report.image).toMatchObject({ status: 200, type: 'image/png', width: 1200, height: 630 });
    expect(report.warnings).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('вимагає параметр url', async () => {
    const res = await admin.get('/api/preview');
    expect(res.status).toBe(422);
    expect(res.body.details).toHaveProperty('url');
  });

  it('повертає 502, якщо сторінка недоступна', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      Object.assign(new Error('fetch failed'), { cause: { code: 'ENOTFOUND' } }),
    );

    const res = await admin.get('/api/preview').query({ url: 'https://nope.invalid' });

    expect(res.status).toBe(502);
    expect(res.body).toMatchObject({ status: 'error', code: 'PREVIEW_FETCH_FAILED' });
    expect(res.body.message).toContain('ENOTFOUND');
  });
});
