// HTML сторінок SPA з OG-тегами саме цієї сторінки.
// Боти месенджерів не виконують JavaScript, тому теги мають бути в HTML із сервера.
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { escapeHtml } from '../utils/html.js';
import { postImagePath, siteImagePath } from './ogImage.service.js';
import { findPost, getSiteStats } from './post.service.js';

// Маршрути SPA (дзеркало web/src/App.svelte). Інші шляхи отримують справжній 404, а не 200.
const SPA_ROUTES = [/^\/$/, /^\/posts\/new\/?$/, /^\/posts\/\d+\/edit\/?$/, /^\/preview\/?$/, /^\/login\/?$/];
// Службові сторінки адміністратора — не для пошуковиків
const PRIVATE_ROUTES = [/^\/posts\/new\/?$/, /^\/posts\/\d+\/edit\/?$/, /^\/preview\/?$/, /^\/login\/?$/];

export function buildOgHead({ title, description, url, image, type = 'website', extra = {} }) {
  const meta = {
    description,
    'og:type': type,
    'og:site_name': env.SITE_NAME,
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
    .filter(([, value]) => value)
    .map(([key, value]) => {
      const attr = key.includes(':') && !key.startsWith('twitter:') ? 'property' : 'name';
      return `<meta ${attr}="${key}" content="${escapeHtml(value)}">`;
    });
  return [`<link rel="canonical" href="${escapeHtml(url)}">`, ...tags].join('\n    ');
}

function readTemplate() {
  try {
    // читаємо щоразу: у режимі розробки dist/ перезбирається на льоту
    return fs.readFileSync(path.join(env.DIST_DIR, 'index.html'), 'utf8');
  } catch {
    throw new AppError('Фронтенд ще не зібрано: виконайте npm run build', 503, 'FRONTEND_NOT_BUILT');
  }
}

/**
 * @param {{ pathname: string, baseUrl: string }} options
 * @returns {Promise<{ statusCode: number, html: string }>}
 */
export async function renderPage({ pathname, baseUrl }) {
  const template = readTemplate();
  let title = env.SITE_NAME;
  let statusCode = 200;
  let head;

  const match = pathname.match(/^\/posts\/(\d+)\/?$/);
  if (match) {
    const post = await findPost(Number(match[1]));
    if (post) {
      title = `${post.title} — ${env.SITE_NAME}`;
      head = buildOgHead({
        title: post.title,
        description: post.excerpt,
        url: `${baseUrl}/posts/${post.id}`,
        image: baseUrl + postImagePath(post),
        type: 'article',
        extra: { 'article:published_time': post.publishedAt, 'article:author': post.author },
      });
    } else {
      statusCode = 404;
      title = `Не знайдено — ${env.SITE_NAME}`;
    }
  }

  if (!match && !SPA_ROUTES.some((re) => re.test(pathname))) {
    statusCode = 404;
    title = `Не знайдено — ${env.SITE_NAME}`;
  }

  if (!head) {
    head = buildOgHead({
      title: env.SITE_NAME,
      description: env.SITE_TAGLINE,
      url: `${baseUrl}${pathname}`,
      image: baseUrl + siteImagePath(await getSiteStats()),
      extra: PRIVATE_ROUTES.some((re) => re.test(pathname)) ? { robots: 'noindex' } : {},
    });
  }

  const html = template
    .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace('<!--app-head-->', head);
  return { statusCode, html };
}
