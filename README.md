# NoteLingo — Speak anything. Watch it understand. Get something great.

A **universal voice → document workspace**. Speak naturally in any language — a meeting, a lecture, an interview, a client call, an idea — and watch the app work in front of you through a visible 4-stage pipeline:

**Capture → Understand → Plan → Write**

Not just transcription. NoteLingo *understands* what was said (language, intent, topics, people, decisions, action items, open questions, tone), *plans* the document, then *writes* a polished markdown document token-by-token — copy it, download it, or print it.

Built for the **Fireworks Ultra-fast Buildathon** (Dec 14–20, 2026) · Indie track · Open-weight only · powered by **Fireworks Nexus Auto** (`model: "auto"`).

> **Demo only — AI can make mistakes. Review before sharing.** Transcripts are sent to Fireworks for processing and are not stored by this app.

---

## What it does

1. **Capture** — one **Start speaking** button records live audio into a plain transcript with interim text and a consult timer (Chrome/Edge Web Speech API). No speaker labels to manage. Fallbacks: paste plain text (one line per sentence/paragraph) or load one of three bundled samples (English team meeting, Hindi/Hinglish client call, Portuguese lecture).
2. **Understand** — Fireworks `auto` returns structured understanding: detected language, intent, summary, topics, key points, people, decisions, action items (task / owner / due), open questions, tone. Shown as live cards.
3. **Plan** — a document plan: title, document type, audience, output language, tone and outline.
4. **Write** — the final polished markdown document streams in **token-by-token** with a live cursor, speed chip, and **Copy / Download .md / Print** actions.
5. **Templates** — Auto, Meeting minutes, Action items, Lecture notes, Interview summary, Email draft, Clean notes.
6. **Output languages** — Auto (match speech), English, Hindi, Hinglish, Spanish, Portuguese, German, French. Speak Hindi/Hinglish → get an English document (or any other language).
7. **Rewrite with understanding reused** — changing the template or output language after a run skips Understand and re-runs only Plan + Write.
8. **Routing Receipt** — per-stage served model, latency and tokens + totals, with a **Served via Nexus Auto** badge and prompt version stamp.
9. **Reliability** — stale-request gate (old runs never overwrite newer ones), **AbortController barge-in** (a newer run cancels the in-flight one immediately), one retry on invalid structured output, friendly error + Retry per stage, stale-transcript notice after edits, and meta-less stream detection.
10. **Long transcripts keep their context** — transcripts over ~12k characters are split: older turns are summarized by Fireworks (`/api/summarize`) into an "Earlier context summary" that flows through Understand, Plan and Write; if summarization fails the app degrades gracefully to the recent transcript with a visible warning.
11. **Privacy & safety guardrails** — **Redact PII before sending** toggle (emails, phones, cards, IDs masked client-side before any text leaves the browser), AI/consent disclosure notice near the mic, deterministic **output check** (PII leak when redaction is on, AI meta-commentary, unclosed code fence, empty/short output), and versioned prompts.
12. **Observability** — live **Pipeline timeline** (run started → summarize → understand → plan → first token → write done with model, latency, tokens), time-to-first-words chip, per-stage elapsed times, slow-stage acknowledgment cue, and an `aria-live` status region.

## Screenshots

_Add screenshots of the live transcript, Understanding cards, Plan outline, streaming document and Routing Receipt here before submitting._

## Routes

| Route | What it is |
|---|---|
| `/` | **Mina -- 3D Creator** portfolio landing page (hero with interactive living portrait, scroll marquee, about, services, stacking project cards) |
| `/notes` | **NoteLingo** voice-to-document AI note workspace (Mina appears as the living note-assistant avatar) |

## Quickstart

Requirements: Node.js 22+ (built on Node 26), npm, Chrome or Edge for live mic.

```bash
npm install
cp .env.example .env.local
# add your Fireworks API key to .env.local
npm run dev
# open http://localhost:3000 for the Mina portfolio, http://localhost:3000/notes for NoteLingo (Chrome)
```

### Environment variables

