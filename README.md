# Slovo (Слово) — Pure-Black Audio-First Serbian Learning PWA

A zero-cost, pure-black (`#000000`) Progressive Web App for learning Serbian from **A0 to C1**, built with **Vite + React 18 + TypeScript + Tailwind CSS**, **Supabase Auth + Postgres cloud sync**, **Zoho Mail custom SMTP (`alert@sarojparajuli.com.np`)**, and a Python `edge-tts` audio pipeline.

- **Zero paid APIs:** Static hosting on Vercel, free Supabase Postgres & Auth, custom Zoho Mail SMTP verification, free neural Serbian audio via `edge-tts`, and browser Web Speech API (`sr-RS`) + `MediaRecorder` A/B playback.
- **Cross-Device Login + Guest Mode:** Learners are prompted to log in or sign up (with email verification via `alert@sarojparajuli.com.np`) so their progress, checkpoints, XP, streaks, and per-level percentages sync across devices. A **Guest Mode** option lets visitors try lessons immediately with an explicit warning that progress is not saved.
- **Graphical Level Progress Tracker:** Circular SVG progress rings and mastery bars display real-time completion percentages for every CEFR level (`A0`, `A1`, `A2`, `B1`, `B2`, `C1`).
- **Native OS Keyboards:** No handwriting canvas—every written drill trains real Serbian Cyrillic & Serbian Latin muscle memory with a real-time script-mismatch & diacritic detector.

---

## 1. Local Development

```bash
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env

npm install
npm run dev
```

### Run Unit Tests & Production Build

```bash
npm test         # Vitest suite (Serbian engine + progress/level % tracker)
npm run build    # TypeScript check + production Vite bundle
npm run preview  # Preview production build locally
```

---

## 2. Hardened Auth, Supabase & Zoho Mail REST API Setup (`alert@sarojparajuli.com.np`)

Slovo uses the same hardened serverless architecture as Super Typist (`/api/slovo-auth`, `/api/slovo-progress`, `scrypt` password hashing, 6-digit HMAC OTP codes, `HttpOnly` `SameSite=Lax; Secure` `slovo_session` cookies, Postgres rate-limit RPC, and **Zoho Mail OAuth 2.0 REST API** — compatible with Zoho Mail Forever Free with zero paid SMTP required).

### A. Create Supabase Tables & Strict RLS Lockdown
1. Open **SQL Editor → New Query** in Supabase, paste the full contents of `supabase/schema.sql`, and click **Run**.
   - Creates `public.slovo_users`, `public.slovo_verification_codes`, `public.slovo_sessions`, `public.slovo_progress`, `public.slovo_rate_limits`, and `public.slovo_check_rate_limit`.
   - Revokes all `PUBLIC`/`anon`/`authenticated` privileges so only Vercel Serverless Functions using `SUPABASE_SERVICE_ROLE_KEY` can read/write.

### B. Configure Vercel Environment Variables
In **Vercel → `slovo-serbian` → Settings → Environment Variables**, configure:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (Sensitive)
- `SLOVO_SESSION_SECRET` (Sensitive, 64-char random hex)
- `ZOHO_CLIENT_ID` (Sensitive)
- `ZOHO_CLIENT_SECRET` (Sensitive)
- `ZOHO_REFRESH_TOKEN` (Sensitive)
- `ZOHO_REGION` (`com` or your Zoho region)
- `ZOHO_FROM_EMAIL` (`alert@sarojparajuli.com.np`)
- `VITE_AUTH_SENDER_EMAIL` (`alert@sarojparajuli.com.np`)

---

## 3. Generate Native Serbian Audio (Google Cloud Chirp 3: HD)

The Python audio pipeline reads every JSON unit in `src/data/units/` and generates both **1.0x (`_normal.mp3`)** and **0.78x (`_slow.mp3`)** static MP3s into `public/audio/` using Google Cloud Text-to-Speech **Chirp 3: HD** (`sr-RS-Chirp3-HD-Charon` for male, `sr-RS-Chirp3-HD-Aoede` for female; includes **1M free characters/month**).

### Setup & Generation
1. In **Google Cloud Console**, enable the **Cloud Text-to-Speech API**, create a Service Account, and download a JSON key (e.g., `gcp-tts-key.json`, already excluded in `.gitignore` — **never commit it**).
2. Install Python dependencies and point `GOOGLE_APPLICATION_CREDENTIALS` to your key:
   ```bash
   pip install -r scripts/requirements.txt
   export GOOGLE_APPLICATION_CREDENTIALS="/path/to/gcp-tts-key.json"
   ```
   *(On Windows PowerShell: `$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\path\to\gcp-tts-key.json"`)*
3. Test 2 sample MP3s first (`a0_u01_01_mama_normal.mp3` & `_slow.mp3`), then regenerate all 180 A0 files:
   ```bash
   python3 scripts/generate_audio.py --sample --force
   python3 scripts/generate_audio.py --force
   ```

Useful flags:
- `python3 scripts/generate_audio.py --dry-run` — preview all 180 target MP3 mappings without credentials or network calls
- `python3 scripts/generate_audio.py --unit A0-U01 --force` — regenerate a single unit
- `python3 scripts/generate_audio.py --engine edge --force` — optional `edge-tts` fallback (`sr-RS-NicholasNeural` / `sr-RS-SophieNeural`)

---

## 4. Deploy to Vercel Subdomain (`serbian.sarojparajuli.com.np`)

1. Push `slovo-serbian/` (including your generated `public/audio/*.mp3` files) to a GitHub repository.
2. Import the repository in **Vercel** → Framework Preset: **Vite** → add the `VITE_SUPABASE_*` environment variables → Deploy.
3. In **Vercel → Domains**, add `serbian.sarojparajuli.com.np`.
4. In **Cloudflare DNS** for `sarojparajuli.com.np`, add a `CNAME` record:
   - **Name:** `serbian`
   - **Target:** `cname.vercel-dns.com`
   - **Proxy status:** **DNS only (grey cloud)**
