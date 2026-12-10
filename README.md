# Dev Notes

Блог, у якого кожна сторінка має власне згенероване прев'ю-зображення. Коли посилання на пост скидають у Telegram, Facebook, X, Slack, Discord чи Viber, месенджер показує картку із заголовком, описом, автором і тегами саме цього поста, як у GitHub чи Threads. Картинки генеруються на льоту з даних поста і оновлюються після його редагування. На самому сайті пост показує звичайну обкладинку.

## Технології

- Node.js 22, Express 5
- PostgreSQL (`pg`; Neon на Vercel), PGlite для розробки й тестів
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

Compose піднімає поруч PostgreSQL. База зберігається в томі `pgdata`, завантажені файли в томі `data`. Обидва переживають перезапуски й оновлення. При першому запуску створюються демо-пости.

Оновлення:

```bash
git pull && docker compose up -d --build
```

Основні змінні оточення:

| Змінна           | Опис                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL`   | Рядок підключення PostgreSQL. У production обов'язковий; compose задає його сам.             |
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

Для розробки й тестів окремий сервер БД не потрібен. Без `DATABASE_URL` використовується PGlite (PostgreSQL у WASM): у розробці база лежить у `data/pgdata`, у тестах кожен файл отримує власну базу в пам'яті.

### Vercel

База на Vercel: Neon (Storage → Create Database → Neon, безкоштовний тариф). Інтеграція сама додає `DATABASE_URL`. На холодному старті виконуються лише міграції схеми. Демо-пости на Vercel не створюються, на відміну від `npm start` і Docker. Завантажені обкладинки лежать у `/tmp`, тому на Vercel вони не зберігаються між запусками.

Як виглядатиме посилання в месенджері, можна перевірити локально на сторінці http://localhost:8000/preview?url=http://localhost:8000/posts/1.

Правила архітектури й код-стайлу описані в [`CLAUDE.md`](CLAUDE.md).
