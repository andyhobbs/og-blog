// Мінімальний роутер на History API: справжні шляхи (/posts/100), а не #/posts/100,
// бо саме за шляхом сервер підставляє OG-теги для ботів.
export const route = $state({ path: location.pathname, search: location.search });

function sync() {
  route.path = location.pathname;
  route.search = location.search;
}

export function navigate(to, { replace = false } = {}) {
  // idx — скільки внутрішніх переходів у цій вкладці; потрібен, щоб знати, чи є куди повертатися
  const idx = (history.state?.idx ?? 0) + (replace ? 0 : 1);
  history[replace ? 'replaceState' : 'pushState']({ idx }, '', to);
  sync();
  if (!replace) window.scrollTo(0, 0);
}

/** Чи є попередня сторінка цього сайту в історії вкладки */
export const canGoBack = () =>
  (history.state?.idx ?? 0) > 0 || (history.length > 1 && document.referrer.startsWith(location.origin));

// лише читання: реактивність дає route.search, а не сам URLSearchParams
// eslint-disable-next-line svelte/prefer-svelte-reactivity
export const query = (name) => new URLSearchParams(route.search).get(name) ?? '';

addEventListener('popstate', sync);

// Перехоплюємо кліки по внутрішніх посиланнях
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || a.target || a.hasAttribute('download') || e.defaultPrevented) return;
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || /^\/(api|og|uploads|covers)\//.test(url.pathname)) return;
  // якір на поточній сторінці (#comments-title) — звичайна прокрутка браузера
  if (url.hash && url.pathname === location.pathname && url.search === location.search) return;
  e.preventDefault();
  navigate(url.pathname + url.search);
});
