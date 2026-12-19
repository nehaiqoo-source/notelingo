# NoteLingo — Worldwide AI Clinic Scribe (Design)

Date: 2026-12-19
Event: Fireworks Ultra-fast Buildathon (Dec 14–20, 2026; submissions due Mon Dec 21, 04:59 UTC)
Working name: **NoteLingo** (changeable)
Tagline: *The AI scribe that speaks every clinic's language.*

## 1. Intent and why

Doctors everywhere lose hours after every consultation writing clinical notes, prescriptions and patient instructions by hand. Existing AI scribes (Abridge, Nabla, Suki, Heidi, Nuance DAX) focus mainly on English-speaking, high-income markets. A doctor in India, Brazil, Latin America or non-English Europe is left out: either they type by hand, or they use English-only tools that do not match their local prescription format, coding system or patient language.

Ultra-fast open-weight inference plus Nexus Auto routing makes a different product possible: a scribe that is **worldwide by design** — any consultation language in, country-correct clinical output out — at a cost that a solo doctor or small clinic anywhere can afford.

The hackathon build proves this with a polished, working vertical slice: a live multilingual consultation turned into country-correct notes, prescriptions, codes and patient handouts for four region packs (US, India, Brazil, Germany), with a visible Nexus Auto routing receipt.

## 2. Goals

- **G1 — Live mic capture.** Doctor–patient consultation captured live in the browser with role-tagged transcript, in five consultation languages: English (en-US), Hindi (hi-IN), Spanish (es-ES), Portuguese (pt-BR), German (de-DE).
- **G2 — Country-correct output.** One click produces structured output for four region packs: United States, India, Brazil, Germany — each with its own note format, prescription layout, coding system label and patient-handout language.
- **G3 — "Worldwide" re-render.** The same transcript can be re-rendered into any other region pack without re-recording; switching flags is the demo's signature moment.
- **G4 — Nexus Auto routing receipt.** Every generation shows which model actually served the turn (`response.model`), total latency, token usage, and a "Served via Nexus Auto" badge.
- **G5 — Doctor review and sign.** Output is never auto-final. A "Reviewed & approved by Dr. ___" step gates Export/Print.
- **G6 — Demo reliability.** Transcript paste box and three bundled sample consultations as fallbacks if the mic or browser speech recognition fails on demo day.
- **G7 — Hackathon deliverables.** Public GitHub repo, README with setup and screenshots, 4-minute demo video in the builder's own voice, Nexus usage screenshots, submission form completed.

## 3. Non-goals

- No user accounts, authentication, database or server-side persistence.
- No real EHR/EMR integrations (Epic, athenahealth, NHS systems, etc.).
- No audio recording storage or audio file upload.
- No speaker diarization; roles come from explicit Doctor/Patient buttons (live) or `Doctor:` / `Patient:` line prefixes (paste).
- No real-time partial note generation while the doctor is still speaking; generation runs on demand.
- No drug-interaction database, dosage calculator or diagnosis engine.
- No mobile-native app; desktop web in Chrome/Edge is the demo target.
- No claims of HIPAA/GDPR/DPDP/LGPD certification. Region badges describe the *privacy framing of the template*, not legal certification.

## 4. Anti-goals (failure even if it technically works)

- Suggesting diagnoses or treatments to the doctor as if authoritative; the product documents what the doctor said and decided.
- Auto-signing or auto-sending notes without the doctor's explicit review step.
- Hardcoding outputs for the bundled sample consults — the product must work on arbitrary transcript text.
- Fake data or fake metrics presented as real in the demo.
- AI-generated voiceover in the demo video (explicitly disqualifying per event rules).

## 5. Constraints

