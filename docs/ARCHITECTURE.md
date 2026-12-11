# Architecture

All diagrams are [Mermaid](https://mermaid.js.org/) and render automatically on GitHub.

## 1. System architecture

```mermaid
flowchart LR
    User([User + microphone])

    subgraph Browser["Browser (Chrome / Edge / Safari)"]
        UI["React UI<br/>SpeechRecognition · Dashboard · Search"]
        Hook["useSpeechRecognition hook"]
        WSA["Web Speech API"]
        UI --> Hook --> WSA
    end

    Vercel[("Vercel CDN<br/>static React build")]
    SpeechSvc[("Browser vendor's<br/>speech service")]

    subgraph Render["Render (Docker web service)"]
        API["Spring Boot REST API<br/>Controller → Service → Repository"]
    end

    DB[("MySQL<br/>Railway")]

    User -- speaks --> WSA
    WSA -. audio stream / interim + final text .-> SpeechSvc
    Vercel -- serves --> UI
    UI -- "HTTPS + JSON (Axios)" --> API
    API -- "JDBC / Hibernate" --> DB
```

Key point: audio never touches our backend. The browser streams it to the speech service and hands us
text; only the **text** is sent to the API and stored.

## 2. Backend layers

```mermaid
flowchart TB
    C["Controller<br/>HTTP, validation, status codes"]
    S["Service<br/>business rules, transactions"]
    R["Repository<br/>Spring Data JPA + Specifications"]
    M["Mapper<br/>Entity ⇄ DTO"]
    E["Entity<br/>Transcription"]
    X["GlobalExceptionHandler<br/>uniform ApiError JSON"]

    C --> S --> R --> E
    S --> M
    C -. exceptions .-> X
    S -. exceptions .-> X
```

Rules: controllers never touch repositories; entities never leave the service layer (DTOs only).

## 3. Database design (ER diagram)

```mermaid
erDiagram
    TRANSCRIPTIONS {
        bigint id PK "auto increment"
        text content "NOT NULL, utf8mb4"
        varchar language "en, hi or hinglish"
        int word_count "NOT NULL"
        int duration_seconds "nullable"
        datetime created_at "UTC, indexed"
        datetime updated_at "UTC"
    }
```

Single table by design - the assignment has no users. The natural extension (see
[DESIGN_DECISIONS.md](DESIGN_DECISIONS.md)) is a `USERS` table with a one-to-many relation:

```mermaid
erDiagram
    USERS ||--o{ TRANSCRIPTIONS : owns
    USERS {
        bigint id PK
        varchar email UK
        varchar password_hash
    }
    TRANSCRIPTIONS {
        bigint id PK
        bigint user_id FK
        text content
    }
```

DDL: [`database/schema.sql`](../database/schema.sql).

## 4. API flow

```mermaid
flowchart TD
    Req["HTTP request<br/>e.g. POST /api/transcriptions"] --> CORS{"CORS origin<br/>allowed?"}
    CORS -- no --> Block["Browser blocks response"]
    CORS -- yes --> Parse{"Valid JSON?"}
    Parse -- no --> E400a["400 Malformed JSON request body"]
    Parse -- yes --> Valid{"Bean validation<br/>@NotBlank @Size @Pattern"}
    Valid -- fails --> E400b["400 Validation failed + fieldErrors"]
    Valid -- passes --> Svc["Service<br/>trim text, count words, save"]
    Svc --> Found{"Row exists?<br/>(GET / PUT / DELETE by id)"}
    Found -- no --> E404["404 Not found"]
    Found -- yes --> DB[("MySQL")]
    DB --> Map["Mapper → DTO"]
    Map --> Ok["200 / 201 / 204 + JSON"]
    Svc -. unexpected error .-> E500["500 generic message<br/>(details only in logs)"]
```

## 5. Sequence diagram - speak, transcribe, save

```mermaid
sequenceDiagram
    actor U as User
    participant R as React UI
    participant W as Web Speech API
    participant A as Axios client
    participant C as Controller
    participant S as Service
    participant P as Repository
    participant D as MySQL

    U->>R: Tap microphone
    R->>W: start() lang = en-IN / hi-IN
    W-->>U: Browser asks microphone permission
    loop while the user speaks
        W-->>R: onresult (interim text)
        R-->>U: Show greyed live text
        W-->>R: onresult (final text)
        R-->>U: Append to transcript
    end
    U->>R: Tap stop
    R->>W: stop()
    W-->>R: last result + onend
    R->>R: detectLanguage(text)
    U->>R: Save
    R->>A: POST /api/transcriptions {text, language, durationSeconds}
    A->>C: HTTPS request
    C->>C: @Valid request body
    C->>S: create(request)
    S->>P: save(entity)
    P->>D: INSERT
    D-->>P: id, timestamps
    P-->>S: entity
    S-->>C: TranscriptionResponse
    C-->>A: 201 Created + Location header
    A-->>R: saved record
    R-->>U: Toast "Transcription saved" + dashboard refresh
```

## 6. REST API

| Method | Path | Description | Success | Errors |
|--------|------|-------------|---------|--------|
| POST | `/api/transcriptions` | Create | `201` + `Location` | `400` |
| GET | `/api/transcriptions` | List (paginated, searchable) | `200` | `400` |
| GET | `/api/transcriptions/{id}` | Get one | `200` | `404` |
| PUT | `/api/transcriptions/{id}` | Update text / language | `200` | `400`, `404` |
| DELETE | `/api/transcriptions/{id}` | Delete | `204` | `404` |
| GET | `/actuator/health` | Health check (Render) | `200` | - |

**List query parameters:** `page` (0-based, default 0), `size` (1-100, default 10), `search`
(case-insensitive "contains"), `language` (`en` / `hi` / `hinglish`), `sortBy`
(`createdAt` / `updatedAt` / `wordCount`, default `createdAt`), `direction` (`asc` / `desc`, default `desc`).

**Request body (POST / PUT):**

```json
{ "text": "mujhe kal meeting attend karni hai", "language": "hinglish", "durationSeconds": 4 }
```

**Response:**

```json
{
  "id": 12,
  "text": "mujhe kal meeting attend karni hai",
  "language": "hinglish",
  "wordCount": 6,
  "durationSeconds": 4,
  "createdAt": "2026-12-09T08:23:45.123456Z",
  "updatedAt": "2026-12-09T08:23:45.123456Z"
}
```

**Error body (every failure):**

```json
{
  "timestamp": "2026-12-09T08:24:01.532Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "path": "/api/transcriptions",
  "fieldErrors": { "text": "Transcription text must not be blank" }
}
```
