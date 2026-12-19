# NoteLingo — Worldwide AI Clinic Scribe

**The AI scribe that speaks every clinic's language.**

Doctors everywhere lose hours after every consultation writing notes, prescriptions and patient instructions by hand. Existing AI scribes focus mainly on English-speaking, high-income markets. NoteLingo is worldwide by design: a live consultation in **any** language becomes country-correct clinical output — notes, prescriptions, codes and patient handouts — in seconds, powered by **Fireworks Nexus Auto**.

Built for the **Fireworks Ultra-fast Buildathon** (Dec 14–20, 2026) · Indie track · Open-weight only.

> **Demo only — not medical advice.** Every note must be reviewed and signed by the doctor. Transcripts are sent to Fireworks for processing and are not stored by this app.

---

## What it does

1. **Live mic consultation** — tap “Doctor speaks” / “Patient speaks”; the browser transcribes live (Chrome/Edge Web Speech API) in English, Hindi, Spanish, Portuguese or German.
2. **One click → country-correct output** for four region packs:

| Region | Note format | Clinical language | Code system | Rx layout | Default patient handout |
|---|---|---|---|---|---|
| 🇺🇸 US | SOAP | English | ICD-10 + CPT billing hints | Standard US Rx (qty + refills) | English |
| 🇮🇳 India | NMC-style consultation record | English | ICD-10 | Rx with generic-name emphasis + doctor reg. no. placeholder | Hindi |
| 🇧🇷 Brazil | Consulta médica | Brazilian Portuguese | CID-10 | Receituário | Portuguese |
| 🇩🇪 Germany | Arztbrief | German | ICD-10-GM | Privatrezept-style | German |

3. **Output tabs** — Note · Prescription · Codes · Patient Handout (written in the selected patient language, even if the consult was in another language).
4. **Worldwide re-render** — switch flags and the same transcript is reformatted for another country without re-recording.
5. **Routing Receipt** — every generation shows which model served the turn, total latency, tokens, region and a **Served via Nexus Auto** badge.
6. **Doctor sign-off gate** — Export / Print stays disabled until “I have reviewed this note” is checked and a doctor name is entered. The print view uses the region's localized labels and includes vitals, red flags, follow-up and disclaimer.
7. **Timers & freshness cues** — a consult timer runs while the mic is listening, a live timer ticks during generation, and editing the transcript or changing the patient language after a note exists prompts a refresh (patient-language changes regenerate automatically).
8. **Fallbacks for demo day** — paste a transcript (`Doctor:` / `Patient:` prefixes) or load one of three bundled sample consults (English US, Hindi/Hinglish India, Portuguese Brazil).

## Screenshots

_Add screenshots of the live transcript, generated note tabs and routing receipt here before submitting._

## Quickstart

Requirements: Node.js 22+ (built on Node 26), npm, Chrome or Edge for live mic.

```bash
npm install
cp .env.example .env.local
# add your Fireworks API key to .env.local
npm run dev
# open http://localhost:3000 in Chrome
```

### Environment variables

| Variable | Required | Default | Notes |
|---|---|---|---|
| `FIREWORKS_API_KEY` | yes | — | Server-side only; never exposed to the browser |
| `FIREWORKS_MODEL` | no | `auto` | Nexus Auto routes each turn to the best available model |
| `FIREWORKS_BASE_URL` | no | `https://api.fireworks.ai/inference/v1` | Fireworks OpenAI-compatible endpoint |

### Tests & build

```bash
npm test        # Vitest: 83 tests (unit, API route, hook and component tests)
npm run build   # production build
```

## Architecture

```
Browser (Chrome/Edge)
  ├─ Web Speech API (webkitSpeechRecognition) → live role-tagged transcript
  ├─ Paste parser / 3 sample consults (fallbacks)
  └─ React state only — no storage, no cookies, no database
          │  POST /api/notes { turns, regionId, consultLanguage, patientLanguage }
          ▼
Next.js route handler (server)
  ├─ zod validation → region pack → region-aware prompt builder
  ├─ Fireworks chat.completions.create({ model: "auto", temperature: 0.2,
  │     response_format: json_schema strict "consult_note" })
  ├─ JSON extraction + zod validation; one retry with validation feedback
  └─ returns { result, meta: { servedModel, latencyMs, usage, regionId, generatedAt } }
          ▼
Output tabs + Routing Receipt + SignCard (print/export gate)
```

