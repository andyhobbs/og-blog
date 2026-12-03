<script>
  import { setTitle } from '../lib/api.js';
  import { ui } from '../lib/ui.js';

  let { text = 'Сторінку не знайдено' } = $props();
  setTitle('Не знайдено');
</script>

<section class="py-20 text-center">
  <p class="mb-4 text-7xl font-extrabold tracking-tight text-fg-brand">404</p>
  <p class="mb-8 text-2xl font-bold text-heading">{text}</p>
  <a href="/" class={ui.btn}>На головну</a>
</section>
