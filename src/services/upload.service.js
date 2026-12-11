// Завантажені обкладинки: перевірка й збереження в базі (таблиця uploads), видача за назвою.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import * as Upload from '../models/upload.model.js';
import { AppError } from '../utils/AppError.js';
import { detectImageType } from '../utils/image.js';

// Vercel обрізає тіло запиту до функції на 4,5 МБ — ліміт трохи менший, щоб помилку віддавали ми, а не платформа
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** @returns {Promise<{ url: string, type: string, bytes: number }>} */
export async function saveImage(buffer) {
  const type = detectImageType(buffer);
  if (!type) throw new AppError('Підтримуються PNG, JPEG, WebP і GIF до 4 МБ', 415, 'UNSUPPORTED_MEDIA_TYPE');
  if (buffer.length > MAX_UPLOAD_BYTES) throw new AppError('Файл більший за 4 МБ', 413, 'PAYLOAD_TOO_LARGE');

  const name = `${crypto.randomBytes(12).toString('hex')}.${type.ext}`;
  await Upload.insert({ name, mime: type.mime, data: buffer });
  return { url: `/uploads/${name}`, type: type.mime, bytes: buffer.length };
}

/** @returns {Promise<{ mime: string, data: Buffer }>} */
export async function getImage(name) {
  const file = await Upload.findByName(name);
  if (!file) throw AppError.notFound('Файл не знайдено');
  return file;
}

/** Завантажена обкладинка поста (cover = /uploads/…) або null */
export async function findCoverImage(cover) {
  if (!cover?.startsWith('/uploads/')) return null;
  return Upload.findByName(cover.slice('/uploads/'.length));
}

/**
 * Переносить у базу файли, які попередні версії зберігали на диску (DATA_DIR/uploads).
 * Посилання в постах (/uploads/<назва>) лишаються тими самими. Файли на диску не видаляються.
 * @returns {Promise<number>} скільки файлів імпортовано
 */
export async function importLegacyUploads() {
  let names;
  try {
    names = fs.readdirSync(env.UPLOADS_DIR);
  } catch {
    return 0;
  }
  let imported = 0;
  for (const name of names) {
    if (!/^[\w.-]+$/.test(name)) continue;
    const data = fs.readFileSync(path.join(env.UPLOADS_DIR, name));
    const type = detectImageType(data);
    if (type && (await Upload.insert({ name, mime: type.mime, data }))) imported++;
  }
  return imported;
}
