import crypto from 'node:crypto';

export const readingTime = (text = '') => Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 200));

// Короткий детермінований хеш для параметра ?v= у посиланнях на картинки
export const shortHash = (value, length = 8) =>
  crypto.createHash('md5').update(String(value)).digest('hex').slice(0, length);
