# Ātmiya AI Companion

A multilingual AI companion featuring real-time conversation, streaming voice synthesis, audio transcription, voice activity detection (VAD), a 3D GLB avatar with facial morphs and coordinated body animation, mini-games, customization, and local conversation history.

## Tech Stack

- **Frontend**: React 19, TypeScript (strict mode), Vite, Tailwind CSS v4, Three.js / React Three Fiber / Drei, Lucide React
- **Backend**: Node.js, Express 4, `@google/genai` SDK (with Vercel serverless adapter in `api/index.ts`)
- **Testing**: Node.js native test runner (`node --import tsx --test`)

## Architecture Overview

```text
├── api/index.ts                 # Vercel serverless entrypoint delegating to Express app
├── server.ts                    # Express API routes, security middleware, Vite dev/prod integration
├── server/config.ts             # Validated env config, model constants, redacted structured logger
├── src/
│   ├── App.tsx                  # Root shell, turn lifecycle, voice/chat orchestration
│   ├── components/              # Avatar, Chat, Dialogue, Game, HUD, History, Home, Play, Settings, etc.
│   ├── hooks/                   # System preferences (theme/reduced-motion) and toast notifications
│   ├── services/
│   │   ├── api.ts               # Typed backend API client with ApiError, timeouts, retries, NDJSON streaming
│   │   ├── speech.ts            # SpeechRecognition, Web Audio WAV/PCM playback, lip-sync bridge
│   │   ├── storage.ts           # Resilient localStorage persistence, schema sanitization, import/export
│   │   ├── vad.ts               # Client-side Voice Activity Detection (RMS/ZCR + hangover)
│   │   └── gameAudio.ts         # Web Audio cues for mini-games
│   ├── types/companion.ts       # Shared TypeScript interfaces and canonical runtime allowlists
│   └── utils/                   # Error narrowing, navigation/route mapping, image validation, latency diagnostics
└── tests/                       # Unit and integration tests covering server, speech, VAD, storage, animation, UI
```

## Design System (Stage 2)

- **Palette**: Midnight charcoal (`#07080d` / `#0d1019` / `#141826`) paired with deep violet (`#7c3aed` / `#8b5cf6`) and subtle cyan (`#22d3ee`) accents in Dark mode, plus a harmonized daylight alabaster-violet Light mode (`#f6f5f9` / `#ffffff`, `#6d28d9`, `#0891b2`). Theme preference persists locally via `index.html` and `Settings → Appearance`.
- **Tokens & Primitives** (`src/index.css`, `src/components/Layout/CompanionPagePrimitives.tsx`): Semantic color, radius, shadow, glassmorphism (`blur(12–14px)`), focus-ring, reduced-motion, and button/input classes (`.atmiya-btn-primary`, `.atmiya-btn-secondary`, `.atmiya-input`, `.atmiya-card`, `.atmiya-card-interactive`, `.atmiya-modal`, `.atmiya-typing-dot`).
- **Navigation & Screens**: Strictly 4 primary tabs (`Home`, `History`, `Play`, `Settings`) with desktop sidebar + mobile bottom navigation, date-grouped conversation history (`Today`, `Yesterday`, `Previous 7 Days`, `Earlier`), Escape-key accessible drawers/modals, and `>= 44px` mobile touch targets.
- **Note on Memory & Learning**: Dedicated `Memory/` persistence and `Learning/` modules are not present in this repository; all conversation history and preferences remain strictly in client-side `localStorage`.

## Environment Variables

Copy `.env.example` to `.env` for local development. **Never commit `.env` or prefix `GEMINI_API_KEY` with `VITE_`.**

| Variable | Scope | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Server only | *(required for AI routes)* | Google Gemini API key used strictly by Express/API routes. |
| `PORT` | Server only | `3000` | Standalone server listening port (`1`–`65535`). |
| `ALLOWED_ORIGIN` | Server only | *(unset)* | Optional comma-separated list of allowed origins for split-origin CORS (`http://` or `https://`). Leave unset for same-origin deploys. |
| `VITE_API_BASE_URL` | Client (optional) | `""` (same-origin) | Optional backend origin when frontend and backend are hosted separately. |

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` inside `.env`.
3. **Run development server** (serves both API routes and Vite frontend on `http://localhost:3000`):
   ```bash
   npm run dev
   ```

## Scripts

All scripts are cross-platform (Linux, macOS, Windows):

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite development server on port `3000`. |
| `npm run build` | Build the production frontend bundle into `dist/`. |
| `npm start` | Run the standalone production server serving `dist/` (`tsx server.ts --production`). |
| `npm run preview` | Preview the built frontend bundle with Vite. |
| `npm run typecheck` | Run TypeScript strict type-checking (`tsc --noEmit`). |
| `npm run lint` | Alias for `tsc --noEmit`. |
| `npm test` | Run automated unit and integration tests under `tests/`. |
| `npm run clean` | Remove build artifacts (`dist/` and `server.js`). |

## Backend API Endpoints

All API responses use JSON (except `POST /api/tts/stream`, which streams `application/x-ndjson`) and include an `X-Request-Id` correlation header, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin`. Rate-limited endpoints also return `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `Retry-After` on HTTP `429`.

| Method | Path | Body Limit | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/status` | — | Health check, configured model names, voices, and whether `GEMINI_API_KEY` is set. |
| `POST` | `/api/chat` | `1mb` | Conversational reply with structured `{ reply, emotion, intensity, gesture, timestamp }`. |
| `POST` | `/api/tts` | `1mb` | Unary WAV speech synthesis (`audio/wav`). |
| `POST` | `/api/tts/stream` | `1mb` | Progressive NDJSON streaming PCM (`audio/l16;rate=24000`). |
| `POST` | `/api/transcribe` | `25mb` | Base64 audio transcription (supports Hindi, English, Hinglish). |

## Deployment (Vercel)

- `vercel.json` builds `dist/` via `npm run build`, rewrites `/api/*` to `/api/index`, and serves SPA routes from `/index.html` while keeping `/assets/`, `/models/`, and `/avatars/` direct.
- Configure `GEMINI_API_KEY` in Vercel project environment variables (Server / Production & Preview). Set `ALLOWED_ORIGIN` only if the frontend is hosted on a different origin.

## Troubleshooting

- **`API_KEY_MISSING` (HTTP 503)**: Verify `GEMINI_API_KEY` is set in `.env` (local) or hosting environment variables (deployed), and is not a placeholder value.
- **Voice falls back to browser TTS**: Check `GET /api/status` or server logs for `TTS_QUOTA_EXCEEDED` (HTTP 429). The client automatically enters temporary quota cooldown and falls back cleanly.
- **Tracing a production error**: Match the `X-Request-Id` response header against structured JSON server logs (`requestId` field).
- **Microphone not working**: Ensure the app is served over HTTPS or `localhost`, and grant browser microphone permissions.
