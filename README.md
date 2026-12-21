# Learn Serbian With Ease — Slovo (Слово)

**Live App:** [https://serbian.sarojparajuli.com.np/](https://serbian.sarojparajuli.com.np/) · **AI / LLM Summary:** [llms.txt](https://serbian.sarojparajuli.com.np/llms.txt)

A free, pure-black (`#000000`) interactive **Serbian language learning Progressive Web App (CEFR A0–C1)** designed for complete beginners through advanced learners. Learn **Serbian Cyrillic (Ћирилица / Azbuka)** and **Serbian Latin (Latinica)** simultaneously with authentic native Serbian audio (`1.0x` and `0.7x`), 92 illustrated word flashcards, real-time pronunciation checks, spoiler-safe contextual quizzes, and a personal vocabulary bank.

## Key Features

- **Dual-Script Learning from Day 1:** Switch globally between **Ћирилица (Cyrillic)**, **Latinica (Latin)**, and **Dual** mode across every greeting, lesson, flashcard, quiz, and vocabulary entry.
- **Complete 30-Letter Serbian Azbuka (A0-U01):** Covers all 30 letters (`А–Ш` / `A–Š`) with highlighted pure vowels, visual false friends (`В`, `Н`, `Р`, `С`, `Х`), Serbian digraphs (`Љ`, `Њ`, `Џ`), IPA cues, and two native-audio practice words per letter.
- **92 Custom Illustrated Flashcards (WebP):** Optimized `256×256` dark-canvas illustrations across `A0-U01` through `A0-U05` and **My Words**, cached offline via Service Worker.
- **Authentic Native Serbian Audio (`1.0x` & `0.7x`):** Pre-generated native Serbian pronunciation for every letter, word, and phrase—zero robotic browser TTS fallback needed.
- **Interactive Speaking Practice + Mobile Fallback:** Real-time Serbian speech recognition scoring (`sr-RS`) with mobile-friendly voice record-and-compare fallback and **Quiet Mode** for silent study.
- **Spoiler-Safe 4-Option Contextual Quizzes & Sound Traps:** Practice real Serbian sentences and minimal pairs (`Ч/Ћ`, `Џ/Ђ`, `Ш/С`, `Ж/З`) without installing an OS keyboard (optional OS keyboard guide for Windows, macOS, Linux, Android, and iOS built into Settings).
- **My Words Vocabulary Bank:** Deduplicated, serial-numbered list of every learned word in Cyrillic, Latin, and English with `1.0x`/`0.7x` audio plus a 30-letter interactive Azbuka soundboard.
- **100% Free with Guest Mode & Cloud Sync:** Start learning immediately in Guest Mode, or create a free verified account to sync progress, streaks, XP, and checkpoints across mobile and desktop.

---

## Live A0 Curriculum Units

1. **[A0-U01: The Serbian Azbuka (А–Ш)](https://serbian.sarojparajuli.com.np/unit/A0-U01)** — All 30 Serbian letters & 60 guided practice words
2. **[A0-U02: Visual False Friends](https://serbian.sarojparajuli.com.np/unit/A0-U02)** — `В=V`, `Н=N`, `Р=R`, `С=S`, `Х=H` in 18 everyday words
3. **[A0-U03: Unique Cyrillic & Digraphs](https://serbian.sarojparajuli.com.np/unit/A0-U03)** — `Љ/Lj`, `Њ/Nj`, `Џ/Dž`, `Ђ/Đ`, `Ћ/Ć` and unique letters
4. **[A0-U04: Sound Traps (Minimal Pairs)](https://serbian.sarojparajuli.com.np/unit/A0-U04)** — `Ч vs Ћ`, `Џ vs Ђ`, `Ш vs С`, `Ж vs З`, and syllabic R
5. **[A0-U05: Script Flip & Essential Greetings](https://serbian.sarojparajuli.com.np/unit/A0-U05)** — 18 daily Serbian greetings and survival phrases

Full 48-unit progression: **[A0–C1 Roadmap](https://serbian.sarojparajuli.com.np/roadmap)**

---

## Local Development

```bash
npm install
npm test         # Vitest suite
npm run dev      # Local dev server (http://localhost:5173)
npm run build    # TypeScript check + code-split production Vite bundle
npm run preview  # Local production preview
```

## Architecture & Tech Stack

- **Frontend:** Vite 5, React 18, TypeScript, Tailwind CSS, self-hosted Latin/Cyrillic `@fontsource/inter` & `@fontsource/nunito` WOFF2 fonts, offline Service Worker PWA
- **Auth & Sync:** Vercel Serverless Functions (`/api/slovo-auth`, `/api/slovo-progress`), Supabase Postgres with strict RLS, Zoho Mail OAuth 2.0 REST API (`alert@sarojparajuli.com.np`)
- **Hosting:** Vercel (`https://serbian.sarojparajuli.com.np/`)

## Contact

Created and maintained by **Saroj Parajuli** ([sarojparajuli.com.np](https://sarojparajuli.com.np/)) — [info@sarojparajuli.com.np](mailto:info@sarojparajuli.com.np).
