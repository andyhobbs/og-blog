// Запити від імені користувача: supertest з cookie чинної сесії. Користувач створюється в базі тестового файлу.
import request from 'supertest';
import { createSession, SESSION_COOKIE } from '../../src/services/auth.service.js';
import { createUser } from '../../src/services/user.service.js';
import * as User from '../../src/models/user.model.js';

export const TEST_PASSWORD = 'test-password';

/** Знаходить або створює користувача й повертає { user, cookie } */
export async function sessionFor(username = 'admin', role = 'admin') {
  const existing = await User.findByUsername(username);
  if (!existing) await createUser({ username, password: TEST_PASSWORD, role });
  const user = await User.findByUsername(username);
  return { user, cookie: `${SESSION_COOKIE}=${await createSession(user)}` };
}

export async function asUser(app, username, role) {
  const { cookie } = await sessionFor(username, role);
  const call = (method) => (url) => request(app)[method](url).set('Cookie', cookie);
  return { get: call('get'), post: call('post'), put: call('put'), patch: call('patch'), delete: call('delete') };
}

export const asAdmin = (app) => asUser(app, 'admin', 'admin');
