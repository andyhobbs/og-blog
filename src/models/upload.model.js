// Доступ до таблиці uploads: завантажені зображення (вміст у bytea).
import { query } from '../config/database.js';

/** @returns {Promise<boolean>} false, якщо файл з такою назвою вже є */
export async function insert({ name, mime, data }) {
  const { rowCount } = await query(
    'INSERT INTO uploads (name, mime, data) VALUES ($1, $2, $3) ON CONFLICT (name) DO NOTHING',
    [name, mime, data],
  );
  return rowCount > 0;
}

/** @returns {Promise<{ name: string, mime: string, data: Buffer } | null>} */
export async function findByName(name) {
  const { rows } = await query('SELECT name, mime, data FROM uploads WHERE name = $1', [name]);
  const row = rows[0];
  // pg повертає bytea як Buffer, PGlite — як Uint8Array
  return row ? { name: row.name, mime: row.mime, data: Buffer.from(row.data) } : null;
}
