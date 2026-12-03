import { describe, expect, it } from 'vitest';
import { postBodySchema, postListQuerySchema, postPatchSchema } from '../../src/models/post.schema.js';
import { escapeHtml } from '../../src/utils/html.js';
import { detectImageType, imageSize } from '../../src/utils/image.js';
import { readingTime } from '../../src/utils/text.js';
import { isLocalHost, requestBaseUrl } from '../../src/utils/url.js';
import { gifHeader, jpegHeader, pngHeader } from '../helpers/fixtures.js';

describe('post.schema', () => {
  it('нормалізує теги з рядка', () => {
    expect(postBodySchema.parse({ title: 'T', tags: ' #a, b ,, c, a' }).tags).toEqual(['a', 'b', 'c']);
  });

  it("заповнює необов'язкові поля за замовчуванням", () => {
    expect(postBodySchema.parse({ title: '  T  ' })).toEqual({
      title: 'T',
      excerpt: '',
      body: '',
      author: '',
      cover: '',
      tags: [],
    });
  });

  it('приймає обкладинку з /uploads або https і відкидає інше', () => {
    expect(postBodySchema.safeParse({ title: 'T', cover: '/uploads/a1.png' }).success).toBe(true);
    expect(postBodySchema.safeParse({ title: 'T', cover: 'https://cdn.test/a.jpg' }).success).toBe(true);
    expect(postBodySchema.safeParse({ title: 'T', cover: 'http://cdn.test/a.jpg' }).success).toBe(false);
    expect(postBodySchema.safeParse({ title: 'T', cover: '/uploads/../../etc/passwd' }).success).toBe(false);
  });

  it('PATCH не підставляє значення за замовчуванням', () => {
    expect(postPatchSchema.parse({ author: 'A' })).toEqual({ author: 'A' });
  });

  it('параметри списку мають значення за замовчуванням', () => {
    expect(postListQuerySchema.parse({})).toEqual({ page: 1, limit: 12, q: '', tag: '' });
  });
});

describe('utils', () => {
  it('detectImageType і imageSize', () => {
    expect(detectImageType(pngHeader())).toEqual({ ext: 'png', mime: 'image/png' });
    expect(detectImageType(jpegHeader())).toEqual({ ext: 'jpg', mime: 'image/jpeg' });
    expect(detectImageType(Buffer.from('<svg/>'))).toBeNull();
    expect(imageSize(pngHeader(640, 320))).toEqual({ width: 640, height: 320 });
    expect(imageSize(gifHeader(10, 20))).toEqual({ width: 10, height: 20 });
    expect(imageSize(jpegHeader(800, 600))).toEqual({ width: 800, height: 600 });
  });

  it('escapeHtml', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });

  it('readingTime: мінімум хвилина, ~200 слів на хвилину', () => {
    expect(readingTime('')).toBe(1);
    expect(readingTime('слово '.repeat(1000))).toBe(5);
  });

  it('requestBaseUrl і isLocalHost', () => {
    const req = { protocol: 'https', get: () => 'blog.test' };
    expect(requestBaseUrl(req)).toBe('https://blog.test');
    expect(requestBaseUrl(req, 'https://configured.test')).toBe('https://configured.test');
    expect(isLocalHost('localhost')).toBe(true);
    expect(isLocalHost('192.168.1.5')).toBe(true);
    expect(isLocalHost('example.com')).toBe(false);
  });
});
