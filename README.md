# NoteLingo: Speak anything. Watch it understand. Get something great.

NoteLingo turns speech into a finished document. You talk about a meeting, a lecture, an interview, a client call or an idea, and the app shows its work as it goes: Capture, Understand, Plan, Write.

It does more than transcribe. It reads what was said (language, intent, topics, people, decisions, action items, open questions, tone), plans a document, then streams a polished markdown file you can copy, download or print.

Built for the **Fireworks Ultra-fast Buildathon** (Dec 14 to 20, 2026). Indie track, Open-weight only category, powered by **Fireworks Nexus Auto** (`model: "auto"`).

> **Demo only. AI can make mistakes, so review before sharing.** Transcripts go to Fireworks for processing and this app does not store them.

---

## What it does

1. **Capture.** A full-body living-portrait agent named **Mina** sits in the capture pane where the mic button used to be. She reacts to the app: voice rings and an attentive face while you speak, thinking eyes while she works out what you meant, an animated pen on her tablet while your note streams, and sparkles when the note is done. Press **Start speaking** and the words appear live at the bottom of the transcript as you talk. When you stop the mic, or pause for about a second and a half, NoteLingo writes the corrected version into the note tab on its own (Chrome or Edge, Web Speech API). The Upload Audio tab takes an mp3, wav, m4a or webm file, transcribes it in the browser with Whisper (multilingual, no extra API key), and writes the corrected note automatically. You can also paste text, one line per sentence or paragraph, or load one of three sample transcripts: an English team meeting, a Hindi/Hinglish client call, and a Portuguese lecture.
2. **Understand.** Fireworks `auto` returns structured understanding: detected language, intent, summary, topics, key points, people, decisions, action items (task, owner, due), open questions, tone.
3. **Plan.** A short document plan: title, document type, audience, output language, tone and outline.
4. **Write.** The final markdown streams in token by token with a live cursor, a speed chip, and Copy, Download `.md` and Print actions. The write prompt follows the Humanizer skill (github.com/blader/humanizer): plain direct sentences, no em dashes, no stock AI words, no chatbot phrases, sentence-case headings, straight quotes. The output check flags those tells if they slip through.
5. **Templates.** Auto, Meeting minutes, Action items, Lecture notes, Interview summary, Email draft, Clean notes.
6. **Output languages.** Auto (match the speech), English, Hindi, Hinglish, Spanish, Portuguese, German, French. Speak Hindi or Hinglish and get an English document, or any other language you pick.
7. **Rewrite without re-listening.** Changing the template or output language after a run skips Understand and re-runs only Plan and Write.
8. **Routing Receipt.** Shows the model that served each stage, its latency and tokens, the totals, a "Served via Nexus Auto" badge and the prompt version.
9. **Reliability.** A stale-request gate stops an old run from overwriting a newer one. A new run cancels the one in flight with `AbortController`. Invalid structured output gets one retry. Every stage shows a clear error with a Retry button, edits to the transcript show a stale notice, and a write stream that ends without its meta event counts as interrupted.
10. **Long transcripts keep their context.** Above about 12k characters, older turns are summarized by Fireworks (`/api/summarize`) into an earlier-context summary that goes through Understand, Plan and Write. If that summary fails, the app falls back to the recent transcript and says so.
11. **Privacy and safety.** The Redact PII before sending toggle masks emails, phones, cards and ID numbers in the browser before any text leaves it. A consent notice sits by the mic. A deterministic output check flags PII leaks when redaction is on, AI meta-commentary, chatbot phrases, em dashes, stock AI words, curly quotes, unclosed code fences, and empty or very short output. Prompts are versioned.
12. **Observability.** A live pipeline timeline (run started, summarize, understand, plan, first token, write done with model, latency and tokens), a time-to-first-words chip, per-stage elapsed times, a slow-stage note after 3 seconds, and an `aria-live` status region.

## Screenshots

