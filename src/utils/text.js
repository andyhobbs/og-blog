import crypto from 'node:crypto';

export const readingTime = (text = '') => Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 200));

// Короткий детермінований хеш для параметра ?v= у посиланнях на картинки
export const shortHash = (value, length = 8) =>
  crypto.createHash('md5').update(String(value)).digest('hex').slice(0, length);

/** Українська множина: plural(3, ['коментар', 'коментарі', 'коментарів']) -> 'коментарі' */
export function plural(n, [one, few, many]) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
