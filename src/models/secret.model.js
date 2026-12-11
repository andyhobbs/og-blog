// Ключі застосунку, згенеровані один раз і спільні для всіх інстансів (таблиця app_secrets).
import { query } from '../config/database.js';

/** Повертає збережене значення або зберігає candidate. Паралельні виклики отримають те саме значення. */
export async function getOrCreate(name, candidate) {
  await query('INSERT INTO app_secrets (name, value) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING', [name, candidate]);
  const { rows } = await query('SELECT value FROM app_secrets WHERE name = $1', [name]);
  return rows[0].value;
}
