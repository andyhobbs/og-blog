import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/models/post.model.js', () => ({ count: vi.fn(), insertMany: vi.fn() }));

const Post = await import('../../src/models/post.model.js');
const { seedDatabase } = await import('../../src/services/seed.service.js');
const legacyFile = path.join(process.env.DATA_DIR, 'posts.json');

beforeEach(() => vi.clearAllMocks());
afterEach(() => fs.rmSync(legacyFile, { force: true }));

describe('seed.service', () => {
  it('нічого не робить, якщо в базі вже є пости', () => {
    Post.count.mockReturnValue(3);
    expect(seedDatabase()).toEqual({ source: 'none', count: 0 });
    expect(Post.insertMany).not.toHaveBeenCalled();
  });

  it('імпортує posts.json попередньої версії', () => {
    Post.count.mockReturnValue(0);
    fs.writeFileSync(legacyFile, JSON.stringify([{ id: 1, title: 'Old' }]));

    expect(seedDatabase()).toEqual({ source: 'legacy', count: 1 });
    expect(Post.insertMany).toHaveBeenCalledWith([{ id: 1, title: 'Old' }]);
  });

  it('без SEED_DEMO порожня база лишається порожньою', () => {
    Post.count.mockReturnValue(0);
    expect(seedDatabase()).toEqual({ source: 'none', count: 0 });
  });
});
