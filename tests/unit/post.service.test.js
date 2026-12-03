import { beforeEach, describe, expect, it, vi } from 'vitest';

// БД мокаємо: тестуємо лише бізнес-логіку сервісу
vi.mock('../../src/models/post.model.js', () => ({
  findMany: vi.fn(),
  findById: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  stats: vi.fn(),
}));

const Post = await import('../../src/models/post.model.js');
const service = await import('../../src/services/post.service.js');

const post = (overrides = {}) => ({
  id: 5,
  title: 'T',
  excerpt: 'E',
  body: 'B',
  author: 'A',
  cover: '',
  tags: [],
  comments: 0,
  publishedAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

beforeEach(() => vi.clearAllMocks());

describe('post.service', () => {
  it('listPosts рахує offset і кількість сторінок', () => {
    Post.findMany.mockReturnValue({ rows: [post()], total: 25 });

    const result = service.listPosts({ page: 3, limit: 10, q: 'x', tag: '' });

    expect(Post.findMany).toHaveBeenCalledWith({ q: 'x', tag: '', limit: 10, offset: 20 });
    expect(result.pagination).toEqual({ page: 3, limit: 10, total: 25, pages: 3 });
  });

  it('додає coverUrl: власна обкладинка або загальна', () => {
    Post.findById.mockReturnValueOnce(post()).mockReturnValueOnce(post({ cover: '/uploads/a.png' }));
    expect(service.getPost(5).coverUrl).toBe('/covers/posts/5.svg');
    expect(service.getPost(5).coverUrl).toBe('/uploads/a.png');
  });

  it('getPost кидає POST_NOT_FOUND', () => {
    Post.findById.mockReturnValue(undefined);
    expect(() => service.getPost(1)).toThrow(expect.objectContaining({ statusCode: 404, code: 'POST_NOT_FOUND' }));
  });

  it('patchPost зливає зміни з наявним постом', () => {
    Post.findById.mockReturnValue(post());
    Post.update.mockImplementation((id, data) => ({ ...data, id }));

    service.patchPost(5, { title: 'New' });

    expect(Post.update).toHaveBeenCalledWith(5, expect.objectContaining({ title: 'New', excerpt: 'E', author: 'A' }));
  });

  it('replacePost і deletePost кидають 404, якщо поста немає', () => {
    Post.update.mockReturnValue(null);
    Post.remove.mockReturnValue(false);
    expect(() => service.replacePost(1, {})).toThrow(expect.objectContaining({ code: 'POST_NOT_FOUND' }));
    expect(() => service.deletePost(1)).toThrow(expect.objectContaining({ code: 'POST_NOT_FOUND' }));
  });

  it('getSiteStats додає назву й підзаголовок сайту з конфігурації', () => {
    Post.stats.mockReturnValue({ count: 1, authors: 1, topics: [] });
    expect(service.getSiteStats()).toMatchObject({ count: 1, siteName: 'Test Notes', tagline: expect.any(String) });
  });
});
