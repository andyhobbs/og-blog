<script>
  import { api, plural } from '../../lib/api.js';
  import { ui } from '../../lib/ui.js';
  import Spinner from '../Spinner.svelte';
  import CommentForm from './CommentForm.svelte';
  import CommentItem from './CommentItem.svelte';

  /** onCountChange(total) — щоб сторінка поста оновила лічильник у шапці */
  let { postId, onCountChange = () => {} } = $props();

  let comments = $state(null);
  let total = $state(0);
  let maxDepth = $state(5);
  let error = $state('');

  $effect(() => {
    comments = null;
    error = '';
    api
      .comments(postId)
      .then((d) => {
        comments = d.comments;
        total = d.total;
        maxDepth = d.maxDepth;
      })
      .catch((e) => (error = e.message));
  });

  function added() {
    total += 1;
    onCountChange(total);
  }

  function addRoot(comment) {
    comments.push(comment);
    added();
  }
</script>

<section class="mt-12 border-t border-default pt-8" aria-labelledby="comments-title">
  <h2 id="comments-title" class="mb-6 text-2xl font-bold text-heading">
    {total ? `${total} ${plural(total, ['коментар', 'коментарі', 'коментарів'])}` : 'Коментарі'}
  </h2>

  {#if error}
    <div class={ui.alert.danger}>{error}</div>
  {:else if !comments}
    <Spinner label="Завантажую коментарі…" />
  {:else}
    <div class="mb-10">
      <CommentForm {postId} onCreated={addRoot} />
    </div>
    {#if comments.length}
      <div class="space-y-6">
        {#each comments as comment (comment.id)}
          <CommentItem {comment} {postId} {maxDepth} onAdded={added} />
        {/each}
      </div>
    {:else}
      <p class="text-body">Коментарів ще немає. Будьте першим!</p>
    {/if}
  {/if}
</section>
