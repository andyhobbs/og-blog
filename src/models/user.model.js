// Доступ до таблиці users. Хеш пароля віддається лише функціям, яким він потрібен для перевірки.
import { query } from '../config/database.js';

const toUser = (row) =>
  row && {
    id: row.id,
    username: row.username,
    role: row.role,
    createdAt: new Date(row.created_at).toISOString(),
  };

const toUserWithHash = (row) => row && { ...toUser(row), passwordHash: row.password_hash };

/** @returns {Promise<object | null>} null, якщо логін уже зайнятий */
export async function insert({ username, passwordHash, role }) {
  const { rows } = await query(
    `INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3)
     ON CONFLICT (username) DO NOTHING RETURNING *`,
    [username, passwordHash, role],
  );
  return toUser(rows[0]) ?? null;
}

export async function findByUsername(username) {
  const { rows } = await query('SELECT * FROM users WHERE username = $1', [username]);
  return toUserWithHash(rows[0]) ?? null;
}

export async function findById(id) {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [id]);
  return toUserWithHash(rows[0]) ?? null;
}

export async function list() {
  const { rows } = await query('SELECT * FROM users ORDER BY id');
  return rows.map(toUser);
}

export async function count() {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM users');
  return rows[0].n;
}

/** @param {{ passwordHash?: string, role?: string }} changes */
export async function update(username, { passwordHash, role }) {
  const { rows } = await query(
    `UPDATE users SET password_hash = COALESCE($2, password_hash), role = COALESCE($3, role), updated_at = now()
     WHERE username = $1 RETURNING *`,
    [username, passwordHash ?? null, role ?? null],
  );
  return toUser(rows[0]) ?? null;
}

export async function remove(username) {
  const { rowCount } = await query('DELETE FROM users WHERE username = $1', [username]);
  return rowCount > 0;
}
