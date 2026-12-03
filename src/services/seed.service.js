// Початкове заповнення порожньої бази: імпорт posts.json з першої версії або демо-пости.
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import * as Post from '../models/post.model.js';
import { seedPosts } from '../models/post.seed.js';

/** @returns {{ source: 'none' | 'legacy' | 'demo', count: number }} */
export function seedDatabase() {
  if (Post.count() > 0) return { source: 'none', count: 0 };

  const legacyFile = path.join(env.DATA_DIR, 'posts.json');
  if (fs.existsSync(legacyFile)) {
    const posts = JSON.parse(fs.readFileSync(legacyFile, 'utf8'));
    Post.insertMany(posts);
    return { source: 'legacy', count: posts.length };
  }
  if (env.SEED_DEMO) {
    const posts = seedPosts();
    Post.insertMany(posts);
    return { source: 'demo', count: posts.length };
  }
  return { source: 'none', count: 0 };
}