_Add screenshots of the live transcript, Understanding cards, Plan outline, streaming document and Routing Receipt here before submitting._

## Quickstart

Requirements: Node.js 22 or newer (built on Node 26), npm, and Chrome or Edge for the live mic.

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
| `FIREWORKS_API_KEY` | yes | none | Server-side only; never exposed to the browser |
| `FIREWORKS_MODEL` | no | `auto` | Nexus Auto routes each turn to the best available model |
| `FIREWORKS_BASE_URL` | no | `https://api.fireworks.ai/inference/v1` | Fireworks OpenAI-compatible endpoint |

### Tests and build

```bash
npm test        # Vitest: 142 tests (unit, API routes, hook and component tests)
npm run build   # production build
```

## Architecture

```
Browser (Chrome/Edge)
  ├─ Web Speech API → live plain-text transcript (single mic button; language auto-detected)
  ├─ Paste parser / 3 sample transcripts
  └─ React state only: no storage, no cookies, no database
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

- `lib/templates.ts`: template packs as plain data (label, description, plan and write guidance)
- `lib/languages.ts`: output language list and prompt names
- `lib/schema.ts`: zod schemas and strict JSON schemas sent to Fireworks structured outputs
- `lib/prompts.ts`: understand, plan, write and summarize prompts with no-invention and humanizer guardrails
- `lib/outputCheck.ts`: deterministic output check, including humanizer tells
- `lib/fireworks.ts`: `generateUnderstanding`, `generatePlan`, `streamDocument`, `summarizeTranscript`, JSON-fence extraction, retry-once, routing meta
- `app/api/understand|plan|write|summarize/route.ts`: validation, key checks, friendly error mapping, NDJSON streaming
- `hooks/useSpeechRecognition.ts`: Web Speech API wrapper (start and stop, auto-restart, error mapping)
- `components/PipelinePane.tsx` plus `StageCard`, `UnderstandingCard`, `PlanCard`, `WriteCard`, `RoutingReceipt`: the visible process
- `app/page.tsx`: NoteLingo workspace (orchestration, streaming NDJSON client, stale-request gate, rewrite with reused understanding)
- `components/MinaAgent.tsx`, `components/NotesAssistant.tsx` and `public/living-portrait.js`: the full-body living-portrait character (Mina), her reactions to app states, and the WebGL portrait engine

### API contracts

| Route | Body | Response |
|---|---|---|
| `POST /api/summarize` | `{ turns: { text }[] }` | `{ summary, meta }`, used only when older turns are split off a long transcript |
| `POST /api/understand` | `{ turns, contextSummary? }` | `{ understanding, meta }` |
| `POST /api/plan` | `{ turns, understanding, templateId, outputLanguage, contextSummary? }` | `{ plan, meta }` |
| `POST /api/write` | `{ turns, understanding, plan, templateId, outputLanguage, contextSummary?, adjustment? }` | NDJSON stream: `{"type":"delta","text":"…"}` … `{"type":"meta","meta":{…}}` (or `{"type":"error","error":"…"}`) |

`meta = { servedModel, latencyMs, usage: { promptTokens, completionTokens, totalTokens } }`. Requests are capped at 200,000 transcript characters on the server, and `/api/write` stops streaming when the client aborts the request.

## Guide-aligned engineering (Deepgram Voice AI Agents guide)

The architecture follows the production practices in Deepgram's *Definitive Guide to Voice AI Agents* (2026):

| Guide principle | Where it lives in NoteLingo |
|---|---|
| Event-driven lifecycle and state signaling | 4-stage pipeline with explicit statuses (`pending/running/done/error`), `aria-live` status, live timeline |
| Meta-communication and no dead air | Stage status lines, ticking total timer, slow-stage note ("Still working. Nexus Auto is on it…") after 3s |
| Interruption-first and barge-in | New runs abort the in-flight run via `AbortController`; the client cancels the stream and the server stops enqueuing |
| Latency as UX | Time-to-first-words chip, per-stage latency, total wall time in the Routing Receipt |
| Summarize older context instead of truncating it | `splitTranscriptForContext` and `/api/summarize`, with the summary reused by all stages |
| Multilingual continuity and localization | Language auto-detected by Understand (no manual picker), output defaults to the detected language, native-phrasing instruction in Write |
| Layered guardrails (input, reasoning, output) | PII redaction before sending, no-invention and Humanizer (github.com/blader/humanizer) prompt guardrails, deterministic output check |
| Consent and AI disclosure | Consent notice in the capture pane, footer disclaimer |
| Prompt-as-code and versioning | `PROMPT_VERSION` stamped in every system prompt and shown in the Routing Receipt |
| Observability and telemetry | Pipeline timeline events, per-stage served model, latency and tokens, output-check warnings |
| Graceful degradation | Summarize failure falls back to the recent transcript with a warning; every stage shows a friendly error and Retry |
| Data minimization | No audio storage, no transcript persistence, server-side input caps |

## How Fireworks Nexus is used

**While building:** the project was built with the Fireworks Nexus CLI and a coding agent on model `auto` (open-models-only category):

```bash
curl -fsSL https://nexus.fireworks.ai/install.sh | bash
nexus login
nexus opencode      # or: nexus claude / nexus codex
```

Select **Nexus Auto** (`auto`) as the model, and restrict it to Fireworks-hosted open models to stay in the **Open-weight only** category.

**At runtime:** every pipeline stage calls Fireworks with `model: "auto"`. Easy turns can go to fast open models, and harder turns route to stronger models automatically. The **Routing Receipt** shows the model that actually served each stage (`response.model`), its latency and tokens, so you can see Nexus Auto at work inside the product.

**Submission proof:** take two screenshots from your Nexus account with the Nexus Account ID visible (hide keys, email and billing):

1. Analytics → Usage: dates, total tokens and model names for build week.
2. Savings: last 7 days of savings and spend.

## Demo video outline (about 4 minutes, own voice, no AI voiceover)

1. **0:00 to 0:30** Problem: people talk and the details get lost. Meetings, lectures, calls and ideas all end up as messy notes.
2. **0:30 to 0:50** Design: the visible Capture, Understand, Plan, Write pipeline on Fireworks Nexus Auto, and how Nexus was used to build it.
3. **0:50 to 1:50** Press Start speaking and talk in Hindi, Hinglish or English. The transcript fills live with a timer, Mina reacts as you speak, and the language is detected for you.
4. **1:50 to 3:00** Press "Understand & Write". The stages light up: understanding cards (decisions, action items), the plan outline, then the document streaming token by token while Mina writes on her tablet.
5. **3:00 to 3:30** Switch template ("Email draft" or "Action items") and output language (Hindi to English). Only Plan and Write re-run because the understanding is reused. Show the Routing Receipt with the model that served each stage.
6. **3:30 to 3:50** Copy, download or print the note, then say "My favorite feature about Fireworks Nexus is…".
7. **3:50 to 4:00** Closing.

## Limitations and disclaimer

- Demo only. **AI can make mistakes, so review before sharing.** The app extracts and writes only what was said, but check the output before you send it anywhere.
- The live mic uses the browser Web Speech API, so it works on desktop Chrome and Edge only. Firefox and Safari users can use Paste or Samples. Browser recognition listens in your device language (`navigator.language`). The model detects the actual spoken language, including code-mixed Hinglish, from the transcript, and writes the document in that language unless you pick another one.
- Fireworks audio inference is deprecated, so speech-to-text runs in the browser and only text goes to Fireworks.
- No accounts, database, audio storage, diarization or rich-text editor. The output is rendered markdown with Copy, Download `.md` and Print.
- The Print button renders a clean document view. Browser-menu print (Cmd+P) prints the app view.
- `servedModel` shows the Fireworks model that served the turn (for example `deepseek-v4p1-flash-1214-ultrafast`), not `auto`.
