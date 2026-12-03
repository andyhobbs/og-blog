<script>
  let { label = 'Завантаження…', size = 'w-8 h-8' } = $props();
</script>

<div role="status" class="flex items-center justify-center gap-3 py-12 text-body">
  <svg
    aria-hidden="true"
    class="{size} text-neutral-tertiary animate-spin fill-brand"
    viewBox="0 0 100 101"
    fill="none"
  >
    <path
      d="M100 50.6c0 27.6-22.4 50-50 50S0 78.2 0 50.6 22.4.6 50 .6s50 22.4 50 50Zm-90.9 0c0 22.6 18.3 40.9 40.9 40.9s40.9-18.3 40.9-40.9S72.6 9.7 50 9.7 9.1 28 9.1 50.6Z"
      fill="currentColor"
    />
    <path
      d="M94 39c2.4-.6 3.9-3.1 3-5.5A50 50 0 0 0 41.7 1.2c-2.5.4-3.9 2.9-3.3 5.3.6 2.4 3.1 3.8 5.6 3.5a41 41 0 0 1 44.6 26.6c.9 2.3 3.3 3.8 5.7 3.2Z"
      fill="currentFill"
    />
  </svg>
  <span class="text-sm">{label}</span>
</div>
