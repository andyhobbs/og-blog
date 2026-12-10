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
  it('listPosts рахує offset і кількість сторінок', async () => {
    Post.findMany.mockResolvedValue({ rows: [post()], total: 25 });

    const result = await service.listPosts({ page: 3, limit: 10, q: 'x', tag: '' });

    expect(Post.findMany).toHaveBeenCalledWith({ q: 'x', tag: '', limit: 10, offset: 20 });
    expect(result.pagination).toEqual({ page: 3, limit: 10, total: 25, pages: 3 });
  });

  it('додає coverUrl: власна обкладинка або загальна', async () => {
    Post.findById.mockResolvedValueOnce(post()).mockResolvedValueOnce(post({ cover: '/uploads/a.png' }));
    expect((await service.getPost(5)).coverUrl).toBe('/covers/posts/5.svg');
    expect((await service.getPost(5)).coverUrl).toBe('/uploads/a.png');
  });

  it('getPost кидає POST_NOT_FOUND', async () => {
    Post.findById.mockResolvedValue(undefined);
    await expect(service.getPost(1)).rejects.toThrow(
      expect.objectContaining({ statusCode: 404, code: 'POST_NOT_FOUND' }),
    );
  });

  it('patchPost зливає зміни з наявним постом', async () => {
    Post.findById.mockResolvedValue(post());
    Post.update.mockImplementation(async (id, data) => ({ ...data, id }));

    await service.patchPost(5, { title: 'New' });

    expect(Post.update).toHaveBeenCalledWith(5, expect.objectContaining({ title: 'New', excerpt: 'E', author: 'A' }));
  });

  it('replacePost і deletePost кидають 404, якщо поста немає', async () => {
    Post.update.mockResolvedValue(null);
    Post.remove.mockResolvedValue(false);
    await expect(service.replacePost(1, {})).rejects.toThrow(expect.objectContaining({ code: 'POST_NOT_FOUND' }));
    await expect(service.deletePost(1)).rejects.toThrow(expect.objectContaining({ code: 'POST_NOT_FOUND' }));
  });

  it('getSiteStats додає назву й підзаголовок сайту з конфігурації', async () => {
    Post.stats.mockResolvedValue({ count: 1, authors: 1, topics: [] });
    expect(await service.getSiteStats()).toMatchObject({
      count: 1,
      siteName: 'Test Notes',
      tagline: expect.any(String),
    });
  });
});
