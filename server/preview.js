// Інспектор прев'ю: завантажує сторінку як бот месенджера, розбирає OG/Twitter-теги,
// перевіряє og:image і повертає звіт у JSON (UI — web/src/pages/Preview.svelte).
// Сервер ходить за довільним URL, тому в продакшні інструмент варто вимкнути: ENABLE_PREVIEW=false.

const MAX_HTML = 2 * 1024 * 1024;
const MAX_IMAGE = 8 * 1024 * 1024;
const TIMEOUT = 8000;

const decode = (s = '') =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

function parseAttrs(str) {
  const out = {};
  for (const m of str.matchAll(/([a-zA-Z_:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
}

function parseHtml(html) {
  const tags = [];
  for (const m of html.matchAll(/<meta\s+([^>]*?)\/?>/gi)) {
    const a = parseAttrs(m[1]);
    const key = (a.property || a.name || '').toLowerCase();
    if (key && a.content !== undefined && /^(og:|twitter:|article:|description$|theme-color$)/.test(key)) {
      tags.push({ key, value: a.content });
    }
  }
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim());
  return { tags, title };
}

async function fetchLimited(url, max) {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT),
    headers: { 'User-Agent': 'TelegramBot (like TwitterBot)', 'Accept-Language': 'uk,en;q=0.8' },
  });
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > max) break;
    chunks.push(chunk);
  }
  return { res, buf: Buffer.concat(chunks), size };
}

// Розміри зображення з заголовка PNG / JPEG / GIF / WebP — без зовнішніх бібліотек
function imageSize(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length > 10 && b.toString('ascii', 0, 3) === 'GIF') return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

export const isLocalHost = (host) =>
  /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1\]?$)/i.test(host) || host.endsWith('.local');

/**
 * @param url      що завантажувати
 * @param shown    перетворює внутрішню адресу (127.0.0.1:PORT у контейнері) на ту, що бачить користувач
 * @param internal зворотне перетворення — для завантаження og:image зсередини контейнера
 */
export async function inspect(url, shown = (u) => u, internal = (u) => u) {
  const warnings = [];
  const info = [];
  const { res, buf } = await fetchLimited(url, MAX_HTML);
  const finalUrl = shown(res.url);
  if (!res.ok) warnings.push(`Сторінка повернула HTTP ${res.status}`);
  const ctype = res.headers.get('content-type') || '';
  if (!ctype.includes('html')) warnings.push(`Content-Type сторінки: ${ctype || 'невідомий'} (очікується text/html)`);

  const { tags, title } = parseHtml(buf.toString('utf8'));
  for (const t of tags) t.value = shown(t.value);
  const get = (...keys) => keys.map((k) => tags.find((t) => t.key === k)?.value).find(Boolean) || '';
  const abs = (u) => { try { return u ? new URL(u, finalUrl).href : ''; } catch { return ''; } };

  const card = {
    siteName: get('og:site_name') || new URL(finalUrl).hostname,
    title: get('og:title', 'twitter:title') || title,
    description: get('og:description', 'twitter:description', 'description'),
    image: abs(get('og:image', 'og:image:url', 'twitter:image')),
    themeColor: get('theme-color'),
    large: get('twitter:card') === 'summary_large_image' || Number(get('og:image:width')) >= 600,
  };

  if (!get('og:title')) warnings.push('Немає og:title (буде використано <title>)');
  if (!get('og:description')) warnings.push('Немає og:description');
  if (!get('twitter:card')) warnings.push('Немає twitter:card: X/Twitter покаже маленьку картку');
  const rawImage = get('og:image');
  if (!rawImage) warnings.push("Немає og:image: прев'ю буде без картинки");
  else if (!/^https?:\/\//i.test(rawImage)) warnings.push(`og:image не абсолютний URL ("${rawImage}"), месенджери його проігнорують`);

  const host = new URL(finalUrl).hostname;
  if (isLocalHost(host)) {
    info.push(`Адреса ${host} локальна: сервери Telegram і Facebook до неї не дістануться. Тут показано, як прев'ю виглядатиме на публічному домені.`);
  }

  let image = null;
  if (card.image) {
    try {
      const t0 = Date.now();
      const img = await fetchLimited(internal(card.image), MAX_IMAGE);
      image = {
        status: img.res.status,
        type: img.res.headers.get('content-type') || '',
        bytes: img.size,
        ms: Date.now() - t0,
        ...(imageSize(img.buf) || {}),
      };
      if (!img.res.ok) warnings.push(`og:image повертає HTTP ${img.res.status}`);
      if (!image.type.startsWith('image/')) warnings.push(`og:image має Content-Type "${image.type}"`);
      if (img.size > 5 * 1024 * 1024) warnings.push('og:image більший за 5 МБ: Telegram може його не показати');
      if (image.width && (image.width < 600 || image.height < 315)) {
        warnings.push(`og:image замалий (${image.width}×${image.height}). Рекомендовано 1200×630`);
      }
      if (image.width && Math.abs(image.width / image.height - 1.91) > 0.25) {
        info.push(`Пропорції og:image ${(image.width / image.height).toFixed(2)}:1. Рекомендовано 1.91:1, інакше картинку обріжуть`);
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

export function previewHandler(req, res) {
  const raw = String(req.query.url || '').trim();
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`);
    if (!/^https?:$/.test(url.protocol) || !raw) throw new Error();
  } catch {
    return res.status(400).json({ error: 'Некоректне посилання' });
  }

  // Усередині Docker "localhost" — це сам контейнер. Якщо зовнішній порт інший, ніж PORT
  // усередині, запит до власного сайту перенаправляємо на внутрішню адресу.
  const fetchUrl = new URL(url);
  if (isLocalHost(fetchUrl.hostname) && fetchUrl.host === req.get('host')) {
    fetchUrl.host = `127.0.0.1:${process.env.PORT || 8000}`;
  }
  const swap = (from, to) => (u) => (u.startsWith(from) ? to + u.slice(from.length) : u);

  inspect(fetchUrl.href, swap(fetchUrl.origin, url.origin), swap(url.origin, fetchUrl.origin))
    .then((report) => res.json({ ...report, url: url.href }))
    .catch((e) => res.status(502).json({ error: `Не вдалося завантажити сторінку: ${e.cause?.code || e.message}` }));
}
