# AI CreatorX Voice Studio

A live **12-Agent Roundtable Meeting Room** web app built for **AI CreatorX** — talk by **voice (mic)** or text in **Hindi / Hinglish / English**, hear distinct voices turn-by-turn, and coordinate your custom AI squad from one clean studio console.

## Features
- **12 Custom Agents + Head Host** with matching 3D plushie avatars:
  - Creator Studio: **Katha** (Scripts), **Rango** (Covers), **Synco** (Edit Plan), **Aaroh** (YouTube SEO), **Zinko** (IG DMs), **Numo** (FB Analytics)
  - Research, Planning & Deals: **Khojo** (Research), **Sutra** (Day Planner), **Niti** (Brand Deals)
  - Study, Code & Money: **Bodhi** (Study Quiz), **Tarka** (Code Review), **Sikka** (INR Expenses)
  - Plus **Add Custom Agent (#13+)** right inside the app!
- **Real Mic Input (`hi-IN` / `en-IN` / `en-US`)** via Web Speech API + optional **Hands-free Call Loop** (re-opens mic after agents finish speaking).
- **3 Voice Engines (switchable in Settings):**
  1. **Browser Speech (Free, Zero Key)** — auto-assigns distinct pitch, rate, and installed Hindi/Indian English voices.
  2. **OpenAI TTS (BYOK)** — 10 distinct realistic voices (`alloy`, `ash`, `ballad`, `coral`, `echo`, `fable`, `onyx`, `nova`, `sage`, `shimmer`) via `gpt-4o-mini-tts`.
  3. **ElevenLabs Multilingual TTS (BYOK)** — assign your own ultra-natural Hindi/Indian Voice IDs per agent (`eleven_multilingual_v2`).
- **3 Conversation Brains (switchable in Settings):**
  1. **Built-in Smart Local Mode (Free, Zero Key)** — instant human-like Hinglish replies & keyword routing.
  2. **Google Gemini API (BYOK)** — real multi-speaker JSON dialogue where agents remember context and respond to each other naturally.
  3. **OpenAI API (BYOK)** — same structured multi-speaker roundtable intelligence.
- **Safety-First Guardrails:** Draft-only reminders, zero hardcoded keys/secrets, API keys stay strictly inside your own browser's `localStorage`.
- **Portable Prompts Included:** All 12 agent `.md` definitions (Claude Code compatible) + `brand-profile.md` live in `squad-prompts/`.
- **Export Meeting Notes:** One-click `.md` transcript download.

## How to Run Live (GitHub Pages — Free HTTPS!)
1. Go to this repo's **Settings → Pages**.
2. Under **Build and deployment → Source**, pick **GitHub Actions**.
3. The included `.github/workflows/pages.yml` automatically deploys your live HTTPS app (mic works natively over HTTPS!).

*(Recommended browsers for full microphone + speech support: **Google Chrome** or **Microsoft Edge** on desktop/Android.)*

## Run Locally
```bash
npx serve .
# then open http://localhost:3000
```

## Privacy Note for API Keys
When using **Gemini**, **OpenAI**, or **ElevenLabs** keys directly in the browser, keys are stored only in your device's `localStorage`. Use this for **personal sessions** only — do not embed paid keys into shared public deployments.