| Variable | Required | Default | Notes |
|---|---|---|---|
| `FIREWORKS_API_KEY` | yes | — | Server-side only; never exposed to the browser |
| `FIREWORKS_MODEL` | no | `auto` | Nexus Auto routes each turn to the best available model |
| `FIREWORKS_BASE_URL` | no | `https://api.fireworks.ai/inference/v1` | Fireworks OpenAI-compatible endpoint |

### Tests & build

```bash
npm test        # Vitest: 126 tests (unit, API routes, hook and component tests)
npm run build   # production build
```

## Architecture

```
Browser (Chrome/Edge)
  ├─ Web Speech API → live plain-text transcript (single mic button; language auto-detected)
  ├─ Paste parser (Name: prefixes) / 3 generic sample transcripts
  └─ React state only — no storage, no cookies, no database
          │  1) POST /api/understand  { turns }
          │  2) POST /api/plan        { turns, understanding, templateId, outputLanguage }
          │  3) POST /api/write       { turns, understanding, plan, templateId, outputLanguage }
          ▼        (NDJSON stream: delta… delta, meta)
Next.js route handlers (server)
  ├─ zod validation → prompt builders (lib/prompts.ts) → template packs (lib/templates.ts)
  ├─ Fireworks chat.completions.create({ model: "auto" })
  │    • understand / plan: temperature 0.2, strict json_schema, one retry on invalid output
  │    • write: temperature 0.4, stream: true (stream_options.include_usage)
  └─ returns { understanding|plan, meta } and NDJSON write events
          ▼
Visible pipeline: Capture → Understand → Plan → Write (streaming markdown) + Routing Receipt
```

Key files:

- `lib/templates.ts` — template packs as plain data (label, description, plan/write guidance)
- `lib/languages.ts` — output language list + prompt names
- `lib/schema.ts` — zod schemas + strict JSON schemas sent to Fireworks structured outputs
- `lib/prompts.ts` — understand / plan / write prompts with no-invention guardrails
- `lib/fireworks.ts` — `generateUnderstanding`, `generatePlan`, `streamDocument`, JSON-fence extraction, retry-once, routing meta
- `app/api/understand|plan|write/route.ts` — validation, key checks, friendly error mapping, NDJSON streaming
- `hooks/useSpeechRecognition.ts` — Web Speech API wrapper (start/stop, auto-restart, error mapping)
- `components/PipelinePane.tsx` + `StageCard`, `UnderstandingCard`, `PlanCard`, `WriteCard`, `RoutingReceipt` — the visible process
- `app/notes/page.tsx` — NoteLingo workspace (orchestration, streaming NDJSON client, stale-request gate, rewrite-with-reused-understanding)
- `app/page.tsx` + `components/portfolio/*` + `public/living-portrait.js` — Mina 3D creator portfolio landing page at `/` with the interactive living portrait; the same living portrait is reused as Mina, the note assistant avatar inside `/notes`

### API contracts

| Route | Body | Response |
|---|---|---|
| `POST /api/summarize` | `{ turns: { text }[] }` | `{ summary, meta }` — used only when older turns are split off a long transcript |
| `POST /api/understand` | `{ turns, languageHint?, contextSummary? }` | `{ understanding, meta }` |
| `POST /api/plan` | `{ turns, understanding, templateId, outputLanguage, languageHint?, contextSummary? }` | `{ plan, meta }` |
| `POST /api/write` | `{ turns, understanding, plan, templateId, outputLanguage, languageHint?, contextSummary? }` | NDJSON stream: `{"type":"delta","text":"…"}` … `{"type":"meta","meta":{…}}` (or `{"type":"error","error":"…"}`) |

`meta = { servedModel, latencyMs, usage: { promptTokens, completionTokens, totalTokens } }`. Requests are capped at 200,000 transcript characters server-side; `/api/write` stops streaming when the client aborts the request.

## Guide-aligned engineering (Deepgram Voice AI Agents guide)

The architecture deliberately mirrors the production practices in Deepgram's *Definitive Guide to Voice AI Agents* (2026):

