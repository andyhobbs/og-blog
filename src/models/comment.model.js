// Доступ до таблиці comments. Лише SQL і перетворення рядків БД в об'єкти.
import { db } from '../config/database.js';

const toComment = (row) =>
  row && {
    id: row.id,
    postId: row.post_id,
    parentId: row.parent_id,
    author: row.author,
    body: row.body,
    depth: row.depth,
    createdAt: row.created_at,
  };

// Усі коментарі поста в хронологічному порядку (дерево будує сервіс)
export const findByPost = (postId) =>
  db.prepare('SELECT * FROM comments WHERE post_id = ? ORDER BY created_at, id').all(postId).map(toComment);

export const findById = (id) => toComment(db.prepare('SELECT * FROM comments WHERE id = ?').get(id));

export function insert({ postId, parentId = null, author, body, depth = 0 }) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO comments (post_id, parent_id, author, body, depth, created_at)
       VALUES (@postId, @parentId, @author, @body, @depth, @createdAt)`,
    )
    .run({ postId, parentId, author, body, depth, createdAt: new Date().toISOString() });
  return findById(Number(lastInsertRowid));
}
