# Project Overview
A RESTful API built with Node.js and Express.

## Tech Stack
- **Runtime**: Node.js (v20+)
- **Framework**: Express.js
- **Language**: JavaScript (ES Modules) / TypeScript *(adjust as needed)*
- **Validation**: Zod / Joi
- **Testing**: Vitest / Jest + Supertest

## Common Commands
- `npm run dev` — Start development server with hot-reload (`nodemon` or `tsx watch`)
- `npm start` — Start production server
- `npm test` — Run unit and integration test suites
- `npm run lint` — Run ESLint and Prettier checks

## Project Structure
```text
src/
├── config/         # Environment variables, DB connections, app settings
├── controllers/    # Request/response handling (no business logic)
├── middleware/     # Auth, error handling, request validation, rate limiting
├── models/         # Database schemas / data models
├── routes/         # Express route definitions
├── services/       # Core business logic and external API integrations
├── utils/          # Reusable helper functions and custom error classes
└── app.js          # Express app setup (middleware, routes, error handler)
server.js           # Entry point (starts HTTP server, handles graceful shutdown)
```

## Architecture & Coding Conventions
- **Separation of Concerns**: Keep `routes/` thin. `controllers/` should only parse requests and send responses. Put all business logic in `services/`.
- **Async Handling**: Always use `async/await`. Wrap async route handlers or rely on Express 5 native promise rejection handling so errors reach the global error middleware.
- **Error Handling**: Throw custom `AppError` instances (with `statusCode` and `message`) in services/controllers; let the centralized error middleware in `src/middleware/errorHandler.js` format the JSON response.
- **Validation**: Validate `req.body`, `req.query`, and `req.params` at the route level using validation middleware before hitting the controller.
- **Environment Variables**: Never access `process.env` directly inside services or controllers. Import validated config values from `src/config/env.js`.

## API Response Format
Standardize all JSON responses:
- **Success**: `{ "status": "success", "data": { ... } }`
- **Error**: `{ "status": "error", "message": "Human-readable error", "code": "ERROR_CODE" }`

## Testing Rules
- Write integration tests for every new endpoint using `supertest`.
- Mock external third-party APIs and database calls in unit tests.
- Ensure all tests pass (`npm test`) before finishing a task.
