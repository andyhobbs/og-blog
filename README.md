# Dev Notes: блог з динамічними OG-прев'ю

Кожна сторінка (`/posts/:id`, головна) має своє згенероване зображення 1200×630. Коли посилання скидають у Telegram, Facebook, X, Slack, Discord чи Viber, месенджер показує картку з цією картинкою, як у GitHub чи Threads.

**Стек:** Node.js 22 + Express 5 · SQLite (better-sqlite3) · Svelte 5 + Tailwind 4 + Flowbite 4 · satori + resvg для картинок · Docker.

## Як це працює

```
Telegram ──GET /posts/100──▶ Express: index.html + <meta property="og:image" content=".../og/posts/100.png?v=…">
Telegram ──GET /og/posts/100.png──▶ PNG, згенерований з даних поста в SQLite
Людина   ──GET /posts/100──▶ той самий index.html → Svelte-застосунок підвантажує пост через /api/posts/100
```

- Фронтенд — це SPA, але **OG-теги вставляє сервер** у `index.html` для кожного шляху (`server/server.js`, маршрут `/{*path}`). Боти месенджерів не виконують JavaScript, тому без цього прев'ю не працювало б.
- Картинка генерується з розмітки (flexbox) через satori → SVG → resvg → PNG, приблизно за 50–150 мс, потім віддається з кешу в пам'яті.
- **OG-картинка лише для ботів:** вона є тільки в тегах `og:image` / `twitter:image`. На самому сайті пост показує звичайну обкладинку: завантажену автором (`/uploads/…`) або загальну абстрактну без тексту (`/covers/posts/:id.svg`, `server/cover.js`).
- `?v=` у посиланні на картинку залежить від `updated_at`. Після редагування поста змінюється URL картинки, і месенджери підтягують нове прев'ю.

## Запуск

```bash
docker compose up -d --build
```

- http://localhost:8000: список постів (пошук, фільтр за тегами, пагінація)
- http://localhost:8000/posts/100: пост і його прев'ю
- http://localhost:8000/posts/new: створення поста
- http://localhost:8000/preview?url=http://localhost:8000/posts/100: як посилання виглядатиме в чаті (сторінки немає в меню, доступ лише за адресою)

База лежить у Docker-томі `data` (`/data/app.db`). При першому запуску створюється 120 демо-постів (або імпортується `posts.json` з попередньої версії, якщо він є в томі).

### Режим розробки

```bash
docker compose -f compose.dev.yml up
```

Код монтується з диска: фронтенд перезбирається при змінах (`vite build --watch`), сервер перезапускається (`node --watch`). Сторінку в браузері оновлюйте вручну. `node_modules/`, `dist/` і `data/` з'являться в папці проєкту, вони в `.gitignore`.

Без Docker: Node.js 22+, `npm install && npm run build && npm start`.

## Структура

```
server/
  server.js    Express: API, OG-картинки, роздача SPA з OG-тегами
  db.js        SQLite: схема, запити, валідація
  og.js        шаблони OG-карток і генерація PNG (satori + resvg)
  cover.js     загальна обкладинка поста (SVG)
  preview.js   інспектор прев'ю для /api/preview
  seed.js      демо-дані
web/
  index.html   оболонка; <!--app-head--> сервер замінює на OG-теги
  src/
    App.svelte           навігація, перемикач теми, маршрути
    lib/router.svelte.js роутер на History API
    lib/api.js           клієнт API
    lib/ui.js            класи компонентів Flowbite
    pages/               Home, Post, PostForm, Preview, NotFound
fonts/         Noto Sans (кирилиця) для картинок
```

## API

| Метод | Шлях | Опис |
|---|---|---|
| GET | `/api/posts?q=&tag=&page=&limit=` | Список: `{items, total, page, pages}` |
| GET | `/api/posts/:id` | Пост (з полем `ogImage`) |
| POST | `/api/posts` | Створити `{title, excerpt, body, author, tags, cover}` |
| PUT | `/api/posts/:id` | Змінити: передані поля оновлюються, решта лишаються |
| DELETE | `/api/posts/:id` | Видалити |
| GET | `/api/stats` | Кількість постів і авторів, популярні теги |
| POST | `/api/uploads` | Завантажити обкладинку: тіло запиту — сам файл (PNG/JPEG/WebP/GIF до 5 МБ) → `{url}` |
| GET | `/api/preview?url=` | Звіт про OG-теги будь-якої сторінки |
| GET | `/og/posts/:id.png`, `/og/site.png` | OG-зображення (для ботів) |
| GET | `/covers/posts/:id.svg` | Загальна обкладинка поста |

Помилки валідації повертаються з кодом 422: `{error, errors: {поле: повідомлення}}`.

## Змінні оточення

| Змінна | За замовчуванням | |
|---|---|---|
| `BASE_URL` | з заголовків `Host` / `X-Forwarded-*` | Публічна адреса для абсолютних URL у `og:image` |
| `SITE_NAME` | `Dev Notes` | Назва сайту на картках і в UI |
| `SITE_TAGLINE` | | Підзаголовок головної |
| `ENABLE_PREVIEW` | `true` | `false` вимикає `/api/preview` |
| `PORT`, `DATA_DIR` | `8000`, `/data` | |

## Перевірка в Telegram

Telegram завантажує прев'ю зі **своїх серверів**, тому для `http://localhost:8000/...` прев'ю в чаті не з'явиться. Локально користуйтеся сторінкою `/preview`. Для справжньої перевірки потрібен публічний домен з HTTPS. Telegram кешує прев'ю, оновити його можна через [@WebpageBot](https://t.me/WebpageBot).

## Перед публічним запуском

- Додати авторизацію для створення, редагування й видалення постів (зараз це може будь-хто).
- Вимкнути `/api/preview` (`ENABLE_PREVIEW=false`) або обмежити доступ до нього: сервер ходить за довільними URL.
- Rate limit на `/api/uploads`.
- Файли, які замінили або прибрали з поста, лишаються в `/data/uploads`: їх варто періодично чистити.
