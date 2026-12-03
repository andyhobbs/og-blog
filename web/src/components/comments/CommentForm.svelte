<script>
  import { api } from '../../lib/api.js';
  import { ui } from '../../lib/ui.js';

  /** parentId = null — коментар верхнього рівня, інакше відповідь */
  let { postId, parentId = null, onCreated, onCancel = null, autofocus = false } = $props();

  // ім'я запам'ятовується, щоб не вводити його в кожній відповіді
  const AUTHOR_KEY = 'comment-author';
  let author = $state(localStorage.getItem(AUTHOR_KEY) || '');
  let body = $state('');
  let errors = $state({});
  let error = $state('');
  let sending = $state(false);

  function focusOnMount(node) {
    if (autofocus) node.focus();
  }

  async function submit(e) {
    e.preventDefault();
    sending = true;
    errors = {};
    error = '';
    try {
      const comment = await api.createComment(postId, { author: author.trim(), body, parentId });
      localStorage.setItem(AUTHOR_KEY, author.trim());
      body = '';
      onCreated(comment);
    } catch (err) {
      if (err.errors) errors = err.errors;
      error = err.errors?.parentId || (!err.errors ? err.message : '');
    } finally {
      sending = false;
    }
  }

  // Ctrl/Cmd + Enter — надіслати
  const onKeydown = (e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && e.currentTarget.form.requestSubmit();
</script>

<form onsubmit={submit} class="space-y-3">
  <div>
    <textarea
      bind:value={body}
      use:focusOnMount
      onkeydown={onKeydown}
      rows={parentId ? 3 : 4}
      maxlength="5000"
      placeholder={parentId ? 'Ваша відповідь…' : 'Що думаєте?'}
      aria-label="Текст коментаря"
      class={errors.body ? ui.inputError : ui.input}></textarea>
    {#if errors.body}<p class="mt-1.5 text-sm text-fg-danger-strong">{errors.body}</p>{/if}
  </div>
  <div class="flex flex-wrap items-center gap-3">
    <input
      bind:value={author}
      maxlength="80"
      placeholder="Ім'я (необов'язково)"
      aria-label="Ваше ім'я"
      class="{errors.author ? ui.inputError : ui.input} !w-auto min-w-0 flex-1 sm:max-w-60"
    />
    <button type="submit" class="{ui.btn} !py-2" disabled={sending || !body.trim()}>
      {sending ? 'Надсилаю…' : parentId ? 'Відповісти' : 'Надіслати'}
    </button>
    {#if onCancel}
      <button type="button" class="{ui.btnSecondary} !py-2" onclick={onCancel}>Скасувати</button>
    {/if}
  </div>
  {#if error}<div class={ui.alert.danger}>{error}</div>{/if}
</form>
