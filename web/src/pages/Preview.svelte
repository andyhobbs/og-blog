<script>
  import { api, setTitle } from '../lib/api.js';
  import { navigate, query } from '../lib/router.svelte.js';
  import { ui } from '../lib/ui.js';
  import Spinner from '../components/Spinner.svelte';

  setTitle("Перевірка прев'ю");

  const current = $derived(query('url'));
  let input = $state(query('url') || `${location.origin}/posts/100`);
  let report = $state(null);
  let error = $state('');
  let loading = $state(false);

  let requestId = 0;
  $effect(() => {
    const url = current;
    if (!url) return;
    input = url;
    const id = ++requestId;
    loading = true;
    error = '';
    api
      .preview(url)
      .then((r) => id === requestId && (report = r))
      .catch((e) => id === requestId && ((error = e.message), (report = null)))
      .finally(() => id === requestId && (loading = false));
  });

  function submit(e) {
    e.preventDefault();
    const url = input.trim();
    if (!url) return;
    if (url === current) {
      // той самий URL: перезапускаємо перевірку (наприклад, після редагування поста)
      navigate(`/preview?url=${encodeURIComponent(url)}&t=${Date.now()}`, { replace: true });
    } else {
      navigate(`/preview?url=${encodeURIComponent(url)}`);
    }
  }

  const examples = ['/', '/posts/100', '/posts/7', '/posts/9999'];
  const fmtBytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} МБ` : `${Math.max(1, Math.round(n / 1024))} КБ`);
  const time = new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  const accent = $derived(
    /^#[0-9a-f]{3,8}$/i.test(report?.card.themeColor || '') && !/^#f/i.test(report.card.themeColor)
      ? report.card.themeColor
      : null,
  );
</script>

<div class="mb-6">
  <h1 class="mb-2 text-3xl font-bold text-heading">Перевірка прев'ю посилання</h1>
  <p class="text-body">Сервер завантажує сторінку так само, як бот месенджера, і показує, що побачить співрозмовник.</p>
</div>

<form onsubmit={submit} class="flex flex-col gap-3 sm:flex-row">
  <input type="url" bind:value={input} placeholder="https://example.com/page" class={ui.input} required />
  <button type="submit" class="{ui.btn} shrink-0" disabled={loading}>{loading ? 'Перевіряю…' : 'Перевірити'}</button>
</form>
<div class="mt-3 flex flex-wrap items-center gap-2 text-sm text-body">
  Приклади:
  {#each examples as p (p)}
    <a
      href={`/preview?url=${encodeURIComponent(location.origin + p)}`}
      class="{ui.badge} hover:ring-2 hover:ring-brand"
    >
      {p}
    </a>
  {/each}
  <a href="/preview?url=https%3A%2F%2Fgithub.com%2F" class="{ui.badge} hover:ring-2 hover:ring-brand">github.com</a>
</div>

{#if error}
  <div class="{ui.alert.danger} mt-6">{error}</div>
{:else if loading && !report}
  <Spinner label="Завантажую сторінку…" />
{:else if report}
  <div
    class="mt-8 grid gap-8 lg:grid-cols-[440px_minmax(0,1fr)] items-start transition-opacity {loading
      ? 'opacity-50'
      : ''}"
  >
    <!-- Чат -->
    <div class="overflow-hidden rounded-base border border-default shadow-xs">
      <div class="flex items-center gap-3 border-b border-default bg-neutral-primary-soft px-4 py-2.5">
        <div
          class="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 font-bold text-white"
        >
          Д
        </div>
        <div class="leading-tight">
          <div class="text-sm font-semibold text-heading">Друг</div>
          <div class="text-xs text-body">в мережі</div>
        </div>
      </div>
      <div
        class="flex min-h-[440px] flex-col justify-end gap-2 bg-gradient-to-br from-[#c9dfb5] via-[#9fc597] to-[#d6e6a8] p-3 dark:from-[#1c2a3a] dark:via-[#0e1621] dark:to-[#1b2b26]"
      >
        <div
          class="max-w-[85%] self-start rounded-2xl rounded-bl-sm bg-white px-3 py-1.5 text-sm text-gray-900 shadow-sm dark:bg-[#182533] dark:text-white"
        >
          Скинь посилання на ту статтю 🙏
        </div>
        <div
          class="max-w-[92%] self-end rounded-2xl rounded-br-sm bg-[#effdde] px-2.5 pb-1 pt-1.5 text-sm text-gray-900 shadow-sm dark:bg-[#2b5278] dark:text-white"
        >
          <a href={report.url} target="_blank" rel="noopener" class="break-all text-[#168acd] dark:text-[#8cc8ff]">
            {report.url}
          </a>
          <!-- колір акценту: theme-color сторінки, інакше стандартний синій -->
          <div
            class="mt-1.5 flex flex-col gap-1.5 rounded border-l-[3px] border-[var(--lp)] bg-[color-mix(in_srgb,var(--lp)_10%,transparent)] py-1.5 pl-2.5 pr-2 [--lp:#168acd] dark:[--lp:#6ab3f3]"
            style={accent ? `--lp: ${accent}` : undefined}
          >
            <div class="text-[13px] font-semibold text-[var(--lp)]">{report.card.siteName}</div>
            {#if report.card.title}<div class="text-[13px] font-semibold leading-snug">{report.card.title}</div>{/if}
            {#if report.card.description}<div class="line-clamp-4 text-[13px] leading-snug">
                {report.card.description}
              </div>{/if}
            {#if report.card.image}
              <img
                src={report.card.image}
                alt=""
                class="mt-0.5 rounded-md {report.card.large ? 'w-full' : 'h-20 w-20 object-cover'}"
              />
            {/if}
          </div>
          <div class="mt-0.5 text-right text-[11px] text-[#5fa760] dark:text-[#7da8d3]">{time} ✓✓</div>
        </div>
      </div>
    </div>

    <!-- Звіт -->
    <div class="min-w-0 space-y-6">
      <div class="space-y-2">
        {#each report.warnings as w (w)}<div class={ui.alert.warning}>⚠ {w}</div>{/each}
        {#each report.info as w (w)}<div class={ui.alert.info}>ℹ {w}</div>{/each}
        {#if !report.warnings.length}<div class={ui.alert.success}>✓ Усі основні теги на місці</div>{/if}
      </div>

      {#if report.image}
        <div>
          <h2 class="mb-3 text-base font-semibold text-heading">Зображення</h2>
          <dl class="{ui.card} grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 p-4 text-sm">
            <dt class="text-body">HTTP</dt>
            <dd class="text-heading">{report.image.status}</dd>
            <dt class="text-body">Тип</dt>
            <dd class="text-heading">{report.image.type}</dd>
            <dt class="text-body">Розмір</dt>
            <dd class="text-heading">
              {report.image.width ? `${report.image.width}×${report.image.height} px · ` : ''}{fmtBytes(
                report.image.bytes,
              )}
            </dd>
            <dt class="text-body">Час відповіді</dt>
            <dd class="text-heading">{report.image.ms} мс</dd>
          </dl>
        </div>
      {/if}

      <div>
        <h2 class="mb-3 text-base font-semibold text-heading">Теги ({report.tags.length})</h2>
        <div class="relative overflow-x-auto rounded-base border border-default bg-neutral-primary-soft shadow-xs">
          {#if report.tags.length}
            <table class="w-full text-left text-sm text-body">
              <thead class="border-b border-default bg-neutral-secondary-soft text-sm">
                <tr><th class="px-4 py-3 font-medium">Тег</th><th class="px-4 py-3 font-medium">Значення</th></tr>
              </thead>
              <tbody>
                {#each report.tags as t, i (`${i}-${t.key}`)}
                  <tr class="border-b border-default last:border-0">
                    <td class="whitespace-nowrap px-4 py-2.5 align-top font-mono text-xs text-heading">{t.key}</td>
                    <td class="break-all px-4 py-2.5">
                      {#if /^https?:\/\//.test(t.value)}
                        <a href={t.value} target="_blank" rel="noopener" class="text-fg-brand hover:underline">
                          {t.value}
                        </a>
                      {:else}{t.value}{/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {:else}
            <p class="p-4 text-sm text-body">Тегів не знайдено</p>
          {/if}
        </div>
        <p class="mt-2 text-xs text-body">HTTP {report.status} · {report.finalUrl}</p>
      </div>
    </div>
  </div>
{/if}
