import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/models/user.model.js', () => ({
  insert: vi.fn(),
  findByUsername: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}));

const User = await import('../../src/models/user.model.js');
const { checkCredentials, createUser, hashPassword, removeUser, setRole, verifyPassword } =
  await import('../../src/services/user.service.js');

beforeEach(() => vi.clearAllMocks());

describe('user.service', () => {
  it('хешує пароль scrypt із сіллю і перевіряє його', async () => {
    const a = await hashPassword('correct horse');
    const b = await hashPassword('correct horse');
    expect(a).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(a).not.toBe(b);
    expect(await verifyPassword('correct horse', a)).toBe(true);
    expect(await verifyPassword('wrong', a)).toBe(false);
    expect(await verifyPassword('x', 'plain')).toBe(false);
  });

  it('createUser нормалізує логін, хешує пароль і перевіряє роль', async () => {
    User.insert.mockImplementation(async (u) => ({ id: 1, username: u.username, role: u.role }));
    expect(await createUser({ username: ' Alice ', password: 'password1', role: 'admin' })).toEqual({
      id: 1,
      username: 'alice',
      role: 'admin',
    });
    const saved = User.insert.mock.calls[0][0];
    expect(saved.passwordHash).toMatch(/^scrypt\$/);
    expect(saved.passwordHash).not.toContain('password1');

    await expect(createUser({ username: 'bob', password: 'password1', role: 'root' })).rejects.toMatchObject({
      statusCode: 422,
    });
    await expect(createUser({ username: 'bob', password: 'short' })).rejects.toMatchObject({ statusCode: 422 });
    await expect(createUser({ username: 'a b', password: 'password1' })).rejects.toMatchObject({ statusCode: 422 });
  });

  it('createUser — 409, якщо логін зайнятий', async () => {
    User.insert.mockResolvedValue(null);
    await expect(createUser({ username: 'alice', password: 'password1' })).rejects.toMatchObject({
      statusCode: 409,
      code: 'USER_EXISTS',
    });
  });

  it('setRole і removeUser — 404 для неіснуючого користувача', async () => {
    User.update.mockResolvedValue(null);
    User.remove.mockResolvedValue(false);
    await expect(setRole('ghost', 'admin')).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
    await expect(removeUser('ghost')).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
  });

  it('checkCredentials', async () => {
    const user = { id: 1, username: 'alice', role: 'user', passwordHash: await hashPassword('password1') };
    User.findByUsername.mockImplementation(async (name) => (name === 'alice' ? user : null));
    expect(await checkCredentials('Alice', 'password1')).toBe(user);
    expect(await checkCredentials('alice', 'nope')).toBeNull();
    expect(await checkCredentials('ghost', 'password1')).toBeNull();
  });
});
