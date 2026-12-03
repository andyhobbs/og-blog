import { afterEach, describe, expect, it, vi } from 'vitest';
import { inspect, parseHtml, previewUrl } from '../../src/services/preview.service.js';
import { pngHeader } from '../helpers/fixtures.js';

function mockFetch(routes) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const { body = '', type = 'text/html', status = 200 } = routes[String(url)] ?? { status: 404 };
    const res = new Response(body, { status, headers: { 'content-type': type } });
    Object.defineProperty(res, 'url', { value: String(url) });
    return res;
  });
}

afterEach(() => vi.restoreAllMocks());

describe('parseHtml', () => {
  it('збирає OG/Twitter-теги та декодує сутності', () => {
    const { tags, title } = parseHtml(
      `<title>A &amp; B</title><meta property="og:title" content='Заголовок'><meta name="twitter:card" content=summary><meta name="viewport" content="x">`,
    );
    expect(title).toBe('A & B');
    expect(tags).toEqual([
      { key: 'og:title', value: 'Заголовок' },
      { key: 'twitter:card', value: 'summary' },
    ]);
  });
});

describe('inspect', () => {
  it('попереджає про відсутні теги', async () => {
    mockFetch({ 'https://site.test/': { body: '<title>Лише title</title>' } });

    const report = await inspect('https://site.test/');

    expect(report.card.title).toBe('Лише title');
    expect(report.warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining('og:title'),
        expect.stringContaining('og:description'),
        expect.stringContaining('twitter:card'),
        expect.stringContaining('og:image'),
      ]),
    );
  });

  it('попереджає про відносний og:image і замалу картинку', async () => {
    mockFetch({
      'https://site.test/': { body: '<meta property="og:image" content="/small.png">' },
      'https://site.test/small.png': { body: pngHeader(300, 300), type: 'image/png' },
    });

    const report = await inspect('https://site.test/');

    expect(report.card.image).toBe('https://site.test/small.png');
    expect(report.image).toMatchObject({ width: 300, height: 300 });
    expect(report.warnings.join('\n')).toContain('не абсолютний URL');
    expect(report.warnings.join('\n')).toContain('замалий (300×300)');
  });

  it('позначає локальні адреси', async () => {
    mockFetch({ 'http://localhost:8000/': { body: '<meta property="og:title" content="x">' } });
    const report = await inspect('http://localhost:8000/');
    expect(report.info[0]).toContain('локальна');
  });
});

describe('previewUrl', () => {
  it('додає протокол, якщо його немає', async () => {
    const fetchMock = mockFetch({ 'http://example.com/': { body: '' } });
    const report = await previewUrl('example.com', 'blog.test');
    expect(report.url).toBe('http://example.com/');
    expect(fetchMock).toHaveBeenCalledWith('http://example.com/', expect.any(Object));
  });

  it('відхиляє не-http протоколи', async () => {
    await expect(previewUrl('ftp://example.com', 'blog.test')).rejects.toMatchObject({ statusCode: 422 });
  });
});
