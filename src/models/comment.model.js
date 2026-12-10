// Доступ до таблиці comments. Лише SQL і перетворення рядків БД в об'єкти.
import { query } from '../config/database.js';

const toComment = (row) =>
  row && {
    id: row.id,
    postId: row.post_id,
    parentId: row.parent_id,
    author: row.author,
    body: row.body,
    depth: row.depth,
    createdAt: new Date(row.created_at).toISOString(),
  };

// Усі коментарі поста в хронологічному порядку (дерево будує сервіс)
export async function findByPost(postId) {
  const { rows } = await query('SELECT * FROM comments WHERE post_id = $1 ORDER BY created_at, id', [postId]);
  return rows.map(toComment);
}

export async function findById(id) {
  const { rows } = await query('SELECT * FROM comments WHERE id = $1', [id]);
  return toComment(rows[0]);
}

export async function insert({ postId, parentId = null, author, body, depth = 0 }) {
  const { rows } = await query(
    `INSERT INTO comments (post_id, parent_id, author, body, depth, created_at)
     VALUES ($1, $2, $3, $4, $5, clock_timestamp())
     RETURNING *`,
    [postId, parentId, author, body, depth],
  );
  return toComment(rows[0]);
}
