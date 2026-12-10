import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/services/post.service.js', () => ({
  findPost: vi.fn((id) =>
    id === 1
      ? { id: 1, title: 'Пост <1>', excerpt: 'Опис', author: 'A', publishedAt: '2026-01-01', updatedAt: '2026-01-02' }
      : null,
  ),
  getSiteStats: vi.fn(() => ({ count: 1, authors: 1, topics: [], siteName: 'Test Notes', tagline: 'Tagline' })),
}));

const { buildOgHead, renderPage } = await import('../../src/services/page.service.js');

describe('buildOgHead', () => {
  it('екранує значення й пропускає порожні', () => {
    const head = buildOgHead({
      title: 'A "B"',
      description: '',
      url: 'https://x.test/',
      image: 'https://x.test/i.png',
    });
    expect(head).toContain('<meta property="og:title" content="A &quot;B&quot;">');
    expect(head).not.toContain('og:description');
    expect(head).toContain('<link rel="canonical" href="https://x.test/">');
  });
});

describe('renderPage', () => {
  it('сторінка поста отримує теги article', async () => {
    const { statusCode, html } = await renderPage({ pathname: '/posts/1', baseUrl: 'https://blog.test' });
    expect(statusCode).toBe(200);
    expect(html).toContain('<meta property="og:type" content="article">');
    expect(html).toContain('<title>Пост &lt;1&gt; — Test Notes</title>');
  });

  it('неіснуючий пост — 404 з тегами сайту', async () => {
    const { statusCode, html } = await renderPage({ pathname: '/posts/2', baseUrl: 'https://blog.test' });
    expect(statusCode).toBe(404);
    expect(html).toContain('og:image" content="https://blog.test/og/site.png?v=');
  });
});