Key files:

- `lib/regions/*.ts` — region packs as plain data (adding a country = adding an object)
- `lib/schema.ts` — zod schemas + strict JSON schema sent to Fireworks structured outputs
- `lib/prompt.ts` — guardrails (never invent vitals/meds/dosages, generic drug names only, JSON only) + language rules
- `lib/fireworks.ts` — Fireworks call, JSON-fence extraction, retry-once, routing meta
- `app/api/notes/route.ts` — validation, config checks, friendly error mapping
- `hooks/useSpeechRecognition.ts` — Web Speech API wrapper with role switching, auto-restart, error mapping
- `app/page.tsx` — orchestration + stale-request gate so an old response never overwrites a newer region switch

### Language rules

- **Consult language** drives mic recognition and is a prompt hint (transcripts may be code-mixed, e.g. Hinglish).
- **Clinical output** (note, prescription, codes) is always in the region's clinical language.
- **Patient handout** is in the patient-language selector (defaults per region, overridable).
- Example: Hindi consult rendered for a US clinic → English SOAP note + English Rx/codes + Hindi patient handout.

## How Fireworks Nexus is used

**While building:** the project was built with the Fireworks Nexus CLI and a coding agent on model `auto` (open-models-only category). Setup used:

```bash
curl -fsSL https://nexus.fireworks.ai/install.sh | bash
nexus login
nexus opencode      # or: nexus claude / nexus codex
```

Select **Nexus Auto** (`auto`) as the model. Restrict to Fireworks-hosted open models to stay in the **Open-weight only** category.

**At runtime:** the app calls Fireworks with `model: "auto"` (Nexus Auto). Easy drafting turns can go to fast open models; harder clinical structuring/coding turns can be routed to stronger models automatically. The **Routing Receipt** surfaces the model that actually served each turn (`response.model`), latency and tokens — proof of Nexus Auto use inside the product, not just for coding.

**Submission proof:** take two screenshots from your Nexus account with the Nexus Account ID visible (hide keys, email, billing):
1. Analytics → Usage — dates, total tokens and model names for build week.
2. Savings — last 7 days of savings and spend.

## Demo video outline (≈4 minutes, own voice, no AI voiceover)

1. **0:00–0:30** Problem: doctors everywhere lose hours on notes; non-English markets are left out by existing scribes.
2. **0:30–0:50** Design + how Fireworks Nexus (`auto`, ultra-fast open models) was used to build it and powers it at runtime.
3. **0:50–1:50** Live consult in Hindi/Hinglish with the mic → transcript fills live.
4. **1:50–2:30** Generate → note ready in ~1–2 s → walk through Note, Prescription, Codes, Patient Handout → doctor signs.
5. **2:30–3:15** Switch flags: same transcript re-rendered for US → Brazil → Germany (formats, codes and handout languages change).
6. **3:15–3:45** Routing Receipt + “My favorite feature about Fireworks Nexus is…” with a concrete example from the build.
7. **3:45–4:00** Disclaimer + closing.

## Limitations & disclaimer

- Demo only — **not medical advice**. The model documents what was said; the doctor reviews and signs every note.
- Live mic uses the browser Web Speech API — Chrome/Edge desktop only; Firefox/Safari users can use Paste Transcript or Sample Consults.
- Fireworks audio inference is deprecated, so speech-to-text runs in the browser and only text goes to Fireworks.
- Region privacy labels (HIPAA-aware / DPDP-aware / LGPD-aware / DSGVO-aware) describe the template framing, not legal certification.
- No accounts, database, EHR integration, audio storage or drug-interaction database.
- `servedModel` shows the Fireworks model that served the turn (e.g. `glm-5p3`), not `auto`.
