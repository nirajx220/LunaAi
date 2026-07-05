# Luna

Electron + Vite + Express scaffold.

## Run

```bash
npm install
npm run dev
```

## AI Integration

Luna now includes a local AI foundation with prompt engineering, streaming, memory, and retrieval.

The default provider is `local`, so the project works without any external API key.

To add a real model later, create a `.env` file in the repo root based on `.env.example` and update the provider settings there.

Minimum values to add later:

- `LUNA_AI_PROVIDER`
- `LUNA_AI_API_KEY`
- `LUNA_AI_BASE_URL`
- `LUNA_AI_MODEL`

The backend chat routes live under `/api/ai/chat` and `/api/ai/chat/stream`, and the frontend proxy forwards `/api` to the local backend during development.

## Structure

- frontend/
  - index.html
  - vite.config.js
  - src/
    - App.jsx
    - main.jsx
    - components/
      - pages/
      - hooks/
      - context/
      - services/
      - styles/
- backend/
  - server.js
  - controllers/
  - routes/
  - middleware/
  - services/
  - models/
- desktop/
  - main.js
  - preload.js
  - ipc/
  - database/
    - sqlite/
  - memory/
  - agents/
    - planner/
    - executor/
    - tools/
  - rag/
    - embeddings/
  - prompts/
- assets/
- docs/
