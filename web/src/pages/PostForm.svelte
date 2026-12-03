<script>
  import { api, setTitle } from '../lib/api.js';
  import { navigate } from '../lib/router.svelte.js';
  import { ui } from '../lib/ui.js';
  import Spinner from '../components/Spinner.svelte';
  import NotFound from './NotFound.svelte';

  let { id } = $props();
  const isEdit = $derived(id !== undefined);

  let form = $state({ title: '', excerpt: '', author: '', tags: '', body: '', cover: '' });
  let loaded = $state(false);
  let notFound = $state(false);
  let errors = $state({});
  let message = $state('');
  let saving = $state(false);

  $effect(() => {
    setTitle(isEdit ? 'Редагування' : 'Новий пост');
    notFound = false;
    if (!isEdit) {
      form = { title: '', excerpt: '', author: '', tags: '', body: '', cover: '' };
      loaded = true;
      return;
    }
    loaded = false;
    api
      .post(id)
      .then((p) => {
        form = {
          title: p.title,
          excerpt: p.excerpt,
          author: p.author,
          tags: p.tags.join(', '),
          body: p.body,
          cover: p.cover,
        };
        loaded = true;
      })
      .catch((e) => (e.status === 404 ? (notFound = true) : (message = e.message)));
  });

  // ---- обкладинка ----
  let uploading = $state(false);
  let coverError = $state('');
  let fileInput = $state();

  async function onCoverChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    coverError = '';
    if (file.size > 5 * 1024 * 1024) {
      coverError = 'Файл більший за 5 МБ';
      return;
    }
    uploading = true;
    try {
      form.cover = await api.uploadCover(file);
    } catch (err) {
      coverError = err.message;
    } finally {
      uploading = false;
      fileInput.value = '';
    }
  }

  async function submit(e) {
    e.preventDefault();
    saving = true;
    errors = {};
    message = '';
    try {
      const post = isEdit ? await api.updatePost(id, form) : await api.createPost(form);
      navigate(`/posts/${post.id}`);
    } catch (err) {
      errors = err.errors || {};
      message = err.message;
    } finally {
      saving = false;
    }
  }

  const fields = [
    { name: 'title', label: 'Заголовок', placeholder: 'Як ми прискорили API в 10 разів', max: 200, required: true },
    { name: 'excerpt', label: 'Короткий опис', placeholder: "Буде в прев'ю під заголовком", max: 300, textarea: 2 },
    { name: 'author', label: 'Автор', placeholder: "Ім'я Прізвище", max: 80 },
    { name: 'tags', label: 'Теги', placeholder: 'Node.js, Backend', hint: 'Через кому, до 5 тегів' },
    { name: 'body', label: 'Текст', placeholder: 'Абзаци розділяйте порожнім рядком', textarea: 12 },
  ];
</script>

{#if notFound}
  <NotFound text="Пост не знайдено" />
{:else if !loaded}
  <Spinner />
{:else}
  <nav class="mb-6 text-sm text-body" aria-label="Breadcrumb">
    <ol class="inline-flex items-center gap-2">
      <li><a href="/" class="hover:text-fg-brand">Пости</a></li>
      {#if isEdit}<li aria-hidden="true">/</li>
        <li><a href={`/posts/${id}`} class="hover:text-fg-brand">#{id}</a></li>{/if}
      <li aria-hidden="true">/</li>
      <li class="text-heading">{isEdit ? 'Редагування' : 'Новий пост'}</li>
    </ol>
  </nav>

  <div class="mx-auto w-full max-w-3xl">
    <form onsubmit={submit} class="space-y-5" novalidate>
      <h1 class="text-3xl font-bold text-heading">{isEdit ? 'Редагування поста' : 'Новий пост'}</h1>

      {#if message}<div class={ui.alert.danger}>{message}</div>{/if}

      <div>
        <span class={ui.label}>Обкладинка</span>
        <div class="relative overflow-hidden rounded-base border border-default bg-neutral-secondary-soft aspect-video">
          {#if form.cover}
            <img src={form.cover} alt="Обкладинка" class="w-full h-full object-cover" />
          {:else if isEdit}
            <img src={`/covers/posts/${id}.svg`} alt="Загальна обкладинка" class="w-full h-full object-cover" />
          {:else}
            <div class="flex h-full items-center justify-center p-6 text-center text-sm text-body">
              Без власної картинки буде згенеровано загальну абстрактну обкладинку
            </div>
          {/if}
          {#if uploading}
            <div class="absolute inset-0 flex items-center justify-center bg-neutral-primary/70 text-sm text-heading">
              Завантажую…
            </div>
          {/if}
        </div>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <input
            bind:this={fileInput}
            id="cover"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            class="hidden"
            onchange={onCoverChange}
          />
          <label for="cover" class="{ui.btnSecondary} cursor-pointer !py-2">
            {form.cover ? 'Замінити' : 'Завантажити'} картинку
          </label>
          {#if form.cover}
            <button
              type="button"
              class="{ui.btnSecondary} !py-2 hover:!text-fg-danger"
              onclick={() => (form.cover = '')}
            >
              Прибрати
            </button>
          {/if}
          <span class="text-xs {coverError || errors.cover ? 'text-fg-danger' : 'text-body'}">
            {coverError || errors.cover || 'PNG, JPEG, WebP або GIF до 5 МБ, бажано 16:9'}
          </span>
        </div>
      </div>

      {#each fields as f (f.name)}
        <div>
          <label for={f.name} class={ui.label}>
            {f.label}{#if f.required}<span class="text-fg-danger"> *</span>{/if}
          </label>
          {#if f.textarea}
            <textarea
              id={f.name}
              rows={f.textarea}
              bind:value={form[f.name]}
              placeholder={f.placeholder}
              class={errors[f.name] ? ui.inputError : ui.input}></textarea>
          {:else}
            <input
              id={f.name}
              bind:value={form[f.name]}
              placeholder={f.placeholder}
              required={f.required}
              class={errors[f.name] ? ui.inputError : ui.input}
            />
          {/if}
          <div class="mt-1.5 flex justify-between text-xs">
            <span class={errors[f.name] ? 'text-fg-danger' : 'text-body'}>{errors[f.name] || f.hint || ''}</span>
            {#if f.max}<span class={form[f.name].length > f.max ? 'text-fg-danger' : 'text-body'}>
                {form[f.name].length}/{f.max}
              </span>{/if}
          </div>
        </div>
      {/each}

      <div class="flex gap-3">
        <button type="submit" class={ui.btn} disabled={saving || uploading}>
          {saving ? 'Збереження…' : isEdit ? 'Зберегти' : 'Опублікувати'}
        </button>
        <a href={isEdit ? `/posts/${id}` : '/'} class={ui.btnSecondary}>Скасувати</a>
      </div>
    </form>
  </div>
{/if}
