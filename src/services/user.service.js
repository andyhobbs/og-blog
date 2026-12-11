// Користувачі: створення, зміна пароля й ролі, перевірка пароля. Хеш — scrypt з вбудованого crypto.
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import * as User from '../models/user.model.js';
import { passwordSchema, roleSchema, usernameSchema } from '../models/user.schema.js';
import { AppError } from '../utils/AppError.js';

const scrypt = promisify(crypto.scrypt);
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError(result.error.issues[0].message, 422, 'VALIDATION_ERROR');
  return result.data;
}

/** Формат: scrypt$N$r$p$<сіль base64>$<хеш base64> — параметри зберігаються, щоб їх можна було змінити */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const { N, r, p, keylen } = SCRYPT;
  const hash = await scrypt(password, salt, keylen, { N, r, p });
  return ['scrypt', N, r, p, salt.toString('base64'), hash.toString('base64')].join('$');
}

export async function verifyPassword(password, stored) {
  const [algo, N, r, p, salt, hash] = String(stored).split('$');
  if (algo !== 'scrypt' || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return crypto.timingSafeEqual(actual, expected);
}

// Хеш для неіснуючого користувача: перевірка займає стільки ж часу і не видає, чи існує логін
const dummyHash = hashPassword(crypto.randomBytes(16).toString('hex'));

export async function createUser({ username, password, role = 'user' }) {
  const user = await User.insert({
    username: parse(usernameSchema, username),
    passwordHash: await hashPassword(parse(passwordSchema, password)),
    role: parse(roleSchema, role),
  });
  if (!user) throw new AppError('Такий логін уже є', 409, 'USER_EXISTS');
  return user;
}

export async function setPassword(username, password) {
  const user = await User.update(parse(usernameSchema, username), {
    passwordHash: await hashPassword(parse(passwordSchema, password)),
  });
  if (!user) throw AppError.notFound('Користувача не знайдено', 'USER_NOT_FOUND');
  return user;
}

export async function setRole(username, role) {
  const user = await User.update(parse(usernameSchema, username), { role: parse(roleSchema, role) });
  if (!user) throw AppError.notFound('Користувача не знайдено', 'USER_NOT_FOUND');
  return user;
}

export async function removeUser(username) {
  if (!(await User.remove(parse(usernameSchema, username)))) {
    throw AppError.notFound('Користувача не знайдено', 'USER_NOT_FOUND');
  }
}

export const listUsers = () => User.list();
export const countUsers = () => User.count();
export const findUserById = (id) => User.findById(id);

/** @returns {Promise<object | null>} користувач (з хешем) або null, якщо логін чи пароль неправильні */
export async function checkCredentials(username, password) {
  const user = await User.findByUsername(String(username).trim().toLowerCase());
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  return ok && user ? user : null;
}
