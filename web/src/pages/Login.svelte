<script>
  import { setTitle } from '../lib/api.js';
  import { auth, login } from '../lib/auth.svelte.js';
  import { navigate } from '../lib/router.svelte.js';
  import { ui } from '../lib/ui.js';

  setTitle('Вхід');

  let username = $state('');
  let password = $state('');
  let errors = $state({});
  let message = $state('');
  let loading = $state(false);

  // вже увійшли (або щойно увійшли) — на головну
  $effect(() => {
    if (auth.user) navigate('/', { replace: true });
  });

  async function submit(e) {
    e.preventDefault();
    loading = true;
    errors = {};
    message = '';
    try {
      await login(username, password);
    } catch (err) {
      errors = err.errors || {};
      message = err.errors ? '' : err.message;
      password = '';
    } finally {
      loading = false;
    }
  }
</script>

<section class="mx-auto my-auto w-full max-w-sm py-12">
  <form onsubmit={submit} class="{ui.card} space-y-5 p-6" novalidate>
    <h1 class="text-2xl font-bold text-heading">Вхід</h1>

    {#if message}<div class={ui.alert.danger}>{message}</div>{/if}

    <div>
      <label for="username" class={ui.label}>Логін</label>
      <input
        id="username"
        bind:value={username}
        autocomplete="username"
        required
        class={errors.username ? ui.inputError : ui.input}
      />
      {#if errors.username}<p class="mt-1.5 text-xs text-fg-danger">{errors.username}</p>{/if}
    </div>

    <div>
      <label for="password" class={ui.label}>Пароль</label>
      <input
        id="password"
        type="password"
        bind:value={password}
        autocomplete="current-password"
        required
        class={errors.password ? ui.inputError : ui.input}
      />
      {#if errors.password}<p class="mt-1.5 text-xs text-fg-danger">{errors.password}</p>{/if}
    </div>

    <button type="submit" class="{ui.btn} w-full" disabled={loading}>{loading ? 'Вхід…' : 'Увійти'}</button>
  </form>
</section>
