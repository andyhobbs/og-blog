<script>
  import { api, formatDate, setTitle, SITE_NAME } from '../lib/api.js';
  import { navigate, query, route } from '../lib/router.svelte.js';
  import { ui } from '../lib/ui.js';
  import Spinner from '../components/Spinner.svelte';

  setTitle('');

  let stats = $state(null);
  let data = $state(null);
  let error = $state('');
  let loading = $state(true);

  // query() читає route.search, тому ці значення оновлюються при навігації
  const q = $derived(query('q'));
  const tag = $derived(query('tag'));
  const page = $derived(Number(query('page')) || 1);

  let search = $state(query('q'));

  api
    .stats()
    .then((s) => (stats = s))
    .catch(() => {});

  let requestId = 0;
  $effect(() => {
    const params = { page, q, tag };
    const id = ++requestId; // відповідь на застарілий запит ігноруємо
    loading = true;
    error = '';
    api
      .posts(params)
      .then((d) => id === requestId && (data = d))
      .catch((e) => id === requestId && (error = e.message))
      .finally(() => id === requestId && (loading = false));
  });

  function href(patch) {
    // локальний об'єкт лише для побудови рядка, реактивність не потрібна
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    const p = new URLSearchParams(route.search);
    for (const [k, v] of Object.entries(patch)) v ? p.set(k, v) : p.delete(k);
    const s = p.toString();
    return s ? `/?${s}` : '/';
  }

  let timer;
  function onSearch() {
    clearTimeout(timer);
    timer = setTimeout(() => navigate(href({ q: search.trim(), page: '' }), { replace: true }), 300);
  }

  // Номери сторінок з "…" між ними: 1 … 4 5 6 … 10
  const pages = $derived.by(() => {
    if (!data) return [];
    const { pages: n } = data;
    const set = new Set([1, n, page - 1, page, page + 1].filter((x) => x >= 1 && x <= n));
    const list = [...set].sort((a, b) => a - b);
    const out = [];
    list.forEach((x, i) => {
      if (i && x - list[i - 1] > 1) out.push('…');
      out.push(x);
    });
    return out;
  });
</script>

<section class="mb-10">
  <div>
    <h1 class="mb-3 text-4xl font-bold tracking-tight text-heading md:text-5xl">{SITE_NAME}</h1>
    <p class="mb-5 text-lg text-body">{stats?.tagline ?? ''}</p>
    {#if stats}
      <div class="flex flex-wrap gap-6 text-sm text-body">
        <span><b class="text-heading text-lg">{stats.count}</b> статей</span>
        <span><b class="text-heading text-lg">{stats.authors}</b> авторів</span>
      </div>
    {/if}
  </div>
</section>

<div class="flex flex-col gap-4 mb-6 md:flex-row md:items-center md:justify-between">
  <div class="relative w-full md:max-w-sm">
    <div class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none">
      <svg class="w-4 h-4 text-body" fill="none" viewBox="0 0 24 24">
        <path
          stroke="currentColor"
          stroke-linecap="round"
          stroke-width="2"
          d="m21 21-3.5-3.5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"
        />
      </svg>
    </div>
    <input
      type="search"
      bind:value={search}
      oninput={onSearch}
      placeholder="Пошук за заголовком чи автором"
      class="{ui.input} ps-9"
    />
  </div>
  {#if stats?.topics?.length}
    <div class="flex flex-wrap gap-2">
      <a
        href={href({ tag: '', page: '' })}
        class="{ui.badge} !text-sm !px-2.5 !py-1 {tag ? 'opacity-60 hover:opacity-100' : 'ring-2 ring-brand'}"
      >
        Усі
      </a>
      {#each stats.topics as t (t.tag)}
        <a
          href={href({ tag: t.tag === tag ? '' : t.tag, page: '' })}
          class="{ui.badge} !text-sm !px-2.5 !py-1 {t.tag === tag
            ? 'ring-2 ring-brand'
            : 'opacity-60 hover:opacity-100'}"
        >
          #{t.tag} <span class="ms-1 opacity-70">{t.n}</span>
        </a>
      {/each}
    </div>
  {/if}
</div>

{#if error}
  <div class={ui.alert.danger}>{error}</div>
{:else if loading && !data}
  <Spinner />
{:else if data && !data.items.length}
  <div class="{ui.card} p-10 text-center">
    <p class="mb-4 text-heading font-medium">Нічого не знайдено</p>
    <a href="/" class={ui.btnSecondary}>Скинути фільтри</a>
  </div>
{:else if data}
  <p class="mb-4 text-sm text-body">Знайдено: {data.total}</p>
  <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 transition-opacity {loading ? 'opacity-50' : ''}">
    {#each data.items as post (post.id)}
      <a
        href={`/posts/${post.id}`}
        class="{ui.card} group flex flex-col overflow-hidden hover:shadow-md transition-shadow"
      >
        <img
          src={post.coverUrl}
          alt=""
          loading="lazy"
          width="1600"
          height="900"
          class="w-full aspect-video object-cover border-b border-default bg-neutral-secondary-soft"
        />
        <div class="p-5 flex flex-col gap-2 flex-1">
          <h2 class="text-lg font-semibold leading-snug text-heading group-hover:text-fg-brand line-clamp-2">
            {post.title}
          </h2>
          <p class="text-sm text-body line-clamp-2">{post.excerpt}</p>
          <div class="mt-auto pt-2 flex items-center justify-between text-xs text-body">
            <span>{post.author}</span>
            <span>{formatDate(post.publishedAt)}</span>
          </div>
        </div>
      </a>
    {/each}
  </div>

  {#if data.pages > 1}
    <nav class="mt-10 flex justify-center" aria-label="Сторінки">
      <ul class="flex -space-x-px text-sm">
        <li>
          <a
            href={href({ page: page > 2 ? page - 1 : '' })}
            aria-disabled={page === 1}
            class="flex items-center justify-center text-body bg-neutral-secondary-medium border border-default-medium hover:bg-neutral-tertiary-medium hover:text-heading font-medium rounded-s-base px-3 h-9 {page ===
            1
              ? 'pointer-events-none opacity-50'
              : ''}"
          >
            Назад
          </a>
        </li>
        {#each pages as p, i (`${i}-${p}`)}
          <li>
            {#if p === '…'}
              <span
                class="flex items-center justify-center text-body bg-neutral-secondary-medium border border-default-medium px-3 h-9"
              >
                …
              </span>
            {:else}
              <a
                href={href({ page: p > 1 ? p : '' })}
                aria-current={p === page ? 'page' : undefined}
                class="flex items-center justify-center border border-default-medium font-medium w-9 h-9 {p === page
                  ? 'text-fg-brand bg-neutral-tertiary-medium'
                  : 'text-body bg-neutral-secondary-medium hover:bg-neutral-tertiary-medium hover:text-heading'}"
              >
                {p}
              </a>
            {/if}
          </li>
        {/each}
        <li>
          <a
            href={href({ page: page + 1 })}
            aria-disabled={page === data.pages}
            class="flex items-center justify-center text-body bg-neutral-secondary-medium border border-default-medium hover:bg-neutral-tertiary-medium hover:text-heading font-medium rounded-e-base px-3 h-9 {page ===
            data.pages
              ? 'pointer-events-none opacity-50'
              : ''}"
          >
            Далі
          </a>
        </li>
      </ul>
    </nav>
  {/if}
{/if}
