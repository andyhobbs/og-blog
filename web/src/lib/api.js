export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `HTTP ${res.status}`, res.status, data.errors);
  return data;
}

export const api = {
  stats: () => request('GET', '/api/stats'),
  posts: (params = {}) => request('GET', `/api/posts?${new URLSearchParams(params)}`),
  post: (id) => request('GET', `/api/posts/${id}`),
  createPost: (data) => request('POST', '/api/posts', data),
  updatePost: (id, data) => request('PUT', `/api/posts/${id}`, data),
  deletePost: (id) => request('DELETE', `/api/posts/${id}`),
  async uploadCover(file) {
    const res = await fetch('/api/uploads', { method: 'POST', headers: { 'Content-Type': file.type || 'image/*' }, body: file });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.error || (res.status === 413 ? 'Файл більший за 5 МБ' : `HTTP ${res.status}`), res.status);
    return data.url;
  },
  preview: (url) => request('GET', `/api/preview?url=${encodeURIComponent(url)}`),
};

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });

export const readingTime = (text = '') => Math.max(1, Math.round(text.split(/\s+/).length / 200));

// Назва сайту приходить із сервера в og:site_name (змінна SITE_NAME)
export const SITE_NAME = document.querySelector('meta[property="og:site_name"]')?.content || 'Dev Notes';

export const setTitle = (t) => {
  document.title = t ? `${t} — ${SITE_NAME}` : SITE_NAME;
};
