# Phase 3 Serverless API Placeholder (`/api`)

This directory is reserved for Phase 3 Vercel Serverless Functions—specifically a zero-cost **Groq Whisper (`whisper-large-v3-turbo`) fallback endpoint** (`/api/transcribe.ts`) for browsers where the native Web Speech API (`sr-RS`) is unavailable (e.g., Firefox or certain iOS WebViews).

## Planned Phase 3 Endpoint
- **`POST /api/transcribe`**: Accepts a short `audio/webm` or `audio/mp4` blob from `MediaRecorder`, forwards it to Groq's free-tier Whisper API with `language=sr`, and returns `{ transcript: string }` to `src/lib/serbian/phoneticGrader.ts`.
- Environment variable (configured in Vercel Dashboard in Phase 3): `GROQ_API_KEY`.
- Phase 1 operates 100% client-side with zero API keys or server calls.
