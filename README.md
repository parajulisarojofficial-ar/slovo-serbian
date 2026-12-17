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

## 2. Supabase Database & Zoho Mail SMTP Setup (`alert@sarojparajuli.com.np`)

### A. Create Supabase Table & Row-Level Security
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the full contents of `supabase/schema.sql`, and click **Run**.
   - Creates `public.user_progress` with `user_id`, `xp`, `streak_days`, `last_practice_date`, `script_mode`, `last_unit_id`, `last_item_index`, `completed_units`, `completed_items`, and `weak_items`.
   - Enables strict Row-Level Security (`auth.uid() = user_id`).
3. Copy **Project URL** and **anon public key** from **Project Settings → API** into `.env` (locally) and **Vercel → Project Settings → Environment Variables** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_AUTH_SENDER_EMAIL=alert@sarojparajuli.com.np`).

### B. Configure Zoho Mail Custom SMTP in Supabase Auth
> **Note on shared `sarojparajuli-site` Supabase project:** The main site's typing practice app (`/api/typing-auth`) uses a custom serverless Zoho Mail REST API mailer and custom `typing_*` tables, whereas Slovo uses native **Supabase Auth (`auth.users`)** directly from the client. Configure Custom SMTP in Supabase Dashboard so Supabase Auth sends Slovo's verification and reset emails from `alert@sarojparajuli.com.np`.

1. In **Zoho Mail** (for `alert@sarojparajuli.com.np`), enable 2FA if not already enabled and generate an **App-Specific Password** under **Zoho Accounts → Security → App Passwords**.
2. In **Supabase Dashboard → Authentication → SMTP Settings**, enable **Custom SMTP** and fill in:
   - **Sender email:** `alert@sarojparajuli.com.np`
   - **Sender name:** `Slovo Serbian`
   - **Host:** `smtppro.zoho.com` (for Zoho custom domain accounts; use `smtp.zoho.com` if on standard Zoho Mail, or `.eu`/`.in` if your Zoho account is hosted in another region)
   - **Port:** `465` (SSL) or `587` (STARTTLS)
   - **Username:** `alert@sarojparajuli.com.np`
   - **Password:** Your Zoho App-Specific Password
3. In **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** Keep your existing main **Site URL** (`https://sarojparajuli.com.np`) unchanged on the shared Supabase project.
   - **Redirect URLs:** **Append** `https://serbian.sarojparajuli.com.np/**` and `http://localhost:5173/**` to the existing Redirect URLs list (never replace or delete existing `sarojparajuli.com.np` entries).
4. *(Optional OTP support)* In **Authentication → Email Templates → Confirm signup**, include `{{ .Token }}` alongside `{{ .ConfirmationURL }}` if you want learners to be able to verify by either clicking the link or typing the 6-digit code in the app modal.

---

## 3. Generate Native Serbian Audio (`edge-tts`)

The Python audio pipeline reads every JSON unit in `src/data/units/` and generates both **1.0x (`_normal.mp3`)** and **0.7x (`_slow.mp3`)** static MP3s into `public/audio/` using `sr-RS-NicholasNeural` (male) and `sr-RS-SophieNeural` (female).

```bash
pip install -r scripts/requirements.txt
python3 scripts/generate_audio.py
```

Useful flags:
- `python3 scripts/generate_audio.py --unit A0-U01` — regenerate a single unit
- `python3 scripts/generate_audio.py --force` — overwrite existing non-empty MP3s
- `python3 scripts/generate_audio.py --dry-run` — preview all target MP3 files without network calls

---

## 4. Deploy to Vercel Subdomain (`serbian.sarojparajuli.com.np`)

1. Push `slovo-serbian/` (including your generated `public/audio/*.mp3` files) to a GitHub repository.
2. Import the repository in **Vercel** → Framework Preset: **Vite** → add the `VITE_SUPABASE_*` environment variables → Deploy.
3. In **Vercel → Domains**, add `serbian.sarojparajuli.com.np`.
4. In **Cloudflare DNS** for `sarojparajuli.com.np`, add a `CNAME` record:
   - **Name:** `serbian`
   - **Target:** `cname.vercel-dns.com`
   - **Proxy status:** **DNS only (grey cloud)**
