// Доступ до таблиці posts. Лише SQL і перетворення рядків БД в об'єкти, без бізнес-логіки.
import { db } from '../config/database.js';

// Кількість коментарів рахується з таблиці comments, а не зберігається в posts
const SELECT_POST =
  'SELECT posts.*, (SELECT COUNT(*) FROM comments WHERE comments.post_id = posts.id) AS comment_count FROM posts';

const toPost = (row) =>
  row && {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    author: row.author,
    cover: row.cover,
    tags: JSON.parse(row.tags),
    comments: row.comment_count,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  };

function buildFilter({ q = '', tag = '' }) {
  const where = [];
  const params = {};
  if (q) {
    where.push('(title LIKE @q OR excerpt LIKE @q OR author LIKE @q)');
    params.q = `%${q}%`;
  }
  if (tag) {
    where.push('EXISTS (SELECT 1 FROM json_each(posts.tags) WHERE value = @tag)');
    params.tag = tag;
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

export function findMany({ q, tag, limit, offset }) {
  const { sql, params } = buildFilter({ q, tag });
  const total = db.prepare(`SELECT COUNT(*) AS n FROM posts ${sql}`).get(params).n;
  const rows = db
    .prepare(`${SELECT_POST} ${sql} ORDER BY published_at DESC, id DESC LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit, offset });
  return { rows: rows.map(toPost), total };
}

export const findById = (id) => toPost(db.prepare(`${SELECT_POST} WHERE posts.id = ?`).get(id));

export const count = () => db.prepare('SELECT COUNT(*) AS n FROM posts').get().n;

export function insert({ title, excerpt, body, author, cover, tags }) {
  const now = new Date().toISOString();
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO posts (title, excerpt, body, author, cover, tags, published_at, updated_at)
       VALUES (@title, @excerpt, @body, @author, @cover, @tags, @now, @now)`,
    )
    .run({ title, excerpt, body, author, cover, tags: JSON.stringify(tags), now });
  return findById(Number(lastInsertRowid));
}

// Масова вставка з явними id і датами (демо-дані, імпорт)
export const insertMany = db.transaction((posts) => {
  const stmt = db.prepare(
    `INSERT INTO posts (id, title, excerpt, body, author, cover, tags, published_at, updated_at)
     VALUES (@id, @title, @excerpt, @body, @author, @cover, @tags, @publishedAt, @updatedAt)`,
  );
  for (const p of posts) {
    stmt.run({
      id: p.id,
      title: p.title,
      excerpt: p.excerpt ?? '',
      body: p.body ?? '',
      author: p.author ?? '',
      cover: p.cover ?? '',
      tags: JSON.stringify(p.tags || []),
      publishedAt: p.publishedAt,
      updatedAt: p.updatedAt ?? p.publishedAt,
    });
  }
});

// updated_at змінюється -> змінюється ?v= в og:image -> месенджери беруть нову картинку
export function update(id, { title, excerpt, body, author, cover, tags }) {
  const { changes } = db
    .prepare(
      `UPDATE posts SET title=@title, excerpt=@excerpt, body=@body, author=@author, cover=@cover, tags=@tags,
       updated_at=@now WHERE id=@id`,
    )
    .run({ id, title, excerpt, body, author, cover, tags: JSON.stringify(tags), now: new Date().toISOString() });
  return changes ? findById(id) : null;
}

export const remove = (id) => db.prepare('DELETE FROM posts WHERE id = ?').run(id).changes > 0;

export function stats() {
  return {
    count: count(),
    authors: db.prepare("SELECT COUNT(DISTINCT author) AS n FROM posts WHERE author <> ''").get().n,
    topics: db
      .prepare(
        `SELECT value AS tag, COUNT(*) AS n FROM posts, json_each(posts.tags)
         GROUP BY value ORDER BY n DESC, value LIMIT 8`,
      )
      .all(),
  };
}
