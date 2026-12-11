# Dev Notes

Блог, у якого кожна сторінка має власне згенероване прев'ю-зображення. Коли посилання на пост скидають у Telegram, Facebook, X, Slack, Discord чи Viber, месенджер показує картку із заголовком, описом, автором і тегами саме цього поста, як у GitHub чи Threads. Картинки генеруються на льоту з даних поста і оновлюються після його редагування. На самому сайті пост показує звичайну обкладинку.

## Технології

- Node.js 22, Express 5
- PostgreSQL (`pg`; Neon на Vercel, контейнер у Docker), PGlite для тестів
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
docker compose exec app node scripts/users.js add admin --role admin
```

Сайт запуститься на порту `8000`. Поставте перед ним reverse proxy з HTTPS (nginx, Caddy). Месенджери завантажують прев'ю зі своїх серверів, тому сайт має бути доступний з інтернету за публічним доменом.

Compose піднімає поруч PostgreSQL. База, разом із завантаженими обкладинками, зберігається в томі `pgdata` і переживає перезапуски й оновлення. Том `data` потрібен лише для імпорту файлів зі старих версій. При першому запуску створюються демо-пости.

Оновлення:

```bash
git pull && docker compose up -d --build
```

Основні змінні оточення:

| Змінна           | Опис                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`   | Рядок підключення PostgreSQL. У production обов'язковий; compose задає його сам.                 |
| `SESSION_SECRET` | Ключ підпису cookie сесії (від 32 символів). Якщо не заданий, генерується й зберігається в базі. |
| `BASE_URL`       | Публічна адреса сайту. Якщо не задана, береться з заголовків запиту.                             |
| `SITE_NAME`      | Назва сайту (за замовчуванням `Dev Notes`).                                                      |
| `ENABLE_PREVIEW` | `false` вимикає службову сторінку перевірки прев'ю (`/preview`). Рекомендовано на продакшні.     |
| `SEED_DEMO`      | `false` вимикає демо-пости при першому запуску.                                                  |

## Користувачі й ролі

Читати пости й коментувати може будь-хто. Створювати, редагувати й видаляти пости, завантажувати картинки й перевіряти прев'ю може лише користувач з роллю `admin`. Роль `user` закладена на майбутнє: такий користувач може увійти, але додаткових прав не має.

Сторінка входу `/login` не має посилань на сайті, тож відкривати її треба за адресою вручну. Після входу адміністратор бачить вгорі «Новий пост», «Прев'ю» і «Вийти», а на сторінці поста кнопки «Редагувати» і «Видалити». Сесія зберігається 30 днів у підписаній HttpOnly-cookie. Видалення користувача або зміна його ролі діють одразу, а зміна пароля завершує всі його сесії.

Користувачі зберігаються в таблиці `users`, паролі як хеші scrypt. Керування з консолі:

```bash
npm run users -- add alice --role admin     # створити (пароль запитається приховано)
npm run users -- passwd alice               # змінити пароль
npm run users -- role alice user            # змінити роль: admin | user
npm run users -- remove alice
npm run users -- list
```

Скрипт працює з базою з `DATABASE_URL` і першим рядком виводить, до якої бази підключився.

- **Vercel (Neon):** `vercel env pull --environment=production .env.local`, потім `node --env-file=.env.local scripts/users.js add admin --role admin`. Перевірте, що скрипт показав хост Neon.
- **Docker:** `docker compose exec app node scripts/users.js add admin --role admin`.
- **Розробка:** при першому запуску створюється `admin` / `admin123`, лише в режимі розробки. Інших додавайте через `docker compose -f compose.dev.yml exec dev npm run users -- add …`.

## Локальна розробка

```bash
docker compose -f compose.dev.yml up                       # http://localhost:8000, код з диска, автоперезапуск
docker compose -f compose.dev.yml run --rm --no-deps dev npm test    # тести
docker compose -f compose.dev.yml run --rm --no-deps dev npm run lint
```

У розробці compose піднімає PostgreSQL 17, як у production. База зберігається в томі `pgdata-dev`, з хоста доступна за `postgres://app:app@localhost:5433/app`. Тестам сервер БД не потрібен: кожен тестовий файл отримує власну базу PGlite (PostgreSQL у WASM) у пам'яті.

### Vercel

База на Vercel: Neon (Storage → Create Database → Neon, безкоштовний тариф). Інтеграція сама додає `DATABASE_URL`. Інших змінних не потрібно. Адміністратора створіть з консолі (див. «Користувачі й ролі»). На холодному старті виконуються лише міграції схеми. Демо-пости на Vercel не створюються, на відміну від `npm start` і Docker. Завантажені обкладинки (до 4 МБ: Vercel обмежує тіло запиту до функції 4,5 МБ) зберігаються в тій самій базі, тож окреме сховище файлів не потрібне.

Як виглядатиме посилання в месенджері, можна перевірити після входу на сторінці http://localhost:8000/preview?url=http://localhost:8000/posts/1.

Правила архітектури й код-стайлу описані в [`CLAUDE.md`](CLAUDE.md).
