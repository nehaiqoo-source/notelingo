# NoteLingo — Universal Voice → Document Pipeline (Design)

Date: 2026-12-20
Event: Fireworks Ultra-fast Buildathon (submissions due Mon Dec 21, 04:59 UTC)
Supersedes: `2026-12-19-worldwide-clinic-scribe-design.md` (clinical/region packs are removed)

## 1. Intent and why

NoteLingo becomes a **universal, voice-first workspace for everyone** — students, teams, founders, journalists, anyone. You speak naturally in any language (a meeting, a lecture, an interview, a call, an idea) and watch the app work in front of you:

**Capture → Understand → Plan → Write**

Not just transcription. The app first *understands* what was said — language, intent, topics, people, decisions, action items, open questions, tone — then *plans* a document, then *writes* a polished result you can copy, download or print. Every stage and its output stays visible on screen as it happens.

Clinical/doctor/region packs are removed. The product is a general voice-to-document pipeline at an advanced level of understanding.

## 2. Goals

- **G1 Capture.** Live mic transcription (browser Web Speech API) with Speaker A / Speaker B tagging, consult timer, live interim text; paste-transcript and 3 bundled sample transcripts as fallbacks; turns editable/deletable.
- **G2 Visible pipeline.** Four live stage cards — Capture → Understand → Plan → Write — each with status (pending / running / done / error), its own live output, and per-stage timing.
- **G3 Understand.** Structured analysis via Fireworks Nexus Auto: detected language, intent, one-line summary, topics, key points, people, decisions, action items (task/owner/due), open questions, tone.
- **G4 Plan.** Document plan: title, document type, audience, output language, tone, outline (headings + points).
- **G5 Write.** Final polished markdown document streamed token-by-token with a live cursor; actions Copy, Download `.md`, Print.
- **G6 Templates.** Auto, Meeting minutes, Action items, Lecture/study notes, Interview summary, Email/message draft, Clean notes. Template pack = plain data (label, description, plan/write guidance).
- **G7 Languages.** Speech language auto-detected (model detects from transcript; browser mic language selector for recognition) + output language selector: Auto (match speech), English, Hindi, Hinglish, Spanish, Portuguese, German, French. Changing template or output language after a run reuses the cached Understanding and re-runs Plan + Write only.
- **G8 Routing receipt.** Per-stage served model, latency, tokens and totals — proof of Nexus Auto routing (`model: "auto"`).
- **G9 Reliability.** Stale-request gate (old runs never overwrite newer ones), one retry on invalid structured output, friendly error card with Retry, transcript-change stale notice.
- **G10 Hackathon deliverables.** README, demo video script, Nexus screenshots, submission details updated for the new product.

## 3. Non-goals

- No clinical/medical templates, no country/region packs, no patient handouts, no doctor sign-off.
- No accounts, auth, database, audio storage or transcript logging.
- No speaker diarization; speakers come from explicit Speaker A / Speaker B buttons or pasted `Name:` prefixes.
- No partial stage output while the user is still speaking; pipeline runs on demand.
- No rich-text WYSIWYG editor; output is rendered markdown with copy/download/print.
- No PDF generation (browser print-to-PDF is enough).

## 4. Anti-goals

- Inventing facts, people, owners, dates or decisions that were not in the transcript — unknowns are `null` / `[]`, and `actionItems.owner` / `due` stay `null` unless stated.
- Fake progress or fake timings; every stage shows its real state.
- Silent failures — every failed stage shows a friendly message and a Retry action.
- AI-generated voiceover in the demo video (disqualifying).

## 5. Constraints

- Fireworks OpenAI-compatible API at `https://api.fireworks.ai/inference/v1`, `model: process.env.FIREWORKS_MODEL ?? 'auto'`, `FIREWORKS_API_KEY` server-side only.
- Structured stages (`/api/understand`, `/api/plan`) use strict `json_schema` structured output, `temperature: 0.2`, one retry with validation feedback.
- Write stage (`/api/write`) streams tokens (`stream: true`, `temperature: 0.4`) as NDJSON lines: `{"type":"delta","text":"..."}` … final `{"type":"meta", ...}`.
- Speech-to-text stays in the browser (Web Speech API, Chrome/Edge); Fireworks audio inference is deprecated.
- No persistence; state in React memory only.
- Stack: Next.js 15 App Router + React 19 + TypeScript + Tailwind v4 + zod + OpenAI SDK + `react-markdown` + Vitest/jsdom/testing-library.

## 6. Decisions made by the user

- **Pure voice-based app for everyone; no clinical, no region packs.**
- **Staged live pipeline cards** for process visibility.
- **Auto-detect language + output language selector.**

## 7. Data model

