# Dev Notes: блог з динамічними OG-прев'ю

Кожна сторінка (`/posts/:id`, головна) має своє згенероване зображення 1200×630. Коли посилання скидають у Telegram, Facebook, X, Slack, Discord чи Viber, месенджер показує картку з цією картинкою, як у GitHub чи Threads.

**Стек:** Node.js 22 + Express 5 · SQLite (better-sqlite3) · Zod · Svelte 5 + Tailwind 4 + Flowbite 4 · satori + resvg для картинок · Vitest + Supertest · Docker.

Правила архітектури й код-стайлу описані в [`CLAUDE.md`](CLAUDE.md).

## Як це працює

```
Telegram ──GET /posts/100──▶ Express: index.html + <meta property="og:image" content=".../og/posts/100.png?v=…">
Telegram ──GET /og/posts/100.png──▶ PNG, згенерований з даних поста в SQLite
Людина   ──GET /posts/100──▶ той самий index.html → Svelte-застосунок підвантажує пост через /api/posts/100
```

- Фронтенд — це SPA, але **OG-теги вставляє сервер** у `index.html` для кожного шляху (`src/services/page.service.js`). Боти месенджерів не виконують JavaScript, тому без цього прев'ю не працювало б.
- Картинка генерується з розмітки (flexbox) через satori → SVG → resvg → PNG, приблизно за 50–150 мс, потім віддається з кешу в пам'яті.
- **OG-картинка лише для ботів:** вона є тільки в тегах `og:image` / `twitter:image`. На самому сайті пост показує звичайну обкладинку: завантажену автором (`/uploads/…`) або загальну абстрактну без тексту (`/covers/posts/:id.svg`, `src/services/cover.service.js`).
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

Код монтується з диска: фронтенд перезбирається при змінах (`vite build --watch`), сервер перезапускається (`nodemon`). Сторінку в браузері оновлюйте вручну. `node_modules/`, `dist/` і `data/` з'являться в папці проєкту, вони в `.gitignore`.

### Тести й лінтер

```bash
docker compose -f compose.dev.yml run --rm dev npm test       # Vitest: модульні + інтеграційні (supertest)
docker compose -f compose.dev.yml run --rm dev npm run lint   # ESLint + Prettier (npm run format виправляє)
docker build --target test .                                  # те саме як етап збирання, для CI
```

Інтеграційні тести працюють зі справжньою SQLite у тимчасовій папці (окрема на кожен файл). Модульні тести мокають моделі й зовнішні запити (`fetch`).

Без Docker: Node.js 22+, `npm install && npm run build && npm start`.

## Структура

```
server.js            точка входу: заповнення порожньої бази, HTTP-сервер, коректна зупинка
src/
  app.js             налаштування Express: middleware, маршрути, обробник помилок
  config/            env.js (змінні оточення через Zod), database.js (SQLite + міграції)
  routes/            тонкі маршрути: шлях → middleware → контролер
  controllers/       розбір запиту й відповідь, без бізнес-логіки
  services/          бізнес-логіка: пости, OG-картинки, обкладинки, завантаження, сторінки, прев'ю
  models/            SQL (post.model.js), Zod-схеми (post.schema.js), демо-дані
  middleware/        errorHandler, validate (Zod), rateLimit
  utils/             AppError, sendSuccess, хелпери HTML/зображень/URL
web/                 Svelte SPA (сторінки, роутер, клієнт API, класи Flowbite)
tests/               integration/ (supertest), unit/ (моки), fixtures/, setup.js
fonts/               Noto Sans (кирилиця) для картинок
```

## API

Усі відповіді в одному форматі:

```jsonc
{ "status": "success", "data": { ... } }
{ "status": "error", "message": "Пост не знайдено", "code": "POST_NOT_FOUND" }
// помилки валідації (422) додатково мають поля форми:
{ "status": "error", "message": "Перевірте введені дані", "code": "VALIDATION_ERROR", "details": { "title": "Заголовок обов'язковий" } }
```

| Метод  | Шлях                                | `data` / опис                                                                     |
| ------ | ----------------------------------- | --------------------------------------------------------------------------------- |
| GET    | `/api/posts?q=&tag=&page=&limit=`   | `{ posts, pagination: { page, limit, total, pages } }`                            |
| GET    | `/api/posts/:id`                    | `{ post }` (з `coverUrl`)                                                         |
| POST   | `/api/posts`                        | Створити `{title, excerpt, body, author, tags, cover}` → 201 `{ post }`           |
| PUT    | `/api/posts/:id`                    | Замінити повністю (відсутні необов'язкові поля стають порожніми) → `{ post }`     |
| PATCH  | `/api/posts/:id`                    | Змінити лише передані поля → `{ post }`                                           |
| DELETE | `/api/posts/:id`                    | Видалити → `null`                                                                 |
| GET    | `/api/stats`                        | `{ stats: { count, authors, topics, siteName, tagline } }`                        |
| POST   | `/api/uploads`                      | Тіло — сам файл (PNG/JPEG/WebP/GIF до 5 МБ, тип за вмістом) → 201 `{ url, type }` |
| GET    | `/api/preview?url=`                 | `{ report }`: OG-теги будь-якої сторінки, попередження                            |
| GET    | `/og/posts/:id.png`, `/og/site.png` | OG-зображення (для ботів)                                                         |
| GET    | `/covers/posts/:id.svg`             | Загальна обкладинка поста                                                         |
| GET    | `/healthz`                          | `{ ok, uptime }`                                                                  |

Ліміти запитів (на IP за хвилину): зміни постів — 60, завантаження — 20, `/api/preview` — 30. Перевищення дає `429 RATE_LIMITED`.

## Змінні оточення

| Змінна             | За замовчуванням                      |                                                  |
| ------------------ | ------------------------------------- | ------------------------------------------------ |
| `BASE_URL`         | з заголовків `Host` / `X-Forwarded-*` | Публічна адреса для абсолютних URL у `og:image`  |
| `SITE_NAME`        | `Dev Notes`                           | Назва сайту на картках і в UI                    |
| `SITE_TAGLINE`     |                                       | Підзаголовок головної                            |
| `ENABLE_PREVIEW`   | `true`                                | `false` вимикає `/api/preview`                   |
| `SEED_DEMO`        | `true`                                | Демо-пости при першому запуску з порожньою базою |
| `PORT`, `DATA_DIR` | `8000`, `/data`                       |                                                  |

## Перевірка в Telegram

Telegram завантажує прев'ю зі **своїх серверів**, тому для `http://localhost:8000/...` прев'ю в чаті не з'явиться. Локально користуйтеся сторінкою `/preview`. Для справжньої перевірки потрібен публічний домен з HTTPS. Telegram кешує прев'ю, оновити його можна через [@WebpageBot](https://t.me/WebpageBot).

## Перед публічним запуском

- Додати авторизацію для створення, редагування й видалення постів (зараз це може будь-хто).
- Вимкнути `/api/preview` (`ENABLE_PREVIEW=false`) або обмежити доступ до нього: сервер ходить за довільними URL.
- Ліміти запитів зберігаються в пам'яті процесу: для кількох інстансів потрібне спільне сховище (Redis).
- Файли, які замінили або прибрали з поста, лишаються в `/data/uploads`: їх варто періодично чистити.
