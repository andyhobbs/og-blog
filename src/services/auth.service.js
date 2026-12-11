// Вхід і сесії без сховища сесій: токен у cookie — { id користувача, відбиток пароля, термін дії }, підписаний HMAC.
// Ключ підпису — SESSION_SECRET або випадковий ключ у базі, спільний для всіх інстансів (Vercel).
// На кожен запит з cookie користувач читається з бази: видалення, зміна ролі чи пароля діють одразу.
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import * as Secret from '../models/secret.model.js';
import { AppError } from '../utils/AppError.js';
import { checkCredentials, findUserById } from './user.service.js';

export const SESSION_COOKIE = 'session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

let secretPromise;
function getSecret() {
  secretPromise ??= env.SESSION_SECRET
    ? Promise.resolve(env.SESSION_SECRET)
    : Secret.getOrCreate('session', crypto.randomBytes(32).toString('base64url')).catch((err) => {
        secretPromise = undefined;
        throw err;
      });
  return secretPromise;
}

const sign = async (payload) =>
  crypto
    .createHmac('sha256', await getSecret())
    .update(payload)
    .digest('base64url');

// Зміна пароля змінює відбиток — старі сесії стають недійсними
const fingerprint = (passwordHash) => crypto.createHash('sha256').update(passwordHash).digest('base64url').slice(0, 12);

const publicUser = ({ id, username, role }) => ({ id, username, role });

/** @param {{ id: number, passwordHash: string }} user @returns {Promise<string>} токен для cookie */
export async function createSession(user, now = Date.now()) {
  const data = { uid: user.id, pf: fingerprint(user.passwordHash), exp: now + SESSION_TTL_MS };
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  return `${payload}.${await sign(payload)}`;
}

/** @returns {Promise<{ id: number, username: string, role: string } | null>} */
export async function verifySession(token, now = Date.now()) {
  if (typeof token !== 'string') return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(await sign(payload));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;

  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!Number.isInteger(data?.uid) || typeof data.exp !== 'number' || data.exp <= now) return null;
  const user = await findUserById(data.uid);
  if (!user || fingerprint(user.passwordHash) !== data.pf) return null;
  return publicUser(user);
}

/** @returns {Promise<{ user: object, token: string }>} */
export async function login({ username, password }) {
  const user = await checkCredentials(username, password);
  if (!user) throw new AppError('Неправильний логін або пароль', 401, 'INVALID_CREDENTIALS');
  return { user: publicUser(user), token: await createSession(user) };
}
