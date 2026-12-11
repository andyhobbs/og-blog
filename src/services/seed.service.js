// Початкове заповнення порожньої бази при локальному запуску (server.js): демо-пости й dev-адміністратор.
import { env } from '../config/env.js';
import * as Post from '../models/post.model.js';
import { seedPosts } from '../models/post.seed.js';
import { countUsers, createUser } from './user.service.js';

/** Демо-пости в порожню базу (SEED_DEMO). @returns {Promise<number>} скільки постів створено */
export async function seedDatabase() {
  if (!env.SEED_DEMO || (await Post.count()) > 0) return 0;
  const posts = seedPosts();
  await Post.insertMany(posts);
  return posts.length;
}

/**
 * Користувачі при старті сервера. У розробці (NODE_ENV=development) порожня база отримує admin / admin123.
 * В інших режимах користувачів створюють лише через scripts/users.js.
 * @returns {Promise<'created' | 'exists' | 'missing'>}
 */
export async function seedUsers() {
  if ((await countUsers()) > 0) return 'exists';
  if (env.NODE_ENV !== 'development') return 'missing';
  await createUser({ username: 'admin', password: 'admin123', role: 'admin' });
  return 'created';
}
