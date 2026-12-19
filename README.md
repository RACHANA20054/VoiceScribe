# VoiceScribe - Real-Time Speech-to-Text

A full-stack web app that transcribes speech to text **while you speak** in **English, Hindi and Hinglish**,
stores every transcription in MySQL, and lets you search, edit, copy, download and delete them from a dashboard.

| Layer | Technology | Hosting |
|-------|-----------|---------|
| Frontend | React 18 + Vite, Axios, react-hot-toast | Vercel |
| Backend | Spring Boot 3.3, Java 17, Spring Data JPA, Bean Validation | Render (Docker) |
| Database | MySQL 8 | Railway |
| Speech-to-text | Browser Web Speech API (`en-IN`, `hi-IN`) | - (runs in the browser) |

**Live demo:** https://voice-scribe-delta.vercel.app · **API:** https://voicescribe-g7mx.onrender.com

> The backend runs on a free Render instance that sleeps when idle, so the **first load can take up to a minute**.
> Use Chrome, Edge or Safari for the microphone (Firefox does not support the Web Speech API).

## Features

- Live microphone transcription with greyed interim text that turns final as you speak
- English, Hindi (Devanagari) and Hinglish (Roman script) speech modes
- Automatic language detection (English / Hindi / Hinglish) with a manual override when editing
- Recording status and transcription status badges (idle, recording, transcribing, saved…)
- Full CRUD: create, view history, update, delete (with confirmation)
- Timestamps on every record (shown in the viewer's local time)
- Debounced search with match highlighting, language filter and server-side pagination
- Copy to clipboard, download as `.txt` (UTF-8 with BOM so Hindi opens correctly in Notepad)
- Dark mode (remembers your choice), toast notifications, responsive layout
- Validation on client and server, uniform JSON error responses

## Speech recognition approach

The app uses the browser's **Web Speech API**. It is free, needs no API key or extra server, and streams interim
results while the user is still speaking, which gives true real-time feedback on free hosting tiers.

Trade-offs: it works only in Chrome, Edge and Safari; audio is processed by the browser vendor's speech service;
and Hinglish mode uses the `en-IN` engine, which writes Hindi words in Roman script (there is no true
code-switching). A self-hosted streaming engine (for example faster-whisper or Vosk behind a WebSocket) is the
planned upgrade path. See [docs/DESIGN_DECISIONS.md](docs/DESIGN_DECISIONS.md) for the full comparison.

## Documentation

- [Architecture, ER diagram, API flow and sequence diagrams](docs/ARCHITECTURE.md)
- [Design decisions, speech-recognition choice, scalability, challenges, future work](docs/DESIGN_DECISIONS.md)

## Project structure

```
speech-to-text-app/
├── README.md
├── render.yaml                      # Render blueprint (backend)
├── database/
│   └── schema.sql                   # MySQL DDL
├── docs/                            # architecture diagrams and design decisions
├── backend/
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/speechtotext/
│       │   ├── SpeechToTextApplication.java
│       │   ├── config/              # CorsConfig
│       │   ├── controller/          # TranscriptionController (REST)
│       │   ├── dto/                 # TranscriptionRequest, TranscriptionResponse, PageResponse
│       │   ├── entity/              # Transcription (JPA)
│       │   ├── exception/           # ApiError, GlobalExceptionHandler, custom exceptions
│       │   ├── mapper/              # TranscriptionMapper (entity -> DTO)
│       │   ├── repository/          # TranscriptionRepository
│       │   ├── service/             # TranscriptionService + Impl
│       │   └── specification/       # search / filter predicates
│       ├── main/resources/application.properties
│       └── test/java/com/speechtotext/controller/TranscriptionControllerTest.java
└── frontend/
    ├── vercel.json
    ├── package.json
    ├── vite.config.js
    ├── .env.example
    └── src/
        ├── App.jsx, main.jsx, index.css
        ├── api/                     # axiosClient.js, transcriptionApi.js
        ├── hooks/                   # useSpeechRecognition, useDebounce, useTheme
        ├── utils/                   # languageDetector (+ test), format helpers
        └── components/              # SpeechRecognition, Dashboard, SearchBar, Pagination,
                                     # TranscriptionCard, EditModal, ConfirmDialog, Modal,
                                     # Header, StatusBadge
```

## Run locally

**Prerequisites:** Java 17+, Maven 3.9+, Node 18+ (22 recommended), MySQL 8 (or Docker).
Use **Chrome or Edge** for speech recognition (`http://localhost` is allowed to use the microphone).

### 1. Database

```bash
# Option A - Docker
docker run -d --name stt-mysql -p 3306:3306 \
  -e MYSQL_ALLOW_EMPTY_PASSWORD=yes -e MYSQL_DATABASE=speech_to_text \
  mysql:8 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci

# Option B - existing MySQL: run the script
mysql -u root -p < database/schema.sql
```

### 2. Backend

```bash
cd backend
# Defaults connect to root with an empty password on localhost:3306. Override if yours differs:
# export DB_USERNAME=root DB_PASSWORD=secret        (macOS / Linux)
# $env:DB_USERNAME="root"; $env:DB_PASSWORD="secret"  (Windows PowerShell)
mvn spring-boot:run
# API on http://localhost:8080 - health: http://localhost:8080/actuator/health
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env        # Windows: copy .env.example .env  (VITE_API_BASE_URL=http://localhost:8080)
npm install
npm run dev                 # http://localhost:5173
```

## Tests

```bash
cd backend  && mvn test      # MockMvc integration tests on in-memory H2 (no MySQL needed)
cd frontend && npm test      # Vitest unit tests (language detector)
```

## Environment variables

### Backend (Render)

| Variable | Required | Example / default | Purpose |
|----------|----------|-------------------|---------|
| `DB_URL` | yes (prod) | `jdbc:mysql://HOST:PORT/railway?sslMode=PREFERRED&serverTimezone=UTC&characterEncoding=UTF-8&connectionCollation=utf8mb4_unicode_ci` | JDBC URL |
| `DB_USERNAME` | yes (prod) | `root` | DB user |
| `DB_PASSWORD` | yes (prod) | _(secret)_ | DB password |
| `CORS_ALLOWED_ORIGINS` | yes (prod) | `https://voice-scribe-delta.vercel.app` | Comma-separated allowed frontend origins, no trailing slash |
| `JPA_DDL_AUTO` | no | `update` | Use `validate` once you run `schema.sql` yourself |
| `JAVA_OPTS` | no | `-Xmx350m -XX:+UseSerialGC` | JVM flags (512 MB instance) |
| `PORT` | no | set by Render | HTTP port (default 8080) |
| `DB_POOL_SIZE`, `LOG_LEVEL` | no | `5`, `INFO` | Tuning |

### Frontend (Vercel)

| Variable | Example | Purpose |
|----------|---------|---------|
| `VITE_API_BASE_URL` | `https://voicescribe-g7mx.onrender.com` | Backend origin (no trailing slash, no `/api`). Baked in at **build** time - redeploy after changing it. |

## REST API

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/transcriptions` | Create a transcription |
| GET | `/api/transcriptions?page=0&size=10&search=&language=` | List (paginated, searchable) |
| GET | `/api/transcriptions/{id}` | Get one |
| PUT | `/api/transcriptions/{id}` | Update text / language |
| DELETE | `/api/transcriptions/{id}` | Delete |

```bash
curl -X POST http://localhost:8080/api/transcriptions \
  -H "Content-Type: application/json" \
  -d '{"text":"mujhe kal meeting attend karni hai","language":"hinglish","durationSeconds":4}'

curl "http://localhost:8080/api/transcriptions?search=meeting&page=0&size=5"
```

Full request/response and error formats: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#6-rest-api).

## Deployment

Deploy in this order, because each step needs a value from the previous one.

### 1. Railway - MySQL

1. Railway → **New Project → Provision MySQL**.
2. Open the MySQL service → **Settings → Networking → Add Public Access** (port 3306), then deploy the staged change.
   Render is outside Railway's private network, so the private `mysql.railway.internal` address cannot be used.
   Railway shows a public host and port such as `something.proxy.rlwy.net:12345`.
3. Note the password from the **Variables** tab (`MYSQLPASSWORD`) and the database name (`railway`).
4. Build the JDBC URL:
   `jdbc:mysql://<proxy-host>:<proxy-port>/railway?sslMode=PREFERRED&serverTimezone=UTC&characterEncoding=UTF-8&connectionCollation=utf8mb4_unicode_ci`
5. The table is created on first start (`JPA_DDL_AUTO=update`). To create it yourself instead, run `database/schema.sql` **without its first two lines** (`CREATE DATABASE` / `USE`) against the `railway` database.

### 2. Render - backend

1. Push the repo to GitHub.
2. Render → **New + → Web Service**, connect the repo, runtime **Docker**.
   Under **Advanced**: Dockerfile path `./backend/Dockerfile`, Docker build context `./backend`, health check path `/actuator/health`.
   (Alternatively use **New + → Blueprint**, which reads [`render.yaml`](render.yaml).)
3. Set the environment variables: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JAVA_OPTS` and `CORS_ALLOWED_ORIGINS`
   (use `http://localhost:5173` until the frontend is deployed).
4. After the deploy, open `https://<your-service>.onrender.com/actuator/health` - expect `{"status":"UP"}`.

Free Render services sleep when idle, so the first request can take 30-60 seconds. The frontend pings the API on load to wake it.

### 3. Vercel - frontend

1. Vercel → **Add New → Project** → import the repo.
2. **Root Directory:** `frontend`. Framework preset: **Vite** (build `npm run build`, output `dist`). [`vercel.json`](frontend/vercel.json) adds the SPA rewrite and a microphone permissions header.
3. **Environment Variables:** `VITE_API_BASE_URL=https://<your-service>.onrender.com`
4. Deploy and note the URL.

### 4. Close the loop (CORS)

Back in Render, set `CORS_ALLOWED_ORIGINS` to the exact Vercel URL (comma-separate extra origins) and let it redeploy.
Vercel *preview* URLs are different origins, so add them too if you want to test previews.

## Troubleshooting

| Symptom | Likely cause / fix |
|---------|--------------------|
| "Your browser does not support live speech recognition" | Use Chrome, Edge or Safari; Firefox lacks the API |
| Microphone permission error | Allow the mic in the address-bar site settings; the site must be `https://` or `localhost` |
| Browser console shows a CORS error | `CORS_ALLOWED_ORIGINS` on Render must exactly match the Vercel URL (scheme included, no trailing slash) |
| Dashboard says "Cannot reach the server" or the badge says "API offline" | Wrong `VITE_API_BASE_URL` (redeploy Vercel after changing it), or Render is still waking up |
| Hindi text shows as `???` in MySQL | Table/connection not utf8mb4 - keep `characterEncoding` and `connectionCollation` in `DB_URL` |
| `Communications link failure` / `UnknownHostException` on Render | Railway public access not enabled, or the private host / wrong port is used in `DB_URL` |
| Out-of-memory on Render | Keep `JAVA_OPTS=-Xmx350m` on the 512 MB plan |

## Known limitations

- The Web Speech API works in Chrome / Edge / Safari only, sends audio to the browser vendor's speech service, and has no true Hindi-English code-switching (details in [DESIGN_DECISIONS.md](docs/DESIGN_DECISIONS.md#1-which-speech-recognition-option-and-why)).
- No authentication: all visitors share one history.
- Language detection is a heuristic, not a model.