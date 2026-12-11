# Project Overview

A RESTful API built with Node.js and Express, plus a Svelte SPA it serves. The core feature: every page
(`/posts/:id`, home) gets its own generated Open Graph image, so links shared in Telegram, Facebook, X, Slack etc.
show a rich preview. OG images are for bots only; the website itself shows regular post covers.

## Tech Stack

- **Runtime**: Node.js (v22+)
- **Framework**: Express.js 5
- **Language**: JavaScript (ES Modules)
- **Database**: PostgreSQL via `pg` (Neon on Vercel, `postgres:17` container in local dev); PGlite (in-process Postgres/WASM, in-memory) only in tests, where `DATABASE_URL` is empty
- **Hosting**: Vercel only (`api/index.js` + `vercel.json`); Docker Compose is for local development
- **Validation**: Zod
- **Testing**: Vitest + Supertest
- **OG images**: satori (layout → SVG) + resvg (SVG → PNG)
- **Frontend**: Svelte 5 + Tailwind CSS 4 + Flowbite 4, built with Vite (`web/` → `dist/`)

## Common Commands

- `npm run dev` — Start development server with hot-reload (`nodemon` + `vite build --watch`)
- `npm start` — Start the server without watchers (`server.js`)
- `npm test` — Run unit and integration test suites
- `npm run lint` — Run ESLint and Prettier checks (`npm run format` fixes them)
- `npm run build` — Build the frontend into `dist/`

Node.js is not required on the host — everything runs in Docker:

- `docker compose up` — dev server on http://localhost:8000 (source mounted from disk) + Postgres
- `docker compose run --rm --no-deps dev npm test` — tests / lint in the dev container
- `docker compose exec dev npm run users -- <command>` — manage users

## Project Structure

```text
src/
├── config/         # env.js (validated env vars), database.js (Postgres connection, PGlite in tests, `query`/`exec`/`transaction`, migrations)
├── controllers/    # Request/response handling (no business logic)
├── middleware/     # errorHandler.js, validate.js (Zod), rateLimit.js, auth.js (session cookie → req.user, requireAuth)
├── models/         # *.model.js (SQL: posts, comments, uploads), *.schema.js (Zod schemas), post.seed.js (demo data)
├── routes/         # Express route definitions (index.js mounts /api, media, SPA pages)
├── services/       # Business logic: posts, OG images, covers, logo/favicons, uploads, page rendering, link preview
├── utils/          # AppError, response helper, html/image/url/text helpers
└── app.js          # Express app setup (middleware, routes, error handler)
server.js           # Local entry point (seeds empty DB, starts HTTP server, graceful shutdown)
api/index.js        # Vercel entry point (migrations only, exports the Express app)
scripts/users.js    # CLI: add/passwd/role/remove/list users
web/                # Svelte SPA (pages/, components/, lib/api.js — API client)
tests/
├── integration/    # supertest, one file per endpoint group, real in-memory PGlite DB per file
├── unit/           # services/middleware/utils with mocked models and fetch
├── fixtures/       # minimal dist/index.html for page rendering tests
└── setup.js        # test env vars (in-memory PGlite, fixture dist)
fonts/              # Noto Sans (Cyrillic) used to render OG images
```

## Architecture & Coding Conventions

- **Separation of Concerns**: Keep `routes/` thin. `controllers/` should only parse requests and send responses. Put all business logic in `services/`. Only `models/` run SQL.
- **Async Handling**: Always use `async/await`. Rely on Express 5 native promise rejection handling so errors reach the global error middleware.
- **Error Handling**: Throw custom `AppError` instances (with `statusCode`, `message` and `code`) in services/controllers; let the centralized error middleware in `src/middleware/errorHandler.js` format the JSON response.
- **Validation**: Validate `req.body`, `req.query`, and `req.params` at the route level using `validate()` middleware with Zod schemas before hitting the controller. Validated data is in `req.validated` (Express 5 `req.query` is read-only).
- **Environment Variables**: Never access `process.env` directly inside services or controllers. Import validated config values from `src/config/env.js`.
- **Auth**: `users` table (roles `admin` | `user`, scrypt hashes), managed only from the console via `scripts/users.js` (`npm run users -- add <name> --role admin`). Stateless HMAC-signed HttpOnly cookie (`auth.service.js`, key from `SESSION_SECRET` or generated once into `app_secrets`); the user is re-read from the DB on every request. Reads and comments are public; every write route (posts, uploads) and `/api/preview` uses `requireAdmin`. In the SPA, admin-only pages render 404 for others and `/login` is reachable only by typing the URL.
- **OG tags are server-rendered**: messenger bots don't run JavaScript, so `page.service.js` injects `og:*` tags into `dist/index.html` per path. Image URLs carry `?v=<hash of updatedAt>` so messengers refetch after edits.

## API Response Format

Standardize all JSON responses:

- **Success**: `{ "status": "success", "data": { ... } }`
- **Error**: `{ "status": "error", "message": "Human-readable error", "code": "ERROR_CODE" }`
- **Validation errors** (`422 VALIDATION_ERROR`) additionally include `"details": { "field": "message" }` for form fields.

The frontend unwraps responses in one place: `web/src/lib/api.js`.

## Testing Rules

- Write integration tests for every new endpoint using `supertest`.
- Mock external third-party APIs (`fetch`) and database calls (`models/`) in unit tests.
- Ensure all tests pass (`npm test`) and lint is clean (`npm run lint`) before finishing a task.