- **New project** built during the build week and built with **Fireworks Nexus** (Nexus CLI + `auto` model in the coding agent). Proof: screenshots of Analytics → Usage and Savings with Nexus Account ID visible.
- **Product runtime calls Fireworks** at `https://api.fireworks.ai/inference/v1` with `model: "auto"` (Nexus Auto). `FIREWORKS_API_KEY` stays server-side only.
- **Speech-to-text is not Fireworks.** Fireworks audio inference is deprecated (June 2026). STT is the browser Web Speech API (`webkitSpeechRecognition`), available in Chrome/Edge desktop; no extra API key.
- **Category:** Open-weight only — Nexus Auto is limited to Fireworks-hosted open models (no Anthropic/OpenAI credentials configured).
- **Submission deadline:** Mon, Dec 21, 04:59 UTC (Mon 10:29 AM IST / Sun 8:59 PM PST).
- **Demo video:** ≤5 minutes (aim 4), human speaker explaining in own voice (native language allowed), must include the line "My favorite feature about Fireworks Nexus is…" with an example from the build.

## 6. Approaches considered

**A. Next.js full-stack + browser Web Speech API (chosen).**
One Next.js app. Client captures live transcript with `webkitSpeechRecognition` using the selected recognition language; server route calls Fireworks `auto` with strict JSON-schema structured output. Zero extra infra; live mic works out of the box; fallbacks live in the same UI. Trade-off: Chrome/Edge only; accent accuracy varies; transcript is editable to compensate.

**B. Next.js + local Whisper service (`faster-whisper`).**
Better accuracy, auto language detection, all browsers, offline privacy story. Trade-off: two services to run, model download, fiddly streaming chunk stitching, more moving parts to fail during the demo.

**C. Next.js + cloud streaming STT (Deepgram/AssemblyAI).**
Best real-time accuracy and built-in diarization. Trade-off: extra signup/key/cost, and weakens the "everything on Fireworks" narrative.

**Chosen: A**, because it delivers a real live-mic experience with no extra infrastructure and keeps engineering effort on the product itself: region packs, structured clinical output, routing receipt and polished UI.

## 7. Decisions made by the user

- Product is **worldwide**, not India-only.
- Demo angle: **multi-country + multi-language** — one consult re-rendered across region packs is the proof of "worldwide".
- Input: **live mic** as the primary capture method.
- Build approach: **A** (Next.js + browser STT).
- Track: Indie (solo-friendly) — revisit only if the builder has an existing startup context.

### Builder calls (settled after review — check these while reading)

1. **Language rules (§8.3):** clinical output (note, Rx, codes) is always in the region's clinical language; patient handout is in a separate patient-language selector that defaults per region and can be overridden. Consult language only drives mic recognition and is a prompt hint.
2. **One shared schema with optional region fields (§8.5):** Rx quantity/refills, CPT billing hints (`codes.billingHints`) and India's `doctorRegNo` placeholder live as optional fields in the single strict schema, populated only where the region pack uses them.

## 8. Product design

### 8.1 Core flow (single page at `/`)

1. **Header:** NoteLingo logo, consultation language selector (EN/HI/ES/PT/DE), region selector with flags (🇺🇸 US, 🇮🇳 India, 🇧🇷 Brazil, 🇩🇪 Germany), patient language selector (defaults per region, overridable), input-mode switch (Live Mic / Paste Transcript / Sample Consults).
2. **Left pane — Transcript:** role-tagged turns (Doctor in teal, Patient in amber). Live Mic mode shows two large toggle buttons: "🎙 Doctor" and "🎙 Patient" — whichever is active streams interim results into the transcript with that role. Consult timer. Transcript is editable and turns can be deleted.
3. **Generate:** primary button "Generate note" (enabled once transcript has ≥1 non-empty turn). While generating, show step-wise skeleton and a live timer.
4. **Right pane — Output tabs:**
   - **Note** — region-formatted clinical note rendered from ordered sections.
   - **Prescription** — medication table in the region's layout.
   - **Codes** — suggested ICD-10 / ICD-10-GM / CID-10 codes with confidence chips.
   - **Patient Handout** — plain-language summary, medication instructions, warning signs, follow-up, in the region's patient language.
