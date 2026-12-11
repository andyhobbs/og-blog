// Початкове заповнення порожньої бази: імпорт posts.json з першої версії або демо-пости.
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import * as Post from '../models/post.model.js';
import { seedPosts } from '../models/post.seed.js';
import { countUsers, createUser } from './user.service.js';

/** @returns {Promise<{ source: 'none' | 'legacy' | 'demo', count: number }>} */
export async function seedDatabase() {
  if ((await Post.count()) > 0) return { source: 'none', count: 0 };

  const legacyFile = path.join(env.DATA_DIR, 'posts.json');
  if (fs.existsSync(legacyFile)) {
    const posts = JSON.parse(fs.readFileSync(legacyFile, 'utf8'));
    await Post.insertMany(posts);
    return { source: 'legacy', count: posts.length };
  }
  if (env.SEED_DEMO) {
    const posts = seedPosts();
    await Post.insertMany(posts);
    return { source: 'demo', count: posts.length };
  }
  return { source: 'none', count: 0 };
}

/**
 * Користувачі при старті сервера. У розробці (NODE_ENV=development) порожня база отримує admin / admin.
 * В інших режимах користувачів створюють лише через scripts/users.js.
 * @returns {Promise<'created' | 'exists' | 'missing'>}
 */
export async function seedUsers() {
  if ((await countUsers()) > 0) return 'exists';
  if (env.NODE_ENV !== 'development') return 'missing';
  await createUser({ username: 'admin', password: 'admin123', role: 'admin' });
  return 'created';
}
