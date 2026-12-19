# Design decisions

## 1. Which speech-recognition option, and why

The three candidates, compared for *this* assignment:

| | **Web Speech API** (chosen) | Gemini Live API | Self-hosted open source (Whisper / Vosk) |
|---|---|---|---|
| Cost | Free | Free tier, quotas can change - check current limits | Free software, but you pay for the server |
| API key / secrets | None | Required (must be protected, usually via a backend or token service) | None |
| Real-time interim text | Built in (`interimResults`) | Yes, via a streaming session | Needs a streaming server (WebSocket) you build |
| Extra moving parts | None - runs in the browser | Audio capture + PCM encoding + streaming session | A GPU/CPU model server to deploy and keep warm |
| Hindi / English | `hi-IN`, `en-IN` | Multilingual | Multilingual (Whisper) |
| Hinglish (mixed) | Approximate (see below) | Generally handles code-switching better | Whisper handles it reasonably |
| Browser support | Chrome, Edge, Safari | Any browser | Any browser |
| Privacy | Audio goes to the browser vendor's service | Audio goes to Google's API | Audio stays on your server |

**Decision:** Web Speech API. It is the only option that gives true real-time text with **zero
infrastructure, zero keys and zero cost**, which matters for a deployment on free tiers
(Vercel + Render + Railway). The backend stays a clean CRUD service because audio never reaches it.

**Honest limitations**

- Chrome / Edge / Safari only; Firefox does not implement it. The UI detects this and still lets the
  user type and save text.
- Audio is processed by the browser vendor (Google in Chrome), so it needs internet and is not private.
- There is no true code-switching. *Hinglish* mode uses the `en-IN` engine, which writes Hindi words in
  Roman script (accuracy varies). *Hindi* mode uses `hi-IN` and returns Devanagari.
- Chrome ends continuous sessions after silence; the hook restarts them automatically.

**Trade-off against the assignment brief:** the brief prefers a *self-deployed open-source* speech service.
The Web Speech API is browser-provided rather than self-hosted. It was chosen to get real-time text with no
infrastructure or API keys on free hosting tiers. A self-hosted streaming engine (faster-whisper or Vosk) is
the planned upgrade path, described in section 5.

## 2. Stack and architecture decisions

| Decision | Reason |
|---|---|
| Layered architecture (controller → service → repository) | Single responsibility, easy to test and explain |
| DTOs as Java `record`s + a mapper | Entities never leak into the API; immutable, no boilerplate |
| Custom `PageResponse` instead of returning Spring's `Page` | JSON shape of `PageImpl` is not a stable contract |
| Bean Validation on the request DTO + a global `@RestControllerAdvice` | Validation rules live in one place; every error has one JSON shape |
| Specifications for search | Search and language filter combine without a query per combination |
| LIKE wildcards (`%`, `_`) escaped | A user typing `100%` must not match everything |
| `sortBy` whitelist | Prevents sorting on arbitrary columns |
| Secondary sort on `id` | Stable pagination when timestamps tie |
| Timestamps stored as UTC `Instant` | No daylight-saving ambiguity; the browser formats in local time |
| `spring.jpa.open-in-view=false` | No lazy loading leaking into the web layer; releases DB connections sooner |
| `utf8mb4` everywhere (column, JDBC URL) | Hindi text round-trips correctly |
| Environment variables for every environment-specific value | One build runs locally, on Render and anywhere else |
| Docker + multi-stage build on Render | Reproducible build; small runtime image; non-root user; capped heap for 512 MB |
| Axios instance + response interceptor | One place for base URL, timeout and friendly error messages |
| Debounced search + `AbortController` | Fewer requests and no out-of-order responses overwriting newer ones |
| Warm-up ping on page load | Wakes a sleeping Render instance while the user is still reading the page |
| Client-side language detector | Instant, offline; the user can correct the label in the edit dialog |

## 3. Scalability improvements for future versions

1. **Authentication and ownership:** Spring Security + JWT (or OAuth), `user_id` foreign key, per-user queries.
2. **Search at scale:** `LIKE '%term%'` cannot use a B-tree index. Move to a MySQL `FULLTEXT` index, then to
   OpenSearch / Elasticsearch once the data is large.
3. **Pagination at scale:** switch from offset to keyset (seek) pagination for deep pages.
4. **Schema migrations:** replace `ddl-auto=update` with Flyway or Liquibase.
5. **Caching and rate limiting:** Redis for hot reads; Bucket4j (or a gateway) for per-IP / per-user limits.
6. **Horizontal scaling:** the API is stateless, so run several instances behind a load balancer; add a
   read replica for the history queries.
7. **Concurrency:** add `@Version` for optimistic locking so two edits cannot silently overwrite each other.
8. **Observability:** structured logs with a request id, Micrometer metrics, tracing, uptime alerts.
9. **Server-side streaming STT:** WebSocket endpoint that forwards audio to a speech engine (section 5).
10. **CI/CD:** GitHub Actions running `mvn test`, `npm test`, `npm run build` on every pull request.

## 4. Challenges and how the code handles them

| Challenge | Solution |
|---|---|
| Browsers end continuous recognition after silence, so recordings stop on their own | `onend` restarts the session while the user has not pressed Stop, with a guard that gives up after repeated instant failures instead of looping forever |
| Words still "interim" when the user presses Stop would be lost | `onend` commits any pending interim text to the transcript before stopping |
| Permission denied / no mic / network error are all different failures | Mapped to specific, readable messages; fatal errors stop auto-restart |
| Hindi text corrupting in MySQL or in Windows Notepad | `utf8mb4` column + `characterEncoding` / `connectionCollation` in the JDBC URL; BOM added to downloaded `.txt` files |
| Typing in the search box fires a request per keystroke and responses can arrive out of order | 400 ms debounce plus cancelling the previous request with `AbortController` |
| Free-tier backend sleeps and the first request times out | Warm-up ping on load, generous Axios timeout, friendly "server is waking up" message |
| CORS differs between local, preview and production | Allowed origins come from the `CORS_ALLOWED_ORIGINS` environment variable |
| Search input containing `%` or `_` behaving like SQL wildcards | Escaped before building the LIKE pattern (covered by a test) |
| Deleting the last row on page 3 leaves an empty page | Dashboard steps back one page after such a delete |

## 5. Future enhancements

- **Self-hosted streaming STT:** a small Python service (faster-whisper, or Vosk for lighter CPU use) behind a
  WebSocket. The browser sends 16 kHz audio chunks via `MediaRecorder` / `AudioWorklet`; the service returns
  partial and final text. The React side only needs another implementation of the `useSpeechRecognition`
  interface, and the REST API and database stay unchanged.
- Speaker labels and per-word timestamps; export to `.srt` / `.docx` / PDF.
- Text-to-speech playback of saved transcripts (the brief mentions TTS as optional; the browser's
  `speechSynthesis` API needs no server).
- Tags / folders, bulk delete, and a "download all" export.
- Offline-first PWA with a local queue that syncs when the connection returns.
- AI summaries and action-item extraction of long transcripts.
- Real-time translation between Hindi and English.