5. **Worldwide re-render:** flag buttons above the output re-call the API with the same transcript and the newly selected region. No re-recording.
6. **Routing Receipt card:** served model name, total latency ("Note ready in 1.4s"), prompt/completion tokens, region + timestamp, "Served via Nexus Auto" badge.
7. **Doctor review card:** "Reviewed & approved by" checkbox + doctor name field. Export/Print (browser print to PDF) stays disabled until signed.
8. **Footer disclaimer:** demo-only, not medical advice; transcript sent to Fireworks for processing, not stored by this app.

### 8.2 Region packs (4)

Each pack is a data object in code (`lib/regions/`) defining: id, country, flag, default consult language, clinical output language, default patient language, note format label, ordered note section headings, prescription layout hints (whether qty/refills are shown), code system id, whether CPT billing hints are requested, doctor registration-number placeholder (or null), privacy framing label, disclaimer text, and prompt fragments. A pack is data, not code branches — adding a 5th country later is just another object.

| Pack | Note format | Clinical lang | Code system | Prescription layout | Default patient lang | Privacy framing |
|---|---|---|---|---|---|---|
| US | SOAP (Subjective, Objective, Assessment, Plan) | en | ICD-10 + CPT billing hints | Standard US Rx (drug, dose, sig, qty, refills) | en | US · HIPAA-aware template |
| India | NMC-style consultation record | en | ICD-10 | Rx with generic-name emphasis + doctor reg. no. placeholder | hi | India · DPDP-aware template |
| Brazil | Portuguese consultation record | pt-BR | CID-10 | Receituário | pt | Brasil · LGPD-aware template |
| Germany | Arztbrief (structured letter) | de-DE | ICD-10-GM | Privatrezept-style layout | de | Deutschland · DSGVO-aware template |

### 8.3 Language rules (builder call — settled)

Three independent language settings; every combination is valid:

1. **Consult language** (`consultLanguage`) — the language spoken in the room. Controls the mic's recognition language (`en-US`, `hi-IN`, `es-ES`, `pt-BR`, `de-DE`) and is passed to the prompt as a hint (transcripts may be code-mixed, e.g. Hinglish).
2. **Clinical output language** — fixed per region pack: US → English, India → English, Brazil → pt-BR, Germany → de-DE. Applies to `note.sections`, `chiefComplaint`, `vitals`, `medications` clinical fields (name/dose/route/frequency/duration), `codes`, `redFlags`, `followUp`, `disclaimer`.
3. **Patient language** (`patientLanguage`) — explicit UI selector (en, hi, es, pt, de), defaulting to the region pack's default (US: en, India: hi, Brazil: pt, Germany: de). Changing the region resets it to that region's default unless the user overrides it. Applies to `patientHandout` (summary, medicationInstructions, warningSigns, followUp) and `medications[].instructions`.

Consequence: a Hindi consult rendered for a US clinic gives an **English SOAP note + English prescription/codes + Hindi patient handout**; the same transcript switched to Germany gives a **German Arztbrief + German handout** (until the patient language is changed). This makes `patientLanguage` a first-class request field, a header control, and part of every region pack's defaults.

### 8.4 Input modes

- **Live Mic:** `webkitSpeechRecognition` with `continuous = true`, `interimResults = true`, `lang = consultLanguage`. Active-role button toggles recognition; switching roles stops and restarts recognition for the new speaker tag. Final results append a turn; interim text shows live. On recognition end/error, auto-restart if mic is still active; show a clear error banner otherwise.
- **Paste Transcript:** textarea; lines prefixed `Doctor:` / `Patient:` (case-insensitive) become role-tagged turns; other non-empty lines become `unknown`-role turns.
- **Sample Consults:** three bundled, medically plausible, fictional scripts covering different languages and regions — e.g., (1) English: US adult hypertension follow-up; (2) Hindi/Hinglish: child fever and cough at an Indian clinic; (3) Portuguese: Brazil adult sore throat/diabetes follow-up (or Spanish if it demos better). One click loads turns into the transcript.

