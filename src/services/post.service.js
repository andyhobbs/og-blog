// Бізнес-логіка постів. Дані — через models/post.model.js, помилки — AppError.
import { env } from '../config/env.js';
import * as Post from '../models/post.model.js';
import { AppError } from '../utils/AppError.js';

// OG-картинка лише для ботів; сайт показує звичайну обкладинку: власну або загальну згенеровану
export const coverUrlFor = (post) => post.cover || `/covers/posts/${post.id}.svg`;
const toPublic = (post) => ({ ...post, coverUrl: coverUrlFor(post) });

export async function listPosts({ page, limit, q, tag }) {
  const { rows, total } = await Post.findMany({ q, tag, limit, offset: (page - 1) * limit });
  return {
    posts: rows.map(toPublic),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}

/** Пост або null — для сторінок, де відсутність поста не є помилкою API */
export const findPost = async (id) => (await Post.findById(id)) ?? null;

export async function getPost(id) {
  const post = await Post.findById(id);
  if (!post) throw AppError.notFound('Пост не знайдено', 'POST_NOT_FOUND');
  return toPublic(post);
}

export const createPost = async (data) => toPublic(await Post.insert(data));

export async function replacePost(id, data) {
  const post = await Post.update(id, data);
  if (!post) throw AppError.notFound('Пост не знайдено', 'POST_NOT_FOUND');
  return toPublic(post);
}

export async function patchPost(id, patch) {
  const existing = await Post.findById(id);
  if (!existing) throw AppError.notFound('Пост не знайдено', 'POST_NOT_FOUND');
  return toPublic(await Post.update(id, { ...existing, ...patch }));
}

export async function deletePost(id) {
  if (!(await Post.remove(id))) throw AppError.notFound('Пост не знайдено', 'POST_NOT_FOUND');
}

export const getSiteStats = async () => ({
  ...(await Post.stats()),
  siteName: env.SITE_NAME,
  tagline: env.SITE_TAGLINE,
});
