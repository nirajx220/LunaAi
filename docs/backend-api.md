# Luna Backend API

## Authentication

Register and login return a bearer token. Send it as `Authorization: Bearer <token>`.

- `POST /api/auth/register` — `{ email, password, displayName }`
- `POST /api/auth/login` — `{ email, password }`
- `POST /api/auth/logout`
- `GET /api/auth/me`

Authentication is optional for local development and mandatory when `NODE_ENV=production`. Settings always require an authenticated user.

## Resources

- `GET /api/health` and `GET /api/ready`
- `POST /api/ai/chat` and `POST /api/ai/chat/stream`
- `GET|DELETE /api/ai/memory`
- `DELETE /api/ai/memory/:sessionId`
- `GET|POST /api/ai/memories`
- `GET /api/ai/prompt-history`
- `POST /api/agent/run`
- `GET /api/agent/tools`
- `GET|DELETE /api/agent/memory`
- `GET /api/settings`
- `PUT|DELETE /api/settings/:key`
- `GET /api/features`
- `POST /api/features/file-analysis`
- `POST /api/features/code-assistant`
- `POST /api/features/desktop-search`
- `POST /api/features/pdf-qa`
- `POST /api/features/screenshot-understanding`
- `POST /api/features/clipboard-memory`
- `POST /api/features/local-rag`
- `POST /api/features/calendar-draft`
- `POST /api/features/gmail-draft`

The local screenshot endpoint validates the captured image and reports its properties. Semantic visual interpretation requires connecting a multimodal model. Calendar and Gmail endpoints intentionally return user-reviewable compose URLs; they do not write to Google accounts without an OAuth connector.

## Production behavior

The server validates environment values at boot, binds to `127.0.0.1` by default, limits JSON bodies, sends security headers, applies global and authentication-specific rate limits, emits structured JSON logs with request IDs, and returns uniform error envelopes. SIGINT and SIGTERM stop accepting traffic and close SQLite cleanly.

Use `TRUST_PROXY=true` only behind a trusted reverse proxy. Populate `ALLOWED_ORIGINS` explicitly for browser-hosted clients. SQLite runs with foreign keys and WAL enabled; back up the database together with its WAL during live operation, or use SQLite's backup facility.