### 8.5 Structured output contract

`POST /api/notes` request body:

```ts
{
  turns: { role: 'doctor' | 'patient' | 'unknown'; text: string }[];
  regionId: 'us' | 'india' | 'brazil' | 'germany';
  consultLanguage: string; // e.g. 'hi-IN'
  patientLanguage: string; // e.g. 'hi'
}
```

Model response schema (strict `json_schema`, validated with zod on the server):

```ts
{
  patient: { name: string | null; age: string | null; sex: string | null };
  chiefComplaint: string;
  note: {
    format: string;                        // e.g. 'SOAP', 'Arztbrief', 'Receituário'
    sections: { heading: string; body: string }[];  // ordered, clinical output language
  };
  vitals: { label: string; value: string; unit: string }[];
  medications: {
    genericName: string; dose: string; route: string;
    frequency: string; duration: string;
    quantity: string | null;               // shown where region Rx layout uses it
    refills: number | null;                // shown where region Rx layout uses it
    instructions: string;                  // patient language
  }[];
  codes: {
    system: string;                        // 'ICD-10' | 'CID-10' | 'ICD-10-GM'
    items: { code: string; description: string; confidence: 'high' | 'medium' | 'low' }[];
    billingHints: string[];                // US: suggested CPT hints; [] otherwise
  };
  doctorRegNo: string | null;              // India: placeholder string; null otherwise
  patientHandout: {
    language: string;                      // echoes patientLanguage
    summary: string;
    medicationInstructions: string[];
    warningSigns: string[];
    followUp: string;
  };
  redFlags: string[];      // items the doctor should double-check
  followUp: string;
  disclaimer: string;      // region-specific, includes "not medical advice"
}
```

Region-specific details (Rx quantity/refills, CPT hints, doctor registration-number placeholder) are **optional fields in the one shared schema** — populated by the model only where the active region pack uses them, otherwise `null` / `[]`. The renderer shows them only when non-empty; no per-region schema variants.

- One primary Fireworks call per generation (`chat.completions.create`), `temperature` low (≈0.2), `max_tokens` generous enough for the full note, strict JSON schema via `response_format: { type: 'json_schema', json_schema: { name: 'consult_note', strict: true, schema } }`, prompt explicitly instructs JSON output.
- On JSON parse / zod validation failure: one retry with the validation error appended; then a friendly error state with "Try again".
- Prompt instructs: document only what was said, never invent vitals/medications not in the transcript, list unknowns as `null`/empty, mark uncertain codes as low confidence, generic drug names only, never output dosages not stated by the doctor.

API response:

```ts
{
  result: ConsultResult; // validated schema above
  meta: {
    servedModel: string;        // response.model from Fireworks
    latencyMs: number;          // measured server-side around the model call
    usage: { promptTokens: number; completionTokens: number; totalTokens: number };
    regionId: string;
    generatedAt: string;        // ISO timestamp
  };
}
```

### 8.6 Tech stack and structure

- **Next.js 15 (App Router) + TypeScript + Tailwind CSS v4**, single repo. Runs with `npm run dev`; deployable to Vercel.
- **OpenAI SDK** (`openai` npm) pointed at `https://api.fireworks.ai/inference/v1`; model `process.env.FIREWORKS_MODEL ?? 'auto'`.
- **zod** for runtime validation of model output and request bodies.
- Suggested layout:
  - `app/page.tsx` — single-page workspace (client component)
  - `app/api/notes/route.ts` — generation route
  - `lib/fireworks.ts` — client + call wrapper
  - `lib/regions/*.ts` — region packs + index
  - `lib/schema.ts` — zod schemas + JSON schema for structured output
  - `lib/prompt.ts` — prompt builder (region pack + turns + languages)
  - `lib/transcript.ts` — paste parser, turn helpers
  - `lib/samples.ts` — bundled sample consults
  - `components/*` — TranscriptPane, OutputPane, RoutingReceipt, SignCard, RegionBar, MicControls
  - `tests/*` — unit + route tests (Vitest)
