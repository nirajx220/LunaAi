# Luna

Luna is a local-first desktop AI assistant built with Electron, React, Express, SQLite, and Python helpers. It combines a desktop interface, conversational memory, local retrieval, document analysis, voice controls, native operating-system tools, and a permission-aware multi-agent runtime in one application.

The project currently runs with a deterministic local assistant implementation and does not require a cloud AI key. Its model-facing boundaries are intentionally modular so a local LLM or hosted provider can be connected later without moving desktop permissions into the renderer.

## What Luna does

- Provides regular and streaming AI chat.
- Stores conversations, messages, prompt history, durable memories, and user settings.
- Retrieves relevant project documentation and previous memories with local embeddings.
- Plans and executes multi-step agent tasks with explicit tool permissions.
- Reads, searches, and analyzes files inside the Luna workspace.
- Extracts PDF text and ranks relevant passages for local PDF question answering.
- Performs lightweight static code analysis and finds task-relevant code passages.
- Captures the screen or camera after an operating-system permission prompt.
- Supports speech synthesis and browser-provided speech recognition.
- Reads and writes clipboard text and can save clipboard content as durable memory.
- Opens validated browser searches and web URLs.
- Creates reviewable Gmail and Google Calendar drafts.
- Launches a small allowlist of desktop applications for safe automation.
- Provides authentication, expiring sessions, settings, rate limits, caching, structured logs, and consistent API errors.

## Capability status

| Capability | Current behavior |
| --- | --- |
| Chat | Local response pipeline with normal and streamed HTTP endpoints |
| Voice | Speech synthesis and recognition in the Electron renderer |
| Screenshot understanding | Screen capture plus local format, size, and dimension inspection |
| File analysis | Text/code analysis restricted to the repository workspace |
| Code assistant | Static metrics, TODO detection, and relevant-passage ranking |
| Desktop search | Recursive source-tree filename search with ignored vendor/build folders |
| Calendar | Opens a prefilled Google Calendar draft for user review |
| Gmail | Opens a prefilled Gmail compose draft for user review |
| Browser control | Validated HTTP(S) open and search actions |
| Clipboard memory | Explicitly saves clipboard text into the memory database |
| Local RAG | Deterministic local embeddings over memories and project documentation |
| PDF QA | Local extraction and ranked passage answers; `pypdf` is used when available |
| Multi-agent workflow | Planner → executor → tools → reflection → memory |

Screenshot capture is functional, but semantic visual interpretation requires a connected multimodal model. Luna reports that limitation instead of inventing image contents. Gmail and Calendar currently produce user-reviewable drafts; they do not silently modify Google accounts or require OAuth credentials.

## Architecture

```mermaid
flowchart LR
    UI[React renderer] -->|REST / streaming| API[Express API]
    UI -->|narrow contextBridge API| PRELOAD[Electron preload]
    PRELOAD -->|IPC| MAIN[Electron main process]
    MAIN --> OS[Clipboard / windows / native APIs]

    API --> AUTH[Authentication and sessions]
    API --> AI[Chat and feature services]
    API --> AGENT[Agent runtime]
    API --> DB[(SQLite)]

    AGENT --> PLAN[Planner]
    PLAN --> EXEC[Executor]
    EXEC --> TOOLS[Tool registry]
    TOOLS --> REFLECT[Reflection]
    REFLECT --> MEMORY[Agent memory]

    AI --> PY[Python extraction and embedding workers]
    AI --> DB
```

### Electron security boundary

The renderer is treated like an untrusted web page:

- `nodeIntegration` is disabled.
- `contextIsolation` is enabled.
- Native operations live in the main process.
- `preload.js` exposes only named methods rather than the complete Electron IPC object.
- Backend filesystem operations are confined to the repository workspace.
- Side-effecting agent tools support dry runs and explicit confirmation policies.

### Request flow

1. React sends a request through the frontend API service.
2. Express applies security headers, JSON limits, authentication, request logging, and rate limiting.
3. A route validates and delegates the operation to a service.
4. Services use SQLite, local retrieval, Python helpers, or the agent runtime.
5. Errors return a consistent JSON envelope containing a request ID.
6. Structured JSON logs record method, path, status, duration, and authenticated user ID.

## Technology

- Electron 43
- React 19 with TypeScript/TSX entry files
- Vite 8
- Express 5
- SQLite via `sqlite3`
- Tailwind CSS 4
- Node's built-in cryptography and test runner
- Python helpers for deterministic embeddings and PDF/document extraction

## Getting started

### Requirements

- Node.js compatible with Electron 43 and Vite 8
- npm
- Python 3 is recommended for PDF extraction and embedding workers
- `pypdf` is optional; the PDF worker has a basic fallback extractor

### Install and run

```bash
npm install
npm run dev
```

The development command starts:

- Vite on `http://localhost:5173`
- Express on `http://127.0.0.1:3001`
- Electron after the renderer becomes available

Individual processes can also be started separately:

```bash
npm run dev:frontend
npm run dev:backend
npm run dev:desktop
```

### Environment configuration