```ts
type Speaker = string;                      // "Speaker A" | "Speaker B" | any pasted label | "Speaker"
interface Turn { id: string; speaker: Speaker; text: string }

type TemplateId = 'auto' | 'meeting' | 'actions' | 'lecture' | 'interview' | 'email' | 'clean';
type OutputLanguage = 'auto' | 'en' | 'hi' | 'hinglish' | 'es' | 'pt' | 'de' | 'fr';

type Intent = 'meeting' | 'lecture' | 'interview' | 'call' | 'idea' | 'note' | 'other';

interface Understanding {
  languageName: string;          // e.g. "Hindi (Hinglish)"
  languageCode: string;          // "en" | "hi" | "es" | "pt" | "de" | "fr" | "other"
  intent: Intent;
  summary: string;               // 1–2 sentences
  topics: string[];
  keyPoints: string[];
  people: { name: string; role: string | null }[];
  decisions: string[];
  actionItems: { task: string; owner: string | null; due: string | null }[];
  questions: string[];
  tone: string;
}

interface Plan {
  title: string;
  documentType: string;          // e.g. "Meeting minutes"
  audience: string;
  language: string;              // output language name
  tone: string;
  outline: { heading: string; points: string[] }[];
}

interface StageMeta {
  servedModel: string;
  latencyMs: number;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
}
```

`Understanding` and `Plan` each have a zod schema plus a strict JSON schema (`additionalProperties: false`, all fields required, nullable fields via `anyOf` with `null`) used as Fireworks `response_format`.

## 8. Pipeline and API

Client orchestrates stages sequentially; each stage is one server route:

1. **`POST /api/understand`** body `{ turns: { speaker, text }[] }` → `200 { understanding, meta: StageMeta }`. Errors: `400` invalid request (`{ error, details }`), `500` missing `FIREWORKS_API_KEY`, `502` friendly generation error.
2. **`POST /api/plan`** body `{ turns, understanding, templateId, outputLanguage }` → `200 { plan, meta }`. Same error shape.
3. **`POST /api/write`** body `{ turns, understanding, plan, templateId, outputLanguage }` → `200` NDJSON stream (`Content-Type: application/x-ndjson`): lines `{"type":"delta","text":"..."}` while streaming, final line `{"type":"meta","meta":StageMeta}`; pre-stream failures return normal JSON errors with 400/500/502. Mid-stream failure emits `{"type":"error","error":"..."}` then closes.

