// Класи компонентів Flowbite 4 (семантичні токени теми: brand, heading, body, default...)
const btnBase =
  'inline-flex items-center justify-center gap-2 box-border border shadow-xs font-medium leading-5 rounded-base text-sm px-4 py-2.5 focus:outline-none focus:ring-4 disabled:opacity-60 disabled:cursor-not-allowed';

export const ui = {
  btn: `${btnBase} text-white bg-brand border-transparent hover:bg-brand-strong focus:ring-brand-medium`,
  btnSecondary: `${btnBase} text-body bg-neutral-secondary-medium border-default-medium hover:bg-neutral-tertiary-medium hover:text-heading focus:ring-neutral-tertiary`,
  btnDanger: `${btnBase} text-white bg-danger border-transparent hover:bg-danger-strong focus:ring-danger-medium`,
  label: 'block mb-2.5 text-sm font-medium text-heading',
  input:
    'bg-neutral-secondary-medium border border-default-medium text-heading text-sm rounded-base focus:ring-brand focus:border-brand block w-full px-3 py-2.5 shadow-xs placeholder:text-body',
  inputError:
    'bg-danger-soft border border-danger-subtle text-fg-danger-strong text-sm rounded-base focus:ring-danger focus:border-danger block w-full px-3 py-2.5 shadow-xs placeholder:text-fg-danger-strong',
  card: 'bg-neutral-primary-soft border border-default rounded-base shadow-xs',
  badge: 'inline-flex items-center bg-brand-softer text-fg-brand-strong text-xs font-medium px-1.5 py-0.5 rounded',
  alert: {
    info: 'p-4 text-sm rounded-base bg-brand-softer text-fg-brand-strong border border-brand-subtle',
    warning: 'p-4 text-sm rounded-base bg-warning-soft text-fg-warning border border-warning-subtle',
    danger: 'p-4 text-sm rounded-base bg-danger-soft text-fg-danger-strong border border-danger-subtle',
    success: 'p-4 text-sm rounded-base bg-success-soft text-fg-success-strong border border-success-subtle',
  },
};
