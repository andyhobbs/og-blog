import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/models/secret.model.js', () => ({ getOrCreate: vi.fn(async () => 'x'.repeat(43)) }));
vi.mock('../../src/services/user.service.js', () => ({ findUserById: vi.fn(), checkCredentials: vi.fn() }));

const users = await import('../../src/services/user.service.js');
const { createSession, login, SESSION_TTL_MS, verifySession } = await import('../../src/services/auth.service.js');

const admin = { id: 1, username: 'admin', role: 'admin', passwordHash: 'scrypt$hash-1' };

beforeEach(() => {
  vi.clearAllMocks();
  users.findUserById.mockImplementation(async (id) => (id === 1 ? admin : null));
});

describe('auth.service', () => {
  it('перевіряє власний токен і повертає користувача без хешу', async () => {
    expect(await verifySession(await createSession(admin))).toEqual({ id: 1, username: 'admin', role: 'admin' });
  });

  it('відхиляє прострочений, підроблений і зламаний токен', async () => {
    const now = Date.now();
    const token = await createSession(admin, now);
    expect(await verifySession(token, now + SESSION_TTL_MS + 1)).toBeNull();

    const [payload, signature] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ uid: 1, pf: 'x', exp: now * 2 })).toString('base64url');
    expect(await verifySession(`${forged}.${signature}`)).toBeNull();
    expect(await verifySession(`${payload}.${signature}x`)).toBeNull();
    expect(await verifySession(`${payload}.${signature}.x`)).toBeNull();
    expect(await verifySession(undefined)).toBeNull();
    expect(await verifySession('garbage')).toBeNull();
  });

  it('токен недійсний після видалення користувача або зміни пароля', async () => {
    const token = await createSession(admin);
    users.findUserById.mockResolvedValueOnce(null);
    expect(await verifySession(token)).toBeNull();
    users.findUserById.mockResolvedValueOnce({ ...admin, passwordHash: 'scrypt$hash-2' });
    expect(await verifySession(token)).toBeNull();
  });

  it('login віддає токен лише для правильних даних', async () => {
    users.checkCredentials.mockResolvedValueOnce(admin);
    const { user, token } = await login({ username: 'admin', password: 'secret' });
    expect(user).toEqual({ id: 1, username: 'admin', role: 'admin' });
    expect(await verifySession(token)).toEqual(user);

    users.checkCredentials.mockResolvedValueOnce(null);
    await expect(login({ username: 'admin', password: 'nope' })).rejects.toMatchObject({ statusCode: 401 });
  });
});
