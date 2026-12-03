// SQLite-сховище постів (better-sqlite3: синхронний, швидкий, без окремого сервера БД).
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { seedPosts } from './seed.js';

const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(path.join(DATA_DIR, 'app.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS posts (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT    NOT NULL,
    excerpt      TEXT    NOT NULL DEFAULT '',
    body         TEXT    NOT NULL DEFAULT '',
    author       TEXT    NOT NULL DEFAULT '',
    tags         TEXT    NOT NULL DEFAULT '[]',   -- JSON-масив рядків
    comments     INTEGER NOT NULL DEFAULT 0,
    published_at TEXT    NOT NULL,
    updated_at   TEXT    NOT NULL
  );
  CREATE INDEX IF NOT EXISTS posts_published ON posts (published_at DESC);
`);

// Міграція: обкладинка поста (URL завантаженого файлу або зовнішній https-URL; порожньо = загальна)
if (!db.prepare('PRAGMA table_info(posts)').all().some((c) => c.name === 'cover')) {
  db.exec("ALTER TABLE posts ADD COLUMN cover TEXT NOT NULL DEFAULT ''");
}

const insert = db.prepare(`
  INSERT INTO posts (id, title, excerpt, body, author, tags, comments, published_at, updated_at)
  VALUES (@id, @title, @excerpt, @body, @author, @tags, @comments, @publishedAt, @updatedAt)
`);

// Перший запуск: імпорт зі старого posts.json (попередня версія) або демо-дані
if (db.prepare('SELECT COUNT(*) AS n FROM posts').get().n === 0) {
  const legacy = path.join(DATA_DIR, 'posts.json');
  let rows;
  try {
    rows = JSON.parse(fs.readFileSync(legacy, 'utf8'));
    console.log(`Імпорт ${rows.length} постів з ${legacy}`);
  } catch {
    rows = seedPosts();
  }
  db.transaction((list) => {
    for (const p of list) insert.run({ comments: 0, ...p, tags: JSON.stringify(p.tags || []) });
  })(rows);
}

const toPost = (row) =>
  row && {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    author: row.author,
    cover: row.cover,
    tags: JSON.parse(row.tags),
    comments: row.comments,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  };

export function listPosts({ q = '', tag = '', page = 1, limit = 12 } = {}) {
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
  const sql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS n FROM posts ${sql}`).get(params).n;
  const items = db
    .prepare(`SELECT * FROM posts ${sql} ORDER BY published_at DESC, id DESC LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit, offset: (page - 1) * limit })
    .map(toPost);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}

export const getPost = (id) => toPost(db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(id)));

export function validatePost(input = {}) {
  const errors = {};
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const post = {
    title: str(input.title),
    excerpt: str(input.excerpt),
    body: str(input.body),
    author: str(input.author),
    cover: str(input.cover),
    tags: (Array.isArray(input.tags) ? input.tags : String(input.tags || '').split(','))
      .map((t) => String(t).trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 5),
  };
  if (!post.title) errors.title = 'Заголовок обов\'язковий';
  else if (post.title.length > 200) errors.title = 'Не довше 200 символів';
  if (post.excerpt.length > 300) errors.excerpt = 'Не довше 300 символів';
  if (post.author.length > 80) errors.author = 'Не довше 80 символів';
  if (post.tags.some((t) => t.length > 30)) errors.tags = 'Тег не довше 30 символів';
  if (post.cover && !/^\/uploads\/[\w.-]+$/.test(post.cover) && !/^https:\/\/\S+$/.test(post.cover)) {
    errors.cover = 'Обкладинка: завантажений файл або https-посилання';
  }
  return { post, errors: Object.keys(errors).length ? errors : null };
}

export function createPost(data) {
  const now = new Date().toISOString();
  const { lastInsertRowid } = db
    .prepare(`INSERT INTO posts (title, excerpt, body, author, cover, tags, published_at, updated_at)
              VALUES (@title, @excerpt, @body, @author, @cover, @tags, @now, @now)`)
    .run({ ...data, tags: JSON.stringify(data.tags), now });
  return getPost(lastInsertRowid);
}

export function updatePost(id, data) {
  // updated_at змінюється -> змінюється ?v= у og:image -> месенджери візьмуть нову картинку
  const { changes } = db
    .prepare(`UPDATE posts SET title=@title, excerpt=@excerpt, body=@body, author=@author, cover=@cover, tags=@tags,
              updated_at=@now WHERE id=@id`)
    .run({ ...data, tags: JSON.stringify(data.tags), now: new Date().toISOString(), id: Number(id) });
  return changes ? getPost(id) : null;
}

export const deletePost = (id) => db.prepare('DELETE FROM posts WHERE id = ?').run(Number(id)).changes > 0;

export function siteStats() {
  const count = db.prepare('SELECT COUNT(*) AS n FROM posts').get().n;
  const authors = db.prepare("SELECT COUNT(DISTINCT author) AS n FROM posts WHERE author <> ''").get().n;
  const topics = db
    .prepare(`SELECT value AS tag, COUNT(*) AS n FROM posts, json_each(posts.tags)
              GROUP BY value ORDER BY n DESC, value LIMIT 8`)
    .all();
  return { count, authors, topics };
}

export const readingTime = (text = '') => Math.max(1, Math.round(text.split(/\s+/).length / 200));
