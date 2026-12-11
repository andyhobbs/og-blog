// Відповіді API: { status: 'success', data } або { status: 'error', message, code, details? }
export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = details; // помилки полів форми
  }
}

let unauthorizedHandler = () => {};
/** Викликається, коли сервер відповів 401 UNAUTHORIZED (сесія закінчилася) */
export const onUnauthorized = (fn) => (unauthorizedHandler = fn);

async function parse(res) {
  const json = await res.json().catch(() => null);
  if (!res.ok || json?.status !== 'success') {
    if (json?.code === 'UNAUTHORIZED') unauthorizedHandler();
    const fallback = res.status === 413 ? 'Файл завеликий' : `HTTP ${res.status}`;
    throw new ApiError(json?.message || fallback, res.status, json?.code, json?.details);
  }
  return json.data;
}

const request = (method, url, body) =>
  fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  }).then(parse);

export const api = {
  me: () => request('GET', '/api/auth/me').then((d) => d.user),
  login: (username, password) => request('POST', '/api/auth/login', { username, password }).then((d) => d.user),
  logout: () => request('POST', '/api/auth/logout'),
  stats: () => request('GET', '/api/stats').then((d) => d.stats),
  async posts(params = {}) {
    const { posts, pagination } = await request('GET', `/api/posts?${new URLSearchParams(params)}`);
    return { items: posts, ...pagination };
  },
  post: (id) => request('GET', `/api/posts/${id}`).then((d) => d.post),
  createPost: (data) => request('POST', '/api/posts', data).then((d) => d.post),
  updatePost: (id, data) => request('PUT', `/api/posts/${id}`, data).then((d) => d.post),
  deletePost: (id) => request('DELETE', `/api/posts/${id}`),
  uploadCover: (file) =>
    fetch('/api/uploads', { method: 'POST', headers: { 'Content-Type': file.type || 'image/*' }, body: file })
      .then(parse)
      .then((d) => d.url),
  comments: (postId) => request('GET', `/api/posts/${postId}/comments`),
  createComment: (postId, data) => request('POST', `/api/posts/${postId}/comments`, data).then((d) => d.comment),
  preview: (url) => request('GET', `/api/preview?url=${encodeURIComponent(url)}`).then((d) => d.report),
};

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });

export const readingTime = (text = '') => Math.max(1, Math.round(text.split(/\s+/).length / 200));

// Назва сайту приходить із сервера в og:site_name (змінна SITE_NAME)
export const SITE_NAME = document.querySelector('meta[property="og:site_name"]')?.content || 'Dev Notes';

export const setTitle = (t) => {
  document.title = t ? `${t} — ${SITE_NAME}` : SITE_NAME;
};

/** Українська множина: plural(3, ['коментар', 'коментарі', 'коментарів']) -> 'коментарі' */
export function plural(n, [one, few, many]) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const relative = new Intl.RelativeTimeFormat('uk', { numeric: 'auto' });

/** «щойно», «5 хвилин тому», «вчора»; старші за тиждень — звичайна дата */
export function timeAgo(iso) {
  const sec = Math.round((Date.parse(iso) - Date.now()) / 1000);
  if (sec > -45) return 'щойно';
  for (const [unit, size] of [
    ['minute', 60],
    ['hour', 3600],
    ['day', 86400],
  ]) {
    const next = unit === 'minute' ? 3600 : unit === 'hour' ? 86400 : 7 * 86400;
    if (-sec < next) return relative.format(Math.round(sec / size), unit);
  }
  return formatDate(iso);
}
