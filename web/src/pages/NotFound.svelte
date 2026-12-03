<script>
  import { setTitle } from '../lib/api.js';
  import { canGoBack } from '../lib/router.svelte.js';
  import { ui } from '../lib/ui.js';

  let { text = 'Сторінку не знайдено' } = $props();
  setTitle('Не знайдено');

  // «Назад» має сенс, лише якщо людина прийшла з іншої сторінки цього сайту
  const showBack = canGoBack();
</script>

<!-- my-auto центрує блок у вільному просторі main (main — flex-колонка на всю висоту) -->
<section class="mx-auto my-auto w-full max-w-md py-12 text-center">
  <p class="mb-4 text-8xl font-extrabold tracking-tight text-fg-brand">404</p>
  <h1 class="mb-3 text-2xl font-bold text-heading md:text-3xl">{text}</h1>
  <p class="mb-8 text-body">Можливо, посилання застаріло або сторінку видалили.</p>
  <div class="flex flex-wrap justify-center gap-3">
    <a href="/" class={ui.btn}>На головну</a>
    {#if showBack}
      <button type="button" class={ui.btnSecondary} onclick={() => history.back()}>Назад</button>
    {/if}
  </div>
</section>
