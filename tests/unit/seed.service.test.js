import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/models/post.model.js', () => ({ count: vi.fn(), insertMany: vi.fn() }));
vi.mock('../../src/services/user.service.js', () => ({ countUsers: vi.fn(), createUser: vi.fn() }));

const Post = await import('../../src/models/post.model.js');
const users = await import('../../src/services/user.service.js');
const { seedDatabase, seedUsers } = await import('../../src/services/seed.service.js');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('seedDatabase', () => {
  it('без SEED_DEMO порожня база лишається порожньою', async () => {
    Post.count.mockResolvedValue(0);
    expect(await seedDatabase()).toBe(0);
    expect(Post.insertMany).not.toHaveBeenCalled();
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