Prompts (`lib/prompts.ts`):
- **Understand** — system: expert listener/analyst; analyze transcript, detect language, extract understanding; never invent; null when not stated; JSON only. User: transcript (speaker-labelled) + language hint.
- **Plan** — system: expert document planner; follow the template pack guidance; plan for the requested output language (or the transcript's language when `auto`); never add facts; JSON only. User: transcript + understanding JSON + template guidance + output language.
- **Write** — system: expert writer; produce the final polished markdown document following the plan and template guidance in the requested output language; no preamble/meta commentary; keep every fact grounded in the transcript/understanding; output markdown only. User: transcript + understanding + plan.

Client state machine:
- `stageStatus = { understand, plan, write }: 'pending' | 'running' | 'done' | 'error'`.
- `runPipeline({ reuseUnderstanding?: boolean })`:
  - with `reuseUnderstanding` (template/output-language change after a successful understand): skip understand, run plan → write.
  - otherwise: reset outputs, run understand → plan → write.
  - each request carries a gate id; stale responses are ignored (`createRequestGate`).
  - write stream parsed line-by-line; deltas appended to `documentText`.
- Meta stored per stage: `meta = { understand?: StageMeta, plan?: StageMeta, write?: StageMeta }`.
- Editing/adding/deleting turns after a completed run sets `resultStale`; loading a sample resets everything.

## 9. UI

**Header:** NoteLingo wordmark + tagline ("Speak anything. Watch it understand. Get something great."); **Template** select; **Output language** select; mic/paste/samples mode switch (in left pane header).

**Left pane — TranscriptPane:**
- Live mic: "🎙 Speaker A" / "🎙 Speaker B" toggle buttons, consult timer `⏱ mm:ss`, interim bubble, error banner, unsupported-browser notice.
- Paste: textarea; `Name:`-prefixed lines become labelled turns; unprefixed lines become "Speaker"; Add-to-transcript clears the box.
- Samples: 3 generic consults — (1) English product team meeting (decisions + action items), (2) Hindi/Hinglish startup client call or college lecture, (3) Portuguese/Spanish interview or idea brainstorm.
- Turns list: speaker label, editable textarea, delete.

**Right pane — PipelinePane:**
- Top bar: "Process" title, primary button **"Understand & Write"** (disabled when transcript empty or running), live total timer while running.
- Vertical stepper of four `StageCard`s with status dot (pending gray / running amber pulse / done emerald / error red), title, elapsed time, and body:
  1. **Capture** — live transcript status ("Listening… 12s · 3 turns" / "Transcript ready — N turns, M speakers").
  2. **Understand** — running: spinner + "Reading between the lines…"; done: intent badge, detected-language chip, summary, topic chips, key points, people, decisions, action items (task + owner/due chips or "—"), open questions, tone. Error: message + Retry.
  3. **Plan** — title, document type, audience, output language, tone, outline list.
  4. **Write** — streamed markdown rendered with `react-markdown`, blinking cursor while streaming, "Document ready in X.Xs" chip, actions Copy / Download `.md` / Print, error + Retry.
- Below cards: **Routing Receipt** listing each stage's served model, latency and tokens plus totals ("Served via Nexus Auto" badge).
- Stale notice banner when transcript changed after a run.
- Print-only block: title, date, rendered document markdown.

**Visual direction:** professional editorial workspace — light theme, slate + indigo/violet accent, clean typography, generous spacing, connected stepper line, subtle card shadows, responsive single-column on small screens, focus-visible rings, print stylesheet.

## 10. File structure (target)

```
app/layout.tsx, app/globals.css, app/page.tsx
app/api/understand/route.ts, app/api/plan/route.ts, app/api/write/route.ts
lib/types.ts            — Turn, Understanding, Plan, TemplateId, OutputLanguage, StageMeta, API types
lib/schema.ts           — zod + strict JSON schemas for Understanding, Plan, request bodies
lib/templates.ts        — template packs (auto, meeting, actions, lecture, interview, email, clean) + list/helper
lib/languages.ts        — output language list + labels + prompt names
lib/transcript.ts       — paste parser (Name: prefixes), hasContent, truncateTurns, formatTranscriptForPrompt
lib/samples.ts          — 3 generic sample transcripts
lib/prompts.ts          — buildUnderstandMessages, buildPlanMessages, buildWriteMessages
lib/fireworks.ts        — generateUnderstanding, generatePlan, streamDocument (+ NoteGenerationError, extractJsonObject)
lib/requestGate.ts      — unchanged stale-request guard
hooks/useSpeechRecognition.ts — unchanged API, generic roles ('a' | 'b') or keep doctor/patient? → rename to SpeakerRole = 'a' | 'b'
components/TranscriptPane.tsx, PipelinePane.tsx, StageCard.tsx, UnderstandingCard.tsx, PlanCard.tsx, WriteCard.tsx, RoutingReceipt.tsx
tests/*.test.ts(x)
```

Deleted: `lib/regions/`, `components/OutputPane.tsx`, `components/SignCard.tsx`, `components/PrintNote.tsx`, clinical schemas/prompts/samples/tests, and the old spec's clinical code paths.

## 11. Testing and verification

- Unit: transcript parser with `Name:` prefixes + blanks + unprefixed lines; `truncateTurns`; templates completeness; languages; schema valid/invalid; prompts (template guidance, output language, no-invention, JSON-only).
- Fireworks: `generateUnderstanding`/`generatePlan` happy path + meta + fence extraction + retry once + invalid_output + upstream; `streamDocument` yields deltas then meta, wraps upstream error.
- Routes: `/api/understand` & `/api/plan` status codes (400/500/502/200); `/api/write` streams NDJSON deltas + meta line, pre-stream errors, missing key.
- Hook: existing speech tests adapted to speaker roles (`'a' | 'b'`).
- Components: TranscriptPane (speaker buttons, paste clear, timer, error/unsupported); PipelinePane stage statuses, understanding cards, plan outline, write streaming text + actions; RoutingReceipt; page orchestration (empty disabled, staged run with mocked fetch/NDJSON, stale-request gate, rewrite reuses understanding without calling `/api/understand` again, error + retry, stale transcript notice).
- Manual: live mic in Chrome (English + Hindi), all 3 samples, template switch re-run, output language switch (Hindi speech → English doc), copy/download/print, live Fireworks smoke test for all three routes.

## 12. Demo video plan (≈4 min, own voice, no AI voiceover)

1. **0:00–0:30** Problem: everyone talks and loses it — meetings, lectures, calls, ideas; transcription alone is not enough.
2. **0:30–0:50** Design: visible 4-stage pipeline on Fireworks Nexus Auto; how Nexus was used to build it.
3. **0:50–1:50** Live consult (Hindi/Hinglish or English) with Speaker A/B buttons → transcript fills live.
4. **1:50–3:00** "Understand & Write" → watch stages light up: understanding cards (decisions, action items), plan outline, then document streaming token-by-token.
5. **3:00–3:30** Switch template ("Email draft" / "Action items") and output language (Hindi → English) → only Plan+Write re-run, understanding reused; show routing receipt (which model served each stage).
6. **3:30–3:50** Copy/download/print + "My favorite feature about Fireworks Nexus is…".
7. **3:50–4:00** Closing.

## 13. What is left to the builder

- All UI copy, sample transcript scripts (fictional, realistic), visual polish details, print CSS.
- Exact prompt wording per template pack.
- README rewrite for the new product, screenshots, demo recording, Nexus screenshots and submission.
- Live Fireworks smoke test for all three routes before the demo.
