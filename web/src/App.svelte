<script>
  import { flushSync } from 'svelte';
  import { route } from './lib/router.svelte.js';
  import { SITE_NAME } from './lib/api.js';
  import { auth, isAdmin, logout } from './lib/auth.svelte.js';
  import { navigate } from './lib/router.svelte.js';
  import Home from './pages/Home.svelte';
  import Post from './pages/Post.svelte';
  import PostForm from './pages/PostForm.svelte';
  import Preview from './pages/Preview.svelte';
  import NotFound from './pages/NotFound.svelte';
  import Login from './pages/Login.svelte';
  import Spinner from './components/Spinner.svelte';

  // admin: сторінка лише для адміністратора; гостю вона виглядає як неіснуюча (404)
  const routes = [
    [/^\/$/, Home],
    [/^\/posts\/new\/?$/, PostForm, { admin: true }],
    [/^\/posts\/(\d+)\/edit\/?$/, PostForm, { admin: true }],
    [/^\/posts\/(\d+)\/?$/, Post],
    [/^\/preview\/?$/, Preview, { admin: true }],
    [/^\/login\/?$/, Login], // немає посилань на сайті, доступна лише за адресою
  ];

  const current = $derived.by(() => {
    for (const [re, component, { admin = false } = {}] of routes) {
      const m = route.path.match(re);
      if (!m) continue;
      if (admin && !auth.ready) return { component: Spinner };
      if (admin && !isAdmin()) return { component: NotFound };
      return { component, id: m[1] ? Number(m[1]) : undefined };
    }
    return { component: NotFound };
  });

  let dark = $state(document.documentElement.classList.contains('dark'));
  // Зміна теми з анімацією: нова тема розходиться колом від кнопки (View Transitions API).
  // Без підтримки API кольори плавно перетікають через CSS-transition; prefers-reduced-motion вимикає все.
  function toggleTheme(e) {
    const apply = () => {
      dark = !dark;
      document.documentElement.classList.toggle('dark', dark);
      try {
        localStorage.setItem('theme', dark ? 'dark' : 'light');
      } catch {
        // localStorage недоступний (приватний режим) — тема просто не запам'ятається
      }
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return apply();

    const root = document.documentElement;
    if (!document.startViewTransition) {
      root.classList.add('theme-fade');
      apply();
      setTimeout(() => root.classList.remove('theme-fade'), 400);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    const transition = document.startViewTransition(() => flushSync(apply));
    transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 550, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  }

  // Меню лише для тих, хто увійшов (пункти керування — для ролі admin); гості бачать тільки лого і перемикач теми
  const nav = $derived(
    isAdmin()
      ? [
          { href: '/posts/new', label: 'Новий пост', active: (p) => p === '/posts/new' },
          { href: '/preview', label: "Прев'ю", active: (p) => p === '/preview' },
        ]
      : [],
  );
  let menuOpen = $state(false);

  async function signOut() {
    menuOpen = false;
    await logout();
    if (current.component === PostForm || current.component === Preview) navigate('/', { replace: true });
  }
</script>

<!-- Липкий футер: колонка на всю висоту екрана, main забирає вільне місце -->
<div class="flex min-h-dvh flex-col">
  <nav class="bg-neutral-primary/90 backdrop-blur sticky w-full z-20 top-0 border-b border-default">
    <div class="max-w-6xl flex flex-wrap items-center justify-between mx-auto px-4 py-3">
      <a href="/" class="flex items-center gap-3">
        <img src="/logo.svg" alt="" width="36" height="36" class="w-9 h-9" />
        <span class="text-xl font-semibold text-heading whitespace-nowrap">{SITE_NAME}</span>
      </a>
      <div class="flex items-center gap-2 md:order-2">
        <button
          type="button"
          onclick={toggleTheme}
          class="text-body hover:bg-neutral-secondary-medium focus:outline-none focus:ring-4 focus:ring-neutral-tertiary rounded-base text-sm p-2.5"
          aria-label="Перемкнути тему"
        >
          {#key dark}
            <span class="block theme-icon">
              {#if dark}
                <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    d="M10 2a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0V3a1 1 0 0 1 1-1Zm4 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-.46 4.95.7.7a1 1 0 0 0 1.42-1.41l-.71-.71a1 1 0 0 0-1.41 1.42Zm2.12-10.6a1 1 0 0 1 0 1.41l-.7.71a1 1 0 1 1-1.42-1.41l.71-.71a1 1 0 0 1 1.41 0ZM17 11a1 1 0 1 0 0-2h-1a1 1 0 1 0 0 2h1Zm-7 4a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0v-1a1 1 0 0 1 1-1ZM5.05 6.46a1 1 0 0 0 1.41-1.41l-.7-.71a1 1 0 0 0-1.42 1.41l.71.71Zm1.41 8.49-.7.7a1 1 0 0 1-1.42-1.41l.71-.71a1 1 0 0 1 1.41 1.42ZM4 11a1 1 0 1 0 0-2H3a1 1 0 0 0 0 2h1Z"
                  />
                </svg>
              {:else}
                <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M17.3 13.3A8 8 0 0 1 6.7 2.7a8 8 0 1 0 10.6 10.6Z" />
                </svg>
              {/if}
            </span>
          {/key}
        </button>
        {#if auth.user}<button
            type="button"
            onclick={() => (menuOpen = !menuOpen)}
            class="md:hidden text-body hover:bg-neutral-secondary-medium focus:outline-none focus:ring-4 focus:ring-neutral-tertiary rounded-base p-2.5"
            aria-label="Меню"
            aria-expanded={menuOpen}
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24">
              <path stroke="currentColor" stroke-linecap="round" stroke-width="2" d="M5 7h14M5 12h14M5 17h14" />
            </svg>
          </button>{/if}
      </div>
      {#if auth.user}<div class="{menuOpen ? '' : 'hidden'} w-full md:block md:w-auto md:order-1">
          <ul
            class="font-medium flex flex-col p-4 md:p-0 mt-4 md:mt-0 border border-default rounded-base bg-neutral-secondary-soft md:flex-row md:gap-8 md:border-0 md:bg-transparent"
          >
            {#each nav as item (item.href)}
              <li>
                <a
                  href={item.href}
                  onclick={() => (menuOpen = false)}
                  class="block py-2 px-3 rounded-sm md:p-0 {item.active(route.path)
                    ? 'text-fg-brand'
                    : 'text-heading hover:text-fg-brand'}"
                  aria-current={item.active(route.path) ? 'page' : undefined}
                >
                  {item.label}
                </a>
              </li>
            {/each}
            <li>
              <button
                type="button"
                onclick={signOut}
                class="block w-full text-left py-2 px-3 rounded-sm md:p-0 text-heading hover:text-fg-brand"
              >
                Вийти
              </button>
            </li>
          </ul>
        </div>{/if}
    </div>
  </nav>

  <main class="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8">
    {#key route.path}
      <current.component id={current.id} />
    {/key}
  </main>

  <footer class="border-t border-default">
    <div class="max-w-6xl mx-auto px-4 py-6 text-sm text-body flex flex-wrap gap-x-6 gap-y-2 justify-between">
      <span>© {new Date().getFullYear()} {SITE_NAME}</span>
      <span>Express · PostgreSQL · Svelte · Flowbite · satori</span>
    </div>
  </footer>
</div>