Copy `.env.example` to `.env` and adjust values for the target environment. Environment loading must be supplied by the process manager or shell; the project does not currently include `dotenv`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Selects development, test, or production behavior |
| `HOST` | `127.0.0.1` | Backend bind address |
| `PORT` | `3001` | Backend port; `0` selects a random port in tests |
| `AUTH_REQUIRED` | Production-dependent | Requires bearer authentication for AI and agent APIs |
| `DATABASE_PATH` | `backend/data/luna.sqlite3` | SQLite database location |
| `SESSION_TTL_MS` | `604800000` | Authentication session lifetime |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate-limit window duration |
| `RATE_LIMIT_MAX` | `120` | General requests allowed per window and IP |
| `AUTH_RATE_LIMIT_MAX` | `10` | Authentication attempts allowed per window and IP |
| `CACHE_TTL_MS` | `30000` | In-memory cache lifetime |
| `MAX_BODY_BYTES` | `1mb` | Maximum JSON request size |
| `TRUST_PROXY` | `false` | Trust one reverse-proxy hop when explicitly enabled |
| `ALLOWED_ORIGINS` | Empty | Comma-separated browser origins allowed by CORS |
| `LUNA_AI_MODEL` | `luna-local` | Model label recorded with responses and prompt history |
| `LUNA_AI_MAX_CONTEXT_TURNS` | `12` | Maximum submitted conversation turns retained in a prompt |
| `PYTHON_EXECUTABLE` | Auto-detected | Preferred Python interpreter path |

Production mode refuses to start if authentication is disabled.

## Main screens

- **Home** shows runtime and assistant profile information.
- **AI Chat** provides normal and streaming chat with retrieved context.
- **Agent System** previews or runs permission-scoped agent plans.
- **AI Features** exposes document, code, PDF, screenshot, search, and clipboard-memory examples.
- **Memory** displays stored conversation sessions.
- **Voice** provides speech synthesis and microphone recognition.
- **Settings** manages the local assistant profile.

## Agent system

The agent runtime is deliberately small and inspectable:

1. **Planner** classifies the goal and produces typed steps.
2. **Executor** validates each step against the tool registry.
3. **Policy** handles dry runs, confirmation requirements, tool permissions, and stop-on-error behavior.
4. **Tools** execute filesystem, clipboard, browser, calendar, email, voice, vision, memory, and automation actions.
5. **Reflection** records completed, pending, and failed work with improvement suggestions.
6. **Memory** persists bounded run history and notes.

Filesystem paths are resolved against the Luna workspace. Browser URLs are restricted to HTTP and HTTPS. Desktop application automation is restricted to an allowlist.

## Data and memory

SQLite runs with foreign keys and WAL mode enabled. The relational model contains:

- `users`
- `auth_sessions`
- `conversations`
- `messages`
- `prompt_history`
- `memories`
- `user_settings`

Authenticated data is scoped to `user:<uuid>`. Local development uses the isolated `local` owner scope. Passwords are hashed with scrypt, bearer tokens are stored only as SHA-256 hashes, and deleting a user cascades to owned records.

See [Database design](docs/database-design.md) for the ER diagram, relationships, indexes, and storage decisions.

## REST API

Important endpoint groups:

- `/api/health` and `/api/ready`
- `/api/auth/*`
- `/api/ai/*`
- `/api/agent/*`
- `/api/features/*`
- `/api/settings/*`

Authentication uses:

```http
Authorization: Bearer <session-token>
```

See [Backend API](docs/backend-api.md) for the complete endpoint list and production behavior.

## Project structure

```text
Luna/
├── frontend/
│   ├── index.html
│   └── src/
│       ├── App.tsx
│       ├── main.tsx
│       ├── components/
│       ├── pages/
│       ├── services/api.ts
│       ├── styles/
│       └── types.ts
├── desktop/
│   ├── main.js
│   ├── preload.js
│   └── ipc.js
├── backend/
│   ├── agents/
│   │   ├── planner/
│   │   ├── executor/
│   │   ├── tools/
│   │   ├── reflection/
│   │   └── memory/
│   ├── core/
│   ├── database/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   ├── python/
│   ├── lib/
│   ├── config.js
│   └── server.js
├── docs/
├── assets/
├── .env.example
└── package.json
```

## Testing and building

```bash
npm run test:agent
npm run test:backend
npm run build:frontend
```

The backend test suite covers:

- Agent capability classification
- Tool permissions and dry-run behavior
- Filesystem traversal protection
- Vision client-action handoff
- Database tables and indexes
- Registration, login, hashed sessions, and logout
- User ownership isolation
- Settings, conversations, prompt history, and memories
- Local file, code, search, and image analyzers

## Production notes

- Run with `NODE_ENV=production` and authentication enabled.
- Set `ALLOWED_ORIGINS` explicitly if a browser-hosted client accesses the API.
- Enable `TRUST_PROXY` only behind a trusted reverse proxy.
- Keep the backend bound to loopback unless remote access is intentional and protected.
- Back up SQLite using its backup mechanism or include the database and WAL consistently.
- Termination signals trigger graceful HTTP shutdown and database closure.
- Rate limiting and caching are currently process-local; use shared infrastructure if multiple backend instances are introduced.
- Package the Electron application before distribution; the repository currently provides the frontend build but no installer/publisher configuration.

## Current limitations

- The local chat response generator is deterministic rather than a full language model.
- Semantic screenshot understanding requires a multimodal provider.
- Gmail and Calendar use compose links rather than OAuth write access.
- Browser control opens validated URLs and searches; it is not a general DOM automation engine.
- Speech recognition availability depends on Chromium and the operating system.
- PDF extraction quality depends on whether the document contains extractable text; scanned PDFs require OCR, which is not currently included.
- The in-memory cache and rate limiter reset when the backend restarts.

These boundaries are intentional: the current repository provides a secure local foundation on which provider integrations, OCR, OAuth connectors, packaging, and richer automation can be added without rewriting the application architecture.
