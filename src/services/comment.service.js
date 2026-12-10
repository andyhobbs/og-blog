// Бізнес-логіка коментарів: дерево відповідей з обмеженням глибини.
import * as Comment from '../models/comment.model.js';
import { AppError } from '../utils/AppError.js';
import { getPost } from './post.service.js';

// Глибина кореневого коментаря — 0. Глибше вкладати не можна (UI ховає кнопку «Відповісти»).
export const MAX_DEPTH = 5;
export const ANONYMOUS = 'Анонім';

/** Плоский список (у хронологічному порядку) -> дерево { ...comment, replies: [] } */
export function buildTree(comments) {
  const nodes = new Map(comments.map((c) => [c.id, { ...c, replies: [] }]));
  const roots = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : null;
    (parent ? parent.replies : roots).push(node);
  }
  return roots;
}

export async function listComments(postId) {
  await getPost(postId); // 404, якщо поста немає
  const comments = await Comment.findByPost(postId);
  return { comments: buildTree(comments), total: comments.length, maxDepth: MAX_DEPTH };
}

export async function createComment(postId, { author, body, parentId }) {
  await getPost(postId);

  let depth = 0;
  if (parentId) {
    const parent = await Comment.findById(parentId);
    if (!parent || parent.postId !== postId) {
      throw new AppError('Перевірте введені дані', 422, 'VALIDATION_ERROR', {
        parentId: 'Коментар, на який ви відповідаєте, не знайдено',
      });
    }
    if (parent.depth >= MAX_DEPTH) {
      throw new AppError('Перевірте введені дані', 422, 'VALIDATION_ERROR', {
        parentId: 'Гілка обговорення занадто глибока',
      });
    }
    depth = parent.depth + 1;
  }

  const comment = await Comment.insert({ postId, parentId, author: author || ANONYMOUS, body, depth });
  return { ...comment, replies: [] };
}
