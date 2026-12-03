import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import {
  createPost, deletePost, getPost, listPosts, siteStats, updatePost, validatePost,
} from './db.js';
import { imageVersion, renderPostImage, renderSiteImage } from './og.js';
import { previewHandler } from './preview.js';
import { coverSvg } from './cover.js';

const PORT = Number(process.env.PORT || 8000);
const BASE_URL = (process.env.BASE_URL || '').replace(/\/$/, '');
const SITE_NAME = process.env.SITE_NAME || 'Dev Notes';
const TAGLINE = process.env.SITE_TAGLINE || 'Нотатки про бекенд, DevOps і фронтенд: практика, граблі, цифри';
const DIST = path.resolve(process.env.DIST_DIR || 'dist');
const UPLOADS = path.join(path.resolve(process.env.DATA_DIR || 'data'), 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });

const app = express();
app.set('trust proxy', true); // коректні протокол і хост за reverse proxy або тунелем
app.use(express.json({ limit: '1mb' }));

// Абсолютна адреса сайту: месенджери приймають лише абсолютні URL у og:image
const baseUrl = (req) => BASE_URL || `${req.protocol}://${req.get('host')}`;
const postImagePath = (p) => `/og/posts/${p.id}.png?v=${imageVersion(p)}`;
// OG-картинка потрібна лише ботам (теги в HTML), а сайт показує звичайну обкладинку
const withCover = (p) => ({ ...p, coverUrl: p.cover || `/covers/posts/${p.id}.svg` });

const stats = () => {
  const s = siteStats();
  return { ...s, siteName: SITE_NAME, tagline: TAGLINE };
};
const siteImagePath = (s) =>
  `/og/site.png?v=${crypto.createHash('md5').update(JSON.stringify(s)).digest('hex').slice(0, 8)}`;

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const sendPng = (res, png, cache = 'public, max-age=86400') =>
  res.set({ 'Content-Type': 'image/png', 'Cache-Control': cache }).send(png);

// ---------------- API ----------------

app.get('/api/stats', (req, res) => res.json(stats()));

app.get('/api/posts', (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
  const result = listPosts({ q: String(req.query.q || '').trim(), tag: String(req.query.tag || ''), page, limit });
  res.json({ ...result, items: result.items.map(withCover) });
});

app.get('/api/posts/:id', (req, res) => {
  const post = getPost(req.params.id);
  post ? res.json(withCover(post)) : res.status(404).json({ error: 'Пост не знайдено' });
});

app.post('/api/posts', (req, res) => {
  const { post, errors } = validatePost(req.body);
  if (errors) return res.status(422).json({ error: 'Перевірте поля форми', errors });
  res.status(201).json(withCover(createPost(post)));
});

// Часткове оновлення: поля, яких немає в запиті, лишаються як були
app.put('/api/posts/:id', (req, res) => {
  const existing = getPost(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Пост не знайдено' });
  const { post, errors } = validatePost({ ...existing, ...req.body });
  if (errors) return res.status(422).json({ error: 'Перевірте поля форми', errors });
  res.json(withCover(updatePost(existing.id, post)));
});

app.delete('/api/posts/:id', (req, res) => {
  deletePost(req.params.id) ? res.status(204).end() : res.status(404).json({ error: 'Пост не знайдено' });
});

// Завантаження обкладинки: тіло запиту — сам файл. Тип визначаємо за вмістом, а не за заголовком.
const SIGNATURES = [
  ['png', (b) => b.readUInt32BE(0) === 0x89504e47],
  ['jpg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['gif', (b) => b.toString('ascii', 0, 3) === 'GIF'],
  ['webp', (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'],
];
app.post('/api/uploads', express.raw({ type: 'image/*', limit: '5mb' }), (req, res) => {
  const buf = Buffer.isBuffer(req.body) ? req.body : null;
  const ext = buf && buf.length > 12 && SIGNATURES.find(([, test]) => test(buf))?.[0];
  if (!ext) return res.status(415).json({ error: 'Підтримуються PNG, JPEG, WebP і GIF до 5 МБ' });
  const name = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS, name), buf);
  res.status(201).json({ url: `/uploads/${name}` });
});

if (process.env.ENABLE_PREVIEW !== 'false') app.get('/api/preview', previewHandler);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// ---------------- OG-зображення ----------------

app.get('/og/site.png', asyncRoute(async (req, res) => {
  const s = stats();
  sendPng(res, await renderSiteImage({ ...s, topics: s.topics.map((t) => t.tag) }));
}));

app.get('/og/posts/:id.png', asyncRoute(async (req, res) => {
  const post = getPost(req.params.id);
  if (!post) return res.sendStatus(404);
  sendPng(res, await renderPostImage(post));
}));

// ---------------- Обкладинки для веб-версії ----------------

app.use('/uploads', express.static(UPLOADS, { maxAge: '30d', immutable: true, fallthrough: false }));

app.get('/covers/posts/:id.svg', (req, res) => {
  res.set({ 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=604800' }).send(coverSvg(`cover:${req.params.id}`));
});

app.get('/healthz', (req, res) => res.json({ ok: true }));

// ---------------- Фронтенд (Svelte SPA) ----------------

// Зібрані файли мають хеш в імені, тож їх можна кешувати надовго
app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
app.use(express.static(DIST, { index: false }));

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

function ogHead({ title, description, url, image, type = 'website', extra = {} }) {
  const meta = {
    description,
    'og:type': type,
    'og:site_name': SITE_NAME,
    'og:url': url,
    'og:title': title,
    'og:description': description,
    'og:image': image,
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:type': 'image/png',
    'og:image:alt': title,
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
    ...extra,
  };
  const tags = Object.entries(meta)
    .filter(([, v]) => v)
    .map(([k, v]) => `<meta ${k.includes(':') && !k.startsWith('twitter:') ? 'property' : 'name'}="${k}" content="${esc(v)}">`);
  return [`<link rel="canonical" href="${esc(url)}">`, ...tags].join('\n    ');
}

// Кожен запит сторінки отримує index.html з OG-тегами саме цієї сторінки.
// Боти месенджерів не виконують JavaScript, тому теги мають бути в HTML із сервера.
app.get('/{*path}', (req, res) => {
  let html;
  try {
    html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  } catch {
    return res.status(503).send('Фронтенд ще не зібрано: виконайте npm run build');
  }
  const base = baseUrl(req);
  let title = SITE_NAME;
  let status = 200;
  let head;

  const m = req.path.match(/^\/posts\/(\d+)\/?$/);
  if (m) {
    const post = getPost(m[1]);
    if (post) {
      title = `${post.title} — ${SITE_NAME}`;
      head = ogHead({
        title: post.title,
        description: post.excerpt,
        url: `${base}/posts/${post.id}`,
        image: base + postImagePath(post),
        type: 'article',
        extra: { 'article:published_time': post.publishedAt, 'article:author': post.author },
      });
    } else {
      status = 404;
      title = `Не знайдено — ${SITE_NAME}`;
    }
  }
  if (!head) {
    const s = stats();
    head = ogHead({ title: SITE_NAME, description: TAGLINE, url: `${base}${req.path}`, image: base + siteImagePath(s) });
  }

  html = html
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace('<!--app-head-->', head);
  res.status(status).set('Cache-Control', 'no-cache').send(html);
});

app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status === 404 ? 'Not found' : status >= 500 ? 'Внутрішня помилка сервера' : err.message });
});

app.listen(PORT, () => console.log(`${SITE_NAME} on http://localhost:${PORT}`));
