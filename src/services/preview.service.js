// Інспектор прев'ю: завантажує сторінку як бот месенджера, розбирає OG/Twitter-теги,
// перевіряє og:image і повертає звіт. Зовнішні запити — через глобальний fetch (у тестах мокається).
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { decodeHtml } from '../utils/html.js';
import { imageSize } from '../utils/image.js';
import { isLocalHost } from '../utils/url.js';

const MAX_HTML = 2 * 1024 * 1024;
const MAX_IMAGE = 8 * 1024 * 1024;
const TIMEOUT_MS = 8000;
const BOT_USER_AGENT = 'TelegramBot (like TwitterBot)';

function parseAttrs(str) {
  const out = {};
  for (const m of str.matchAll(/([a-zA-Z_:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    out[m[1].toLowerCase()] = decodeHtml(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
}

export function parseHtml(html) {
  const tags = [];
  for (const m of html.matchAll(/<meta\s+([^>]*?)\/?>/gi)) {
    const a = parseAttrs(m[1]);
    const key = (a.property || a.name || '').toLowerCase();
    if (key && a.content !== undefined && /^(og:|twitter:|article:|description$|theme-color$)/.test(key)) {
      tags.push({ key, value: a.content });
    }
  }
  const title = decodeHtml((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim());
  return { tags, title };
}

async function fetchLimited(url, max) {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'User-Agent': BOT_USER_AGENT, 'Accept-Language': 'uk,en;q=0.8' },
  });
  const chunks = [];
  let size = 0;
  if (res.body) {
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > max) break;
      chunks.push(chunk);
    }
  }
  return { res, buf: Buffer.concat(chunks), size };
}

/**
 * @param {string} url      що завантажувати
 * @param {(u: string) => string} shown    внутрішня адреса (127.0.0.1:PORT у контейнері) -> та, що бачить користувач
 * @param {(u: string) => string} internal зворотне перетворення — для завантаження og:image зсередини контейнера
 */
export async function inspect(url, shown = (u) => u, internal = (u) => u) {
  const warnings = [];
  const info = [];
  const { res, buf } = await fetchLimited(url, MAX_HTML);
  const finalUrl = shown(res.url || url);
  if (!res.ok) warnings.push(`Сторінка повернула HTTP ${res.status}`);
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('html')) {
    warnings.push(`Content-Type сторінки: ${contentType || 'невідомий'} (очікується text/html)`);
  }

  const { tags, title } = parseHtml(buf.toString('utf8'));
  for (const t of tags) t.value = shown(t.value);
  const get = (...keys) => keys.map((k) => tags.find((t) => t.key === k)?.value).find(Boolean) || '';
  const absolute = (u) => {
    try {
      return u ? new URL(u, finalUrl).href : '';
    } catch {
      return '';
    }
  };

  const card = {
    siteName: get('og:site_name') || new URL(finalUrl).hostname,
    title: get('og:title', 'twitter:title') || title,
    description: get('og:description', 'twitter:description', 'description'),
    image: absolute(get('og:image', 'og:image:url', 'twitter:image')),
    themeColor: get('theme-color'),
    large: get('twitter:card') === 'summary_large_image' || Number(get('og:image:width')) >= 600,
  };

  if (!get('og:title')) warnings.push('Немає og:title (буде використано <title>)');
  if (!get('og:description')) warnings.push('Немає og:description');
  if (!get('twitter:card')) warnings.push('Немає twitter:card: X/Twitter покаже маленьку картку');
  const rawImage = get('og:image');
  if (!rawImage) warnings.push("Немає og:image: прев'ю буде без картинки");
  else if (!/^https?:\/\//i.test(rawImage)) {
    warnings.push(`og:image не абсолютний URL ("${rawImage}"), месенджери його проігнорують`);
  }

  const host = new URL(finalUrl).hostname;
  if (isLocalHost(host)) {
    info.push(
      `Адреса ${host} локальна: сервери Telegram і Facebook до неї не дістануться. Тут показано, як прев'ю виглядатиме на публічному домені.`,
    );
  }

  let image = null;
  if (card.image) {
    try {
      const startedAt = Date.now();
      const img = await fetchLimited(internal(card.image), MAX_IMAGE);
      image = {
        status: img.res.status,
        type: img.res.headers.get('content-type') || '',
        bytes: img.size,
        ms: Date.now() - startedAt,
        ...(imageSize(img.buf) || {}),
      };
      if (!img.res.ok) warnings.push(`og:image повертає HTTP ${img.res.status}`);
      if (!image.type.startsWith('image/')) warnings.push(`og:image має Content-Type "${image.type}"`);
      if (img.size > 5 * 1024 * 1024) warnings.push('og:image більший за 5 МБ: Telegram може його не показати');
      if (image.width && (image.width < 600 || image.height < 315)) {
        warnings.push(`og:image замалий (${image.width}×${image.height}). Рекомендовано 1200×630`);
      }
      if (image.width && Math.abs(image.width / image.height - 1.91) > 0.25) {
        info.push(
          `Пропорції og:image ${(image.width / image.height).toFixed(2)}:1. Рекомендовано 1.91:1, інакше картинку обріжуть`,
        );
      }
      if (!isLocalHost(new URL(card.image).hostname) && !card.image.startsWith('https://')) {
        warnings.push('og:image віддається по http://: деякі платформи вимагають https');
      }
    } catch (e) {
      warnings.push(`Не вдалося завантажити og:image: ${e.cause?.code || e.message}`);
    }
  }

  return { url, finalUrl, status: res.status, card, image, tags, warnings, info };
}

/**
 * Перевірка посилання, яке ввів користувач.
 * @param {string} rawUrl      URL з запиту (може бути без протоколу)
 * @param {string} requestHost Host поточного запиту — щоб розпізнати посилання на цей самий сайт
 */
export async function previewUrl(rawUrl, requestHost) {
  let url;
  try {
    // Схема вказана явно (ftp://, file://...) — приймаємо лише http(s); без схеми — додаємо http://
    const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(rawUrl);
    url = new URL(hasScheme ? rawUrl : `http://${rawUrl}`);
    if (!/^https?:$/.test(url.protocol)) throw new Error('protocol');
  } catch {
    throw new AppError('Некоректне посилання', 422, 'VALIDATION_ERROR', { url: 'Некоректне посилання' });
  }

  // Усередині Docker "localhost" — це сам контейнер. Якщо зовнішній порт інший, ніж PORT усередині,
  // запит до власного сайту перенаправляємо на внутрішню адресу.
  const fetchUrl = new URL(url);
  if (isLocalHost(fetchUrl.hostname) && fetchUrl.host === requestHost) {
    fetchUrl.host = `127.0.0.1:${env.PORT}`;
  }
  const swap = (from, to) => (u) => (u.startsWith(from) ? to + u.slice(from.length) : u);

  try {
    const report = await inspect(fetchUrl.href, swap(fetchUrl.origin, url.origin), swap(url.origin, fetchUrl.origin));
    return { ...report, url: url.href };
  } catch (e) {
    throw new AppError(`Не вдалося завантажити сторінку: ${e.cause?.code || e.message}`, 502, 'PREVIEW_FETCH_FAILED');
  }
}
