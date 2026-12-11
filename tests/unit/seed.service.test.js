import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/models/post.model.js', () => ({ count: vi.fn(), insertMany: vi.fn() }));
vi.mock('../../src/services/user.service.js', () => ({ countUsers: vi.fn(), createUser: vi.fn() }));

const Post = await import('../../src/models/post.model.js');
const users = await import('../../src/services/user.service.js');
const { seedDatabase, seedUsers } = await import('../../src/services/seed.service.js');
const legacyFile = path.join(process.env.DATA_DIR, 'posts.json');

beforeEach(() => vi.clearAllMocks());
afterEach(() => fs.rmSync(legacyFile, { force: true }));

describe('seed.service', async () => {
  it('нічого не робить, якщо в базі вже є пости', async () => {
    Post.count.mockResolvedValue(3);
    expect(await seedDatabase()).toEqual({ source: 'none', count: 0 });
    expect(Post.insertMany).not.toHaveBeenCalled();
  });

  it('імпортує posts.json попередньої версії', async () => {
    Post.count.mockResolvedValue(0);
    fs.writeFileSync(legacyFile, JSON.stringify([{ id: 1, title: 'Old' }]));

    expect(await seedDatabase()).toEqual({ source: 'legacy', count: 1 });
    expect(Post.insertMany).toHaveBeenCalledWith([{ id: 1, title: 'Old' }]);
  });

  it('без SEED_DEMO порожня база лишається порожньою', async () => {
    Post.count.mockResolvedValue(0);
    expect(await seedDatabase()).toEqual({ source: 'none', count: 0 });
  });
});

describe('seedUsers', () => {
  it('не створює користувачів поза режимом розробки', async () => {
    users.countUsers.mockResolvedValue(0);
    expect(await seedUsers()).toBe('missing');
    expect(users.createUser).not.toHaveBeenCalled();
  });

  it('нічого не робить, якщо користувачі вже є', async () => {
    users.countUsers.mockResolvedValue(2);
    expect(await seedUsers()).toBe('exists');
  });
});
