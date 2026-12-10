// Доступ до таблиці posts. Лише SQL і перетворення рядків БД в об'єкти, без бізнес-логіки.
import { query, transaction } from '../config/database.js';

// Кількість коментарів рахується з таблиці comments, а не зберігається в posts
const COMMENT_COUNT = '(SELECT COUNT(*)::int FROM comments WHERE comments.post_id = posts.id) AS comment_count';
const SELECT_POST = `SELECT posts.*, ${COMMENT_COUNT} FROM posts`;

const iso = (value) => new Date(value).toISOString();

const toPost = (row) =>
  row && {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    author: row.author,
    cover: row.cover,
    tags: row.tags,
    comments: row.comment_count,
    publishedAt: iso(row.published_at),
    updatedAt: iso(row.updated_at),
  };

function buildFilter({ q = '', tag = '' }) {
  const where = [];
  const params = [];
  if (q) {
    params.push(`%${q}%`);
    // Регістр літер ILIKE визначає за локаллю бази: у локалі C (буває в Neon) «Олена» не збігається з «олена».
    // Вбудований Unicode-колейшн pg_c_utf8 (PostgreSQL 17+) однаковий на будь-якому сервері й не потребує ICU.
    const p = `$${params.length}`;
    const ilike = (column) => `${column} ILIKE ${p} COLLATE "pg_c_utf8"`;
    where.push(`(${ilike('title')} OR ${ilike('excerpt')} OR ${ilike('author')})`);
  }
  if (tag) {
    params.push(tag);
    where.push(`$${params.length} = ANY (tags)`);
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

export async function findMany({ q, tag, limit, offset }) {
  const { sql, params } = buildFilter({ q, tag });
  const n = params.length;
  const [total, rows] = await Promise.all([
    query(`SELECT COUNT(*)::int AS n FROM posts ${sql}`, params),
    query(`${SELECT_POST} ${sql} ORDER BY published_at DESC, id DESC LIMIT $${n + 1} OFFSET $${n + 2}`, [
      ...params,
      limit,
      offset,
    ]),
  ]);
  return { rows: rows.rows.map(toPost), total: total.rows[0].n };
}

export async function findById(id) {
  const { rows } = await query(`${SELECT_POST} WHERE posts.id = $1`, [id]);
  return toPost(rows[0]);
}

export async function count() {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM posts');
  return rows[0].n;
}

export async function insert({ title, excerpt, body, author, cover, tags }) {
  const { rows } = await query(
    `INSERT INTO posts (title, excerpt, body, author, cover, tags)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *, 0 AS comment_count`,
    [title, excerpt, body, author, cover, tags],
  );
  return toPost(rows[0]);
}

// Масова вставка з явними id і датами (демо-дані, імпорт) одним запитом.
// ON CONFLICT: два паралельні холодні старти можуть засівати одночасно — дублікати пропускаються.
export async function insertMany(posts) {
  const records = posts.map((p) => ({
    id: p.id,
    title: p.title,
    excerpt: p.excerpt ?? '',
    body: p.body ?? '',
    author: p.author ?? '',
    cover: p.cover ?? '',
    tags: p.tags || [],
    published_at: p.publishedAt,
    updated_at: p.updatedAt ?? p.publishedAt,
  }));
  await transaction(async (tx) => {
    await tx.query(
      `INSERT INTO posts (id, title, excerpt, body, author, cover, tags, published_at, updated_at)
       SELECT id, title, excerpt, body, author, cover, ARRAY(SELECT jsonb_array_elements_text(tags)),
              published_at, updated_at
       FROM jsonb_to_recordset($1::jsonb) AS x(id int, title text, excerpt text, body text, author text,
            cover text, tags jsonb, published_at timestamptz, updated_at timestamptz)
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(records)],
    );
    // явні id не рухають лічильник identity — наступний новий пост отримає MAX(id) + 1
    await tx.query(
      "SELECT setval(pg_get_serial_sequence('posts', 'id'), (SELECT MAX(id) FROM posts)) WHERE EXISTS (SELECT 1 FROM posts)",
    );
  });
}

// updated_at змінюється -> змінюється ?v= в og:image -> месенджери беруть нову картинку
export async function update(id, { title, excerpt, body, author, cover, tags }) {
  const { rows } = await query(
    `UPDATE posts SET title = $2, excerpt = $3, body = $4, author = $5, cover = $6, tags = $7,
       updated_at = clock_timestamp()
     WHERE id = $1
     RETURNING *, ${COMMENT_COUNT}`,
    [id, title, excerpt, body, author, cover, tags],
  );
  return toPost(rows[0]) ?? null;
}

export async function remove(id) {
  const { rowCount } = await query('DELETE FROM posts WHERE id = $1', [id]);
  return rowCount > 0;
}

export async function stats() {
  const [total, authors, topics] = await Promise.all([
    count(),
    query("SELECT COUNT(DISTINCT author)::int AS n FROM posts WHERE author <> ''"),
    // COLLATE "C": порядок однаковий у будь-якій локалі сервера
    query(
      `SELECT tag, COUNT(*)::int AS n FROM posts, unnest(tags) AS tag
       GROUP BY tag ORDER BY n DESC, tag COLLATE "C" LIMIT 8`,
    ),
  ]);
  return { count: total, authors: authors.rows[0].n, topics: topics.rows };
}
