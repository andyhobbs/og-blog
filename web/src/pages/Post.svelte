<script>
  import { api, formatDate, plural, readingTime, setTitle } from '../lib/api.js';
  import { isAdmin } from '../lib/auth.svelte.js';
  import { navigate } from '../lib/router.svelte.js';
  import { ui } from '../lib/ui.js';
  import Spinner from '../components/Spinner.svelte';
  import Comments from '../components/comments/Comments.svelte';
  import NotFound from './NotFound.svelte';

  let { id } = $props();

  let post = $state(null);
  let error = $state(null);
  let copied = $state(false);
  let confirmDelete = $state(false);
  let deleting = $state(false);

  $effect(() => {
    post = null;
    error = null;
    api
      .post(id)
      .then((p) => {
        post = p;
        setTitle(p.title);
      })
      .catch((e) => (error = e));
  });

  const pageUrl = $derived(`${location.origin}/posts/${id}`);
  const paragraphs = $derived(
    (post?.body || '')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean),
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(pageUrl);
    } catch {
      prompt('Скопіюйте посилання:', pageUrl);
    }
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }

  async function remove() {
    deleting = true;
    try {
      await api.deletePost(id);
      navigate('/', { replace: true });
    } catch (e) {
      error = e;
      deleting = false;
      confirmDelete = false;
    }
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (confirmDelete = false)} />

{#if error?.status === 404}
  <NotFound text="Пост не знайдено" />
{:else if error}
  <div class={ui.alert.danger}>{error.message}</div>
{:else if !post}
  <Spinner />
{:else}
  <nav class="mb-6 text-sm text-body" aria-label="Breadcrumb">
    <ol class="inline-flex items-center gap-2">
      <li><a href="/" class="hover:text-fg-brand">Пости</a></li>
      <li aria-hidden="true">/</li>
      <li class="text-heading">#{post.id}</li>
    </ol>
  </nav>

  <article class="mx-auto w-full max-w-3xl">
    <h1 class="mb-4 text-3xl font-bold leading-tight tracking-tight text-heading md:text-5xl">{post.title}</h1>
    <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-body">
        <span class="font-medium text-heading">{post.author || 'Без автора'}</span>
        <span>·</span><span>{formatDate(post.publishedAt)}</span>
        <span>·</span><span>{readingTime(post.body)} хв читання</span>
        <span>·</span>
        <a href="#comments-title" class="hover:text-fg-brand">
          {post.comments}
          {plural(post.comments, ['коментар', 'коментарі', 'коментарів'])}
        </a>
      </div>
      <div class="flex gap-2">
        <button type="button" onclick={copy} class="{ui.btnSecondary} !px-3 !py-2" title="Скопіювати посилання">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24">
            <path
              stroke="currentColor"
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M13.2 10.8a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3m-.7-5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L12.5 5.8"
            />
          </svg>
          {copied ? 'Скопійовано' : 'Посилання'}
        </button>
        {#if isAdmin()}
          <a href={`/posts/${post.id}/edit`} class="{ui.btnSecondary} !px-3 !py-2">Редагувати</a>
          <button
            type="button"
            onclick={() => (confirmDelete = true)}
            class="{ui.btnSecondary} !px-3 !py-2 hover:!text-fg-danger"
          >
            Видалити
          </button>
        {/if}
      </div>
    </div>

    <img
      src={post.coverUrl}
      alt=""
      width="1600"
      height="900"
      class="mb-8 w-full aspect-video object-cover rounded-base border border-default bg-neutral-secondary-soft"
    />

    {#if post.tags.length}
      <div class="mb-6 flex flex-wrap gap-2">
        {#each post.tags as t (t)}<a href={`/?tag=${encodeURIComponent(t)}`} class={ui.badge}>#{t}</a>{/each}
      </div>
    {/if}
    {#if post.excerpt}<p class="mb-6 text-xl leading-relaxed text-heading">{post.excerpt}</p>{/if}
    <div class="space-y-5 text-lg leading-relaxed text-body">
      {#each paragraphs as p, i (i)}<p>{p}</p>{/each}
    </div>

    <Comments postId={post.id} onCountChange={(n) => (post.comments = n)} />
  </article>
{/if}

{#if confirmDelete}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-dark-backdrop/70 p-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="del-title"
  >
    <div class="{ui.card} w-full max-w-md p-6 text-center">
      <svg class="mx-auto mb-4 w-12 h-12 text-fg-danger" fill="none" viewBox="0 0 24 24">
        <path
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M12 13V8m0 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
        />
      </svg>
      <h3 id="del-title" class="mb-2 text-lg font-semibold text-heading">Видалити пост?</h3>
      <p class="mb-6 text-sm text-body">«{post.title}» буде видалено назавжди.</p>
      <div class="flex justify-center gap-3">
        <button type="button" class={ui.btnDanger} onclick={remove} disabled={deleting}>
          {deleting ? 'Видаляю…' : 'Так, видалити'}
        </button>
        <button type="button" class={ui.btnSecondary} onclick={() => (confirmDelete = false)} disabled={deleting}>
          Скасувати
        </button>
      </div>
    </div>
  </div>
{/if}
