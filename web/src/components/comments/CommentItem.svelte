<script>
  import { cubicOut } from 'svelte/easing';
  import { fade, slide } from 'svelte/transition';
  import { plural, timeAgo } from '../../lib/api.js';
  import CommentForm from './CommentForm.svelte';
  import CommentItem from './CommentItem.svelte';

  let { comment, postId, maxDepth, onAdded } = $props();

  // Розгортання гілки: висота плавно росте, відповіді проявляються; prefers-reduced-motion — без анімації
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function reveal(node) {
    const s = slide(node, { duration: reduced ? 0 : 280, easing: cubicOut });
    return { ...s, css: (t, u) => `${s.css(t, u)};opacity: ${t};transform: translateY(${-6 * u}px);` };
  }

  let replying = $state(false);
  let collapsed = $state(false);

  const initials = $derived(
    comment.author
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => [...w][0].toUpperCase())
      .join(''),
  );

  // колір аватарки стабільний для імені
  const hue = $derived([...comment.author].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) % 360, 7));

  /** усі відповіді в гілці, разом із вкладеними */
  const countAll = (c) => c.replies.reduce((n, r) => n + 1 + countAll(r), 0);
  const hidden = $derived(countAll(comment));

  function added(reply) {
    comment.replies.push(reply);
    replying = false;
    collapsed = false;
    onAdded();
  }
</script>

<article id={`comment-${comment.id}`} class="flex gap-3">
  <div class="flex flex-col items-center">
    <div
      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
      style={`background: hsl(${hue} 55% 48%)`}
      aria-hidden="true"
    >
      {initials || '?'}
    </div>
    {#if comment.replies.length && !collapsed}
      <!-- лінія гілки: клік згортає відповіді -->
      <button
        type="button"
        class="group mt-2 flex w-full flex-1 justify-center"
        transition:fade={{ duration: reduced ? 0 : 200 }}
        onclick={() => (collapsed = true)}
        aria-label="Згорнути відповіді"
        title="Згорнути відповіді"
      >
        <span class="w-0.5 rounded-full bg-neutral-tertiary group-hover:bg-brand"></span>
      </button>
    {/if}
  </div>

  <div class="min-w-0 flex-1">
    <div class="flex flex-wrap items-baseline gap-x-2 text-sm">
      <span class="font-semibold text-heading">{comment.author}</span>
      <time class="text-body" datetime={comment.createdAt} title={new Date(comment.createdAt).toLocaleString('uk-UA')}>
        {timeAgo(comment.createdAt)}
      </time>
    </div>
    <p class="mt-1 whitespace-pre-line break-words text-body">{comment.body}</p>

    <div class="mt-1.5 flex gap-4 text-sm font-medium">
      {#if comment.depth < maxDepth}
        <button type="button" class="text-body hover:text-fg-brand" onclick={() => (replying = !replying)}>
          Відповісти
        </button>
      {/if}
      {#if collapsed}
        <button type="button" class="text-fg-brand hover:underline" onclick={() => (collapsed = false)}>
          Показати {hidden}
          {plural(hidden, ['відповідь', 'відповіді', 'відповідей'])}
        </button>
      {/if}
    </div>

    {#if replying}
      <div class="mt-3">
        <CommentForm {postId} parentId={comment.id} autofocus onCreated={added} onCancel={() => (replying = false)} />
      </div>
    {/if}

    {#if comment.replies.length && !collapsed}
      <div class="space-y-5 pt-4" transition:reveal>
        {#each comment.replies as reply (reply.id)}
          <CommentItem comment={reply} {postId} {maxDepth} {onAdded} />
        {/each}
      </div>
    {/if}
  </div>
</article>
