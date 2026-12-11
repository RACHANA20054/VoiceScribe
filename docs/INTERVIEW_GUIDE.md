# Interview guide

Short, honest answers you can adapt. Read the code first so every answer is in your own words; interviewers
can tell when a candidate is reciting. Where the project has a limitation, say so - it reads as maturity.

---

### Architecture and speech recognition

**Q1. Walk me through the architecture.**
React (Vercel) captures speech with the browser's Web Speech API and shows interim text live. When the user
saves, Axios sends the *text* to a Spring Boot REST API (Render), which validates it and stores it in MySQL
(Railway). The backend is layered: controller → service → repository, with DTOs at the boundary and one global
exception handler. Audio never reaches my server.

**Q2. Why the Web Speech API instead of Gemini Live or a self-hosted model?**
It is free, needs no key or infrastructure, and streams interim results, which is exactly "real-time while
speaking". For a free-tier deployment that is the lowest-risk option. The trade-offs are browser support
(Chrome / Edge / Safari), privacy (audio goes to the browser vendor) and weaker Hinglish handling. I know the
brief prefers self-hosted open source, so my upgrade path is a WebSocket service running faster-whisper or Vosk.

**Q3. How does the real-time display work?**
With `continuous = true` and `interimResults = true`, `onresult` fires repeatedly. Results flagged `isFinal` are
appended to the transcript; the rest are shown greyed as "interim" and replaced on the next event. On stop, any
leftover interim text is committed so nothing is lost.

**Q4. How did you support Hinglish?**
The Web Speech API has no true code-switching. English mode and Hinglish mode use `en-IN` (Hindi words come out
in Roman script); Hindi mode uses `hi-IN` (Devanagari). I'd be upfront that accuracy on mixed speech varies; a
model like Whisper handles it better.

**Q5. How does language detection work, and what are its limits?**
It is a heuristic: count Devanagari vs Latin characters; Devanagari with a meaningful share of Latin letters is
Hinglish; pure Latin text is Hinglish if it contains enough common romanised-Hindi words (`hai`, `kya`, `nahi`…).
It is instant and offline but not ML, so short or ambiguous sentences can be mislabelled - the user can correct
it in the edit dialog. It has unit tests.

**Q6. What happens when the browser stops listening by itself?**
Chrome ends continuous sessions after silence. In `onend` I restart recognition unless the user pressed Stop,
and give up after several instant restarts so a failing service cannot cause an endless loop.

### Backend

**Q7. Why DTOs instead of exposing the entity?**
To decouple the API contract from the database model: no accidental exposure of fields, no lazy-loading
surprises, and the table can change without breaking clients. Records make DTOs immutable and concise.

**Q8. How is validation done?**
Bean Validation annotations on the request DTO (`@NotBlank`, `@Size`, `@Pattern`) plus `@Valid` in the
controller. Failures become a `400` with a `fieldErrors` map via `@RestControllerAdvice`. The frontend validates
too for fast feedback, but the server is the source of truth.

**Q9. Why a global exception handler?**
One place maps exceptions to status codes and a consistent `ApiError` body. Controllers stay free of try/catch,
and unexpected errors log details but return a generic message so internals do not leak.

**Q10. How is search implemented?**
A JPA `Specification` builds a case-insensitive `LIKE`, optionally combined with a language filter. Wildcards the
user types (`%`, `_`) are escaped. Honest limitation: `%term%` cannot use an index, so at scale I would add a
MySQL FULLTEXT index and later Elasticsearch / OpenSearch.

**Q11. Offset pagination or keyset?**
Offset (Spring Data `Pageable`) - simple, supports page numbers. It slows on very deep pages; keyset pagination
would fix that. I also add `id` as a secondary sort so pages are stable when timestamps tie, and cap `size` at 100.

**Q12. PUT or PATCH for update?**
PUT with the full editable fields (text, language). `durationSeconds` is optional and left unchanged when
omitted, because it describes the recording, not the edit.

**Q13. Why store timestamps as UTC `Instant`?**
It avoids time-zone and daylight-saving bugs. The API returns ISO-8601 with `Z`, and the browser formats it in
the viewer's local time zone.

