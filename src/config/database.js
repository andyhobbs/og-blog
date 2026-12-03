// Підключення до SQLite (better-sqlite3) і міграції схеми.
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { env } from './env.js';

fs.mkdirSync(env.DATA_DIR, { recursive: true });

export const db = new Database(path.join(env.DATA_DIR, 'app.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Міграції виконуються по черзі; номер останньої зберігається в user_version
const migrations = [
  `CREATE TABLE IF NOT EXISTS posts (
     id           INTEGER PRIMARY KEY AUTOINCREMENT,
     title        TEXT    NOT NULL,
     excerpt      TEXT    NOT NULL DEFAULT '',
     body         TEXT    NOT NULL DEFAULT '',
     author       TEXT    NOT NULL DEFAULT '',
     tags         TEXT    NOT NULL DEFAULT '[]',
     comments     INTEGER NOT NULL DEFAULT 0,
     published_at TEXT    NOT NULL,
     updated_at   TEXT    NOT NULL
   );
   CREATE INDEX IF NOT EXISTS posts_published ON posts (published_at DESC);`,
  // обкладинка: URL завантаженого файлу або https-посилання; порожньо — загальна
  (database) => {
    const hasCover = database
      .prepare('PRAGMA table_info(posts)')
      .all()
      .some((c) => c.name === 'cover');
    if (!hasCover) database.exec("ALTER TABLE posts ADD COLUMN cover TEXT NOT NULL DEFAULT ''");
  },
  // коментарі деревом: parent_id посилається на інший коментар того ж поста; depth — рівень вкладеності.
  // Колонка posts.comments містила демо-числа — тепер кількість рахується з таблиці comments.
  `CREATE TABLE IF NOT EXISTS comments (
     id         INTEGER PRIMARY KEY AUTOINCREMENT,
     post_id    INTEGER NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
     parent_id  INTEGER REFERENCES comments (id) ON DELETE CASCADE,
     author     TEXT    NOT NULL,
     body       TEXT    NOT NULL,
     depth      INTEGER NOT NULL DEFAULT 0,
     created_at TEXT    NOT NULL
   );
   CREATE INDEX IF NOT EXISTS comments_post ON comments (post_id, created_at);
   CREATE INDEX IF NOT EXISTS comments_parent ON comments (parent_id);
   ALTER TABLE posts DROP COLUMN comments;`,
];

function migrate(database) {
  const current = database.pragma('user_version', { simple: true });
  database.transaction(() => {
    migrations.slice(current).forEach((m) => (typeof m === 'function' ? m(database) : database.exec(m)));
    database.pragma(`user_version = ${migrations.length}`);
  })();
}

migrate(db);

export function closeDatabase() {
  if (db.open) db.close();
}