| Guide principle | Where it lives in NoteLingo |
|---|---|
| Event-driven lifecycle & state signaling | 4-stage pipeline with explicit statuses (`pending/running/done/error`), `aria-live` status, live timeline |
| Meta-communication / never dead air | Stage status lines, ticking total timer, slow-stage acknowledgment ("Still working — Nexus Auto is on it…") after 3s |
| Interruption-first / barge-in | New runs abort the in-flight run via `AbortController`; client cancels the stream and the server stops enqueuing |
| Latency as UX | Time-to-first-words chip, per-stage latency, total wall time in the Routing Receipt |
| Summarize older context (don't just truncate) | `splitTranscriptForContext` + `/api/summarize` → earlier-context summary reused by all stages |
| Multilingual continuity + localization ≠ translation | Language auto-detected by Understand (no manual language picker), output defaults to the detected language, native-phrasing instruction in Write |
| Layered guardrails (input → reasoning → output) | PII redaction before sending, no-invention prompt guardrails, deterministic output check |
| Consent & AI disclosure | Consent/AI notice in the mic pane, footer disclaimer |
| Prompt-as-code / versioning | `PROMPT_VERSION` stamped in every system prompt and shown in the Routing Receipt |
| Observability & telemetry | Pipeline timeline events, per-stage served model/latency/tokens, output-check warnings in the receipt |
| Graceful degradation | Summarize failure falls back to recent transcript with a warning; every stage shows friendly error + Retry |
| Data minimization | No audio storage, no transcript persistence, server-side input caps |

## How Fireworks Nexus is used

**While building:** the project was built with the Fireworks Nexus CLI and a coding agent on model `auto` (open-models-only category):

```bash
curl -fsSL https://nexus.fireworks.ai/install.sh | bash
nexus login
nexus opencode      # or: nexus claude / nexus codex
```

Select **Nexus Auto** (`auto`) as the model; restrict to Fireworks-hosted open models to stay in the **Open-weight only** category.

**At runtime:** every pipeline stage calls Fireworks with `model: "auto"`. Easy turns can go to fast open models; harder turns route to stronger models automatically. The **Routing Receipt** surfaces the model that actually served each stage (`response.model`), latency and tokens — proof of Nexus Auto use inside the product, not just for coding.

**Submission proof:** take two screenshots from your Nexus account with the Nexus Account ID visible (hide keys, email, billing):
1. Analytics → Usage — dates, total tokens and model names for build week.
2. Savings — last 7 days of savings and spend.

## Demo video outline (≈4 minutes, own voice, no AI voiceover)

1. **0:00–0:30** Problem: everyone talks and loses it — meetings, lectures, calls, ideas; transcription alone is not enough.
2. **0:30–0:50** Design: visible Capture → Understand → Plan → Write pipeline on Fireworks Nexus Auto; how Nexus was used to build it.
3. **0:50–1:50** Press Start speaking and talk (Hindi/Hinglish or English) → transcript fills live with timer; language is detected automatically.
4. **1:50–3:00** "Understand & Write" → watch stages light up: understanding cards (decisions, action items), plan outline, then the document streaming token-by-token.
5. **3:00–3:30** Switch template ("Email draft" / "Action items") and output language (Hindi → English) → only Plan + Write re-run, understanding reused; show Routing Receipt (which model served each stage).
6. **3:30–3:50** Copy/download/print + "My favorite feature about Fireworks Nexus is…".
7. **3:50–4:00** Closing.

## Limitations & disclaimer

- Demo only — **AI can make mistakes. Review before sharing.** The app extracts and writes only what was said, but outputs should always be checked.
- Live mic uses the browser Web Speech API — Chrome/Edge desktop only; Firefox/Safari users can use Paste Transcript or Samples. Browser recognition listens in your device language (`navigator.language`); the model auto-detects the actual spoken language (including code-mixed Hinglish) from the transcript, and the document is written in that detected language unless you pick another output language.
- Fireworks audio inference is deprecated, so speech-to-text runs in the browser and only text goes to Fireworks.
- No accounts, database, audio storage, diarization or rich-text editor; output is rendered markdown (Copy / Download `.md` / Print).
- Print via the Print button renders a clean document view; browser-menu print (Cmd+P) prints the app view.
- `servedModel` shows the Fireworks model that served the turn (e.g. `deepseek-v4p1-flash-1214-ultrafast`), not `auto`.