**Q14. `ddl-auto=update` in production?**
Fine for a demo, not for production: I would switch to Flyway/Liquibase migrations with `ddl-auto=validate`.
`database/schema.sql` is the reviewed DDL for exactly that.

**Q15. How are transactions handled?**
The service is `@Transactional(readOnly = true)` by default, with write methods overriding it. `update` relies on
Hibernate dirty checking, and `@PreUpdate` refreshes `updatedAt`.

**Q16. Why `open-in-view=false`?**
It stops the persistence context staying open through view rendering, which hides N+1 and lazy-loading problems
and holds DB connections longer than needed.

**Q17. What is CORS and how is it configured?**
Browsers block a page on one origin from reading responses from another unless the server allows it. I allow
only the configured frontend origins (from `CORS_ALLOWED_ORIGINS`) for `/api/**`. Vercel preview URLs differ per
deployment, so they must be added explicitly or matched with `allowedOriginPatterns`.

**Q18. How would you handle two users editing the same record?**
Add a `@Version` column for optimistic locking and return `409 Conflict` on a stale update.

### Frontend

**Q19. Why a custom hook for speech recognition?**
It isolates the imperative, event-driven browser API behind a declarative interface (`start`, `stop`, `status`,
`finalText`, `interimText`). Components stay simple and a different engine could be swapped in later.

**Q20. How do you avoid wasted or out-of-order search requests?**
Debounce the input (400 ms) and cancel the previous request with `AbortController` in the effect cleanup, so a
slow older response can never overwrite a newer one.

**Q21. How is XSS prevented?**
React escapes text by default and I never use `dangerouslySetInnerHTML`. Search highlighting splits the string
and wraps matches in `<mark>` elements instead of injecting HTML.

**Q22. How did you implement dark mode?**
CSS variables swapped by a `data-theme` attribute on `<html>`, initialised from `localStorage` or
`prefers-color-scheme`, so there is no per-component theming logic.

### Deployment, security, testing

**Q23. How is it deployed?**
Frontend on Vercel (Vite build, SPA rewrite in `vercel.json`); backend on Render from a multi-stage Dockerfile
with a health check at `/actuator/health`; MySQL on Railway reached through its public TCP proxy. All
configuration is environment variables.

**Q24. What security is missing?**
There is no authentication, so every visitor shares the same history. Next steps: Spring Security + JWT, a
`user_id` on each row, rate limiting and HTTPS-only cookies/headers. Secrets are never committed.

**Q25. How is it tested?**
Backend: MockMvc integration tests against in-memory H2 covering CRUD, validation errors, 404s, search,
wildcard escaping and pagination. Frontend: Vitest unit tests for the language detector. With more time I'd add
React Testing Library tests with a mocked `SpeechRecognition`, and Testcontainers to run the backend tests
against real MySQL.

### Scaling and reflection

**Q26. How would you scale this to 100k users?**
Stateless API behind a load balancer, read replica for history, Redis caching, FULLTEXT/Elasticsearch for search,
keyset pagination, rate limiting, and queue-based processing if server-side transcription is added.

**Q27. How would you add self-hosted speech-to-text?**
A Python service with faster-whisper behind a WebSocket; the browser streams 16 kHz audio chunks and receives
partial and final text. Only the speech hook changes; the REST API and database are untouched. The cost is
hosting a model (CPU/GPU, cold starts) - hard on free tiers.

**Q28. What would you do differently with more time?**
Authentication, Flyway migrations, Testcontainers, a CI pipeline, optimistic locking, and a server-side
streaming engine to remove the browser-vendor dependency.

**Q29. Tell me about a problem you hit.**
Pick one from `DESIGN_DECISIONS.md` section 4 that you can explain end to end. Good ones: the recognition
session ending on silence, Hindi text encoding (utf8mb4 + BOM), or Render's cold start timing out the first
request.

**Q30. Did you use AI coding tools?** (The brief asks.)
Answer honestly. If you did, say how you used them (scaffolding, reviewing, tests), and that you read and
understand every file and can modify it live.
