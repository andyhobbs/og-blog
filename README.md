# Dev Notes

Блог, у якого кожна сторінка має власне згенероване прев'ю-зображення. Коли посилання на пост скидають у Telegram, Facebook, X, Slack, Discord чи Viber, месенджер показує картку із заголовком, описом, автором і тегами саме цього поста, як у GitHub чи Threads. Картинки генеруються на льоту з даних поста і оновлюються після його редагування. На самому сайті пост показує звичайну обкладинку.

## Технології

- Node.js 22, Express 5
- SQLite (better-sqlite3)
- Zod: валідація запитів і змінних оточення
- satori + resvg: генерація OG-зображень
- Svelte 5, Tailwind CSS 4, Flowbite 4, Vite
- Vitest + Supertest, ESLint + Prettier
- Docker

## Розгортання

Потрібен лише Docker.

```bash
git clone <repo-url> && cd <repo>
BASE_URL=https://your.domain docker compose up -d --build
```

Сайт запуститься на порту `8000`. Поставте перед ним reverse proxy з HTTPS (nginx, Caddy). Месенджери завантажують прев'ю зі своїх серверів, тому сайт має бути доступний з інтернету за публічним доменом.

База й завантажені файли зберігаються в Docker-томі `data`. Він переживає перезапуски й оновлення. При першому запуску створюються демо-пости.

Оновлення:

```bash
git pull && docker compose up -d --build
```

Основні змінні оточення:

| Змінна           | Опис                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------- |
| `BASE_URL`       | Публічна адреса сайту. Якщо не задана, береться з заголовків запиту.                         |
| `SITE_NAME`      | Назва сайту (за замовчуванням `Dev Notes`).                                                  |
| `ENABLE_PREVIEW` | `false` вимикає службову сторінку перевірки прев'ю (`/preview`). Рекомендовано на продакшні. |
| `SEED_DEMO`      | `false` вимикає демо-пости при першому запуску.                                              |

## Локальна розробка

```bash
docker compose -f compose.dev.yml up                       # http://localhost:8000, код з диска, автоперезапуск
docker compose -f compose.dev.yml run --rm dev npm test    # тести
docker compose -f compose.dev.yml run --rm dev npm run lint
```

Як виглядатиме посилання в месенджері, можна перевірити локально на сторінці http://localhost:8000/preview?url=http://localhost:8000/posts/1.

Правила архітектури й код-стайлу описані в [`CLAUDE.md`](CLAUDE.md).
