// Бізнес-логіка постів. Дані — через models/post.model.js, помилки — AppError.
import { env } from '../config/env.js';
import * as Post from '../models/post.model.js';
import { AppError } from '../utils/AppError.js';

// OG-картинка лише для ботів; сайт показує звичайну обкладинку: власну або загальну згенеровану
export const coverUrlFor = (post) => post.cover || `/covers/posts/${post.id}.svg`;
const toPublic = (post) => ({ ...post, coverUrl: coverUrlFor(post) });

export function listPosts({ page, limit, q, tag }) {
  const { rows, total } = Post.findMany({ q, tag, limit, offset: (page - 1) * limit });
  return {
    posts: rows.map(toPublic),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}

/** Пост або null — для сторінок, де відсутність поста не є помилкою API */
export const findPost = (id) => Post.findById(id) ?? null;

export function getPost(id) {
  const post = Post.findById(id);
  if (!post) throw AppError.notFound('Пост не знайдено', 'POST_NOT_FOUND');
  return toPublic(post);
}

export const createPost = (data) => toPublic(Post.insert(data));

export function replacePost(id, data) {
  const post = Post.update(id, data);
  if (!post) throw AppError.notFound('Пост не знайдено', 'POST_NOT_FOUND');
  return toPublic(post);
}

export function patchPost(id, patch) {
  const existing = Post.findById(id);
  if (!existing) throw AppError.notFound('Пост не знайдено', 'POST_NOT_FOUND');
  return toPublic(Post.update(id, { ...existing, ...patch }));
}

export function deletePost(id) {
  if (!Post.remove(id)) throw AppError.notFound('Пост не знайдено', 'POST_NOT_FOUND');
}

export const getSiteStats = () => ({ ...Post.stats(), siteName: env.SITE_NAME, tagline: env.SITE_TAGLINE });
