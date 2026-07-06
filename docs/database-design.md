# Luna Database Design

SQLite is the local source of truth. Authentication, user preferences, conversations, messages, prompt history, and durable memories use relational tables. Large binary assets should remain on disk or object storage, with only their metadata and path stored in SQLite.

```mermaid
erDiagram
    USERS ||--o{ AUTH_SESSIONS : owns
    USERS ||--o{ CONVERSATIONS : owns
    USERS ||--o{ PROMPT_HISTORY : creates
    USERS ||--o{ MEMORIES : owns
    USERS ||--o{ USER_SETTINGS : configures
    CONVERSATIONS ||--o{ MESSAGES : contains
    CONVERSATIONS o|--o{ PROMPT_HISTORY : generates

    USERS { text id PK text email UK text password_hash text display_name }
    AUTH_SESSIONS { text id PK text user_id FK text token_hash UK text expires_at }
    CONVERSATIONS { text id PK text owner_user_id FK text owner_scope text session_key text title }
    MESSAGES { text id PK text conversation_id FK text role text content text created_at }
    PROMPT_HISTORY { text id PK text conversation_id FK text owner_user_id FK text prompt text response text model }
    MEMORIES { text id PK text owner_user_id FK text kind text content real importance }
    USER_SETTINGS { text user_id PK_FK text setting_key PK text value_json text updated_at }
```

## Ownership

`owner_user_id` establishes the foreign-key relationship for authenticated records. `owner_scope` is the query boundary and is either `user:<uuid>` or `local`; this permits an offline desktop profile without manufacturing a fake user.

## Storage choices

- `conversations` stores thread-level metadata.
- `messages` is append-oriented and cascades when its conversation is deleted.
- `prompt_history` is an audit/productivity view of prompt-response pairs. Its conversation link becomes null if the conversation is removed.
- `memories` stores curated facts independently of transient messages. `kind`, `source`, and `importance` support retrieval policy.
- `user_settings` uses one JSON value per namespaced key, allowing independent updates without a growing wide table.
- `auth_sessions` stores token hashes, never bearer tokens.

## Indexes

- `auth_sessions(token_hash)` is unique for authentication lookup.
- `auth_sessions(user_id)` and `auth_sessions(expires_at)` support revocation and cleanup.
- `conversations(owner_scope, updated_at DESC)` supports recent-thread lists.
- `messages(conversation_id, created_at)` supports ordered transcript loading.
- `prompt_history(owner_scope, created_at DESC)` supports history browsing.
- `prompt_history(conversation_id)` supports conversation drill-down.
- `memories(owner_scope, kind, updated_at DESC)` supports scoped retrieval.

Foreign-key enforcement and WAL mode are enabled at database initialization.