- **Env:** `FIREWORKS_API_KEY` (required), `FIREWORKS_MODEL` (default `auto`), optional `FIREWORKS_BASE_URL`.
- **Privacy:** no persistence; transcript and results live in React state only; no transcript logging on the server.

### 8.7 Visual direction

Clean clinical-modern, high contrast, light theme. Region accents (e.g., US blue, India saffron, Brazil green, Germany graphite). Role-colored transcript bubbles with interim text visibly "live". Codes in monospace. Skeleton-to-content reveal so the speed feels tangible. Print stylesheet for the signed note. Avoid generic dashboard-template look.

### 8.8 Error and edge handling

- Mic unsupported / permission denied → banner with guidance + auto-fallback suggestion to Paste Transcript.
- Empty transcript → Generate disabled with hint.
- Fireworks error / timeout (30s) → friendly banner + "Try again" preserving transcript.
- Very long transcript → truncate to a safe token budget with a visible notice (unlikely in demo).
- `servedModel` missing → show "auto" placeholder.

## 9. Testing and verification

- Unit: transcript paste parser (role prefixes, blank lines, unknown lines); region pack completeness; schema validation accepts sample outputs and rejects malformed ones.
- Route: mocked Fireworks client — happy path returns validated result + meta; invalid JSON triggers exactly one retry; second failure returns friendly error; missing API key returns clear config error.
- Live smoke check (manual or env-gated): one real call with `model: auto` against Fireworks using a sample consult, verifying `response.model`, latency and schema adherence.
- End-to-end manual checklist: live mic in at least English + Hindi; generate for each of the 4 regions from the same transcript; sign gate blocks export until checked; print view renders cleanly.

## 10. Demo video plan (≈4 min, own voice, no AI voiceover)

1. **0:00–0:30** Problem and who it affects (doctors everywhere, non-English markets left out by existing scribes).
2. **0:30–0:50** Design and how Fireworks Nexus (`auto`, open models, ultra-fast) was used to build it, plus runtime Nexus Auto use.
3. **0:50–1:50** Live consult in Hindi/Hinglish with the mic (Doctor/Patient buttons) → transcript fills live.
4. **1:50–2:30** Generate → note ready in ~1–2s → walk through Note, Prescription, Codes, Patient Handout tabs → doctor signs.
5. **2:30–3:15** Switch flags: same transcript re-rendered for US → Brazil → Germany (formats, codes, handout languages change).
6. **3:15–3:45** Routing receipt + "My favorite feature about Fireworks Nexus is…" with a concrete example from the build.
7. **3:45–4:00** Disclaimer + closing.

## 11. Hackathon deliverables checklist

- Public GitHub repo with README (what, screenshots, setup, architecture, how Nexus/Nexus Auto is used, limitations/disclaimer).
- Built using Nexus CLI with a coding agent (`nexus claude` / `nexus codex` / `nexus opencode`) on model `auto`, open-models-only category.
- Nexus Account ID + usage note; two screenshots: Analytics → Usage (dates, tokens, models) and Savings (7 days) with Account ID visible, keys/email/billing hidden.
- One demo video (≤5 min, human voice, own language allowed, includes the favorite-feature line).
- Project description ≤180 characters: users, problem, solution.
- Social profiles filled (mark missing ones).
- Track: Indie. Category: Open-weight only.

## 12. What is left to the builder

- Working name finalization and all UI copy.
- Exact wording of system/user prompts per region pack, including the no-invention guardrails.
- Three sample consultation scripts (fictional patients, medically plausible, non-prescriptive).
- Visual polish, icons/flags rendering, responsive layout details, print stylesheet.
- README writing, screenshots, demo recording and editing (human voice).
- Deployment target choice (local demo is acceptable; Vercel optional).
