# NoteLingo — Worldwide AI Clinic Scribe Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single-page web app where a live multilingual doctor–patient consultation becomes country-correct clinical notes, prescriptions, codes and patient handouts for US, India, Brazil and Germany, powered by Fireworks Nexus Auto (`model: "auto"`), with a visible routing receipt and doctor sign-off gate.

**Architecture:** One Next.js 15 App Router app. The browser captures speech with the Web Speech API (Chrome/Edge) into role-tagged transcript turns (or paste/sample fallbacks). A server route sends the transcript plus region/language settings to Fireworks' OpenAI-compatible API using strict JSON-schema structured output; region packs are plain data objects that control language, format, code system and prompt guidance. No database, no auth, no transcript logging.

**Tech Stack:** Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS v4, OpenAI SDK (`openai`), zod, Vitest (+ jsdom, @testing-library/react for component tests).

**Spec:** `docs/superpowers/specs/2026-12-19-worldwide-clinic-scribe-design.md`

## Global Constraints

- New project; built with Fireworks Nexus CLI on model `auto` (coding agent), runtime calls Fireworks at `https://api.fireworks.ai/inference/v1` with `model: process.env.FIREWORKS_MODEL ?? 'auto'`.
- Env vars: `FIREWORKS_API_KEY` (required, server-side only, never exposed to client), `FIREWORKS_MODEL` (default `auto`), `FIREWORKS_BASE_URL` (default `https://api.fireworks.ai/inference/v1`).
- Region ids: `us` | `india` | `brazil` | `germany`. Consult languages: `en-US` | `hi-IN` | `es-ES` | `pt-BR` | `de-DE`. Patient languages: `en` | `hi` | `es` | `pt` | `de`.
- Clinical output language per region: US → `en`, India → `en`, Brazil → `pt-BR`, Germany → `de-DE`. Default patient language per region: US → `en`, India → `hi`, Brazil → `pt`, Germany → `de`. Code systems: US `ICD-10` (+ CPT billing hints), India `ICD-10`, Brazil `CID-10`, Germany `ICD-10-GM`.
- Fireworks call: `chat.completions.create`, `temperature: 0.2`, `max_tokens: 4096`, `response_format: { type: 'json_schema', json_schema: { name: 'consult_note', strict: true, schema: consultResultJsonSchema } }`, 30s timeout.
- Invalid model output → exactly one retry with validation feedback → then friendly error.
- No persistence/logging of transcripts or results; state lives in React memory only. No auth, no database, no EHR integrations, no audio upload.
- UI copy: footer `Demo only — not medical advice.`; receipt badge `Served via Nexus Auto`; sign-off label `Reviewed & approved by`.
- Print/Export stays disabled until doctor sign checkbox is checked and doctor name is non-empty.
- Track: Indie. Category: Open-weight only.

## Review Focus

Failure modes the spec implies but does not spell out; each has a test pinned in the owning task.

1. **Mixed-language consult** (Hindi/Hinglish speech at a US clinic): clinical note/Rx/codes in English, patient handout in the selected patient language (default `hi` for India, `en` for US, overridable). Pinned in Task 5 prompt test and Task 9 output test.
2. **Model wraps JSON in markdown fences or prose** despite schema: parser must extract the JSON object before zod validation. Pinned in Task 6 test.
3. **Mic permission denied / browser unsupported** (Safari, Firefox): clear error banner + paste fallback, never a silent dead mic button. Pinned in Task 8 hook test.
4. **Stale generation overwrites a newer region switch**: only the latest request id may update results. Pinned in Task 7 gate test + Task 9 page test.
5. **Empty/whitespace transcript or blank turn**: Generate stays disabled and no API call is made. Pinned in Task 3 test and Task 8 UI test.

---

## File Structure

```
package.json, tsconfig.json, next.config.ts, postcss.config.mjs, vitest.config.ts, .gitignore, .env.example
app/layout.tsx, app/globals.css, app/page.tsx, app/api/notes/route.ts
lib/types.ts          — shared TS types (RegionId, Turn, ConsultResult, NotesRequest/Response, RegionPack, ...)
lib/schema.ts         — zod schemas + consultResultJsonSchema (strict JSON schema for Fireworks)
lib/regions/{us,india,brazil,germany}.ts, lib/regions/index.ts — region packs as data
lib/transcript.ts     — paste parser, hasContent, formatTranscriptForPrompt
lib/samples.ts        — 3 bundled sample consults
lib/prompt.ts         — buildMessages(...)
lib/fireworks.ts      — generateConsultNote(input, deps)
lib/requestGate.ts    — stale-request guard
hooks/useSpeechRecognition.ts — Web Speech API wrapper
components/RegionBar.tsx, TranscriptPane.tsx, OutputPane.tsx, RoutingReceipt.tsx, SignCard.tsx
tests/*.test.ts(x)    — Vitest tests
```

---

### Task 1: Scaffold Next.js app, tooling, git

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `app/layout.tsx`, `app/globals.css`, `app/page.tsx`, `tests/smoke.test.ts`

**Interfaces:**
- Produces: working `npm run dev`, `npm run build`, `npm test` (Vitest), path alias `@/*` → repo root.

- [ ] **Step 1: Init git and install dependencies**

```bash
cd /Users/ankitkhandelwal/fireworks
git init
npm init -y
npm install next@15 react@19 react-dom@19 openai zod
npm install -D typescript @types/node @types/react @types/react-dom tailwindcss @tailwindcss/postcss postcss vitest jsdom @testing-library/react
```

- [ ] **Step 2: Write config files**

- `package.json` scripts: `"dev": "next dev"`, `"build": "next build"`, `"start": "next start"`, `"test": "vitest run"`.
- `tsconfig.json`: Next.js defaults with `"strict": true`, `"jsx": "preserve"`, `"moduleResolution": "bundler"`, `"plugins": [{"name": "next"}]`, paths `"@/*": ["./*"]`.
- `next.config.ts`: `const nextConfig: NextConfig = {}; export default nextConfig;`
- `postcss.config.mjs`: `export default { plugins: { '@tailwindcss/postcss': {} } };`
- `vitest.config.ts`: `defineConfig({ resolve: { alias: { '@': path.resolve(__dirname) } }, esbuild: { jsx: 'automatic' }, test: { environment: 'node' } })`.
- `.gitignore`: `node_modules`, `.next`, `.env*` (but `!.env.example`), `*.tsbuildinfo`.
- `.env.example`: `FIREWORKS_API_KEY=` / `FIREWORKS_MODEL=auto`.
- `app/globals.css`: `@import "tailwindcss";`
- `app/layout.tsx`: root HTML layout, `<html lang="en">`, imports `./globals.css`, metadata title `NoteLingo — Worldwide AI Clinic Scribe`.
- `app/page.tsx`: placeholder `<main>NoteLingo</main>`.

- [ ] **Step 3: Smoke test**

`tests/smoke.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
describe('toolchain', () => { it('runs vitest', () => { expect(1 + 1).toBe(2); }); });
```

- [ ] **Step 4: Verify**

Run: `npm test` → 1 passing. Run: `npm run build` → build succeeds.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore: scaffold Next.js app with Tailwind and Vitest"
```

---

### Task 2: Shared types, zod schemas, strict JSON schema

**Files:**
- Create: `lib/types.ts`, `lib/schema.ts`
- Test: `tests/schema.test.ts`

**Interfaces:**
- Produces (in `lib/types.ts`):
  - `type RegionId = 'us' | 'india' | 'brazil' | 'germany'`
  - `type ConsultLanguage = 'en-US' | 'hi-IN' | 'es-ES' | 'pt-BR' | 'de-DE'`
  - `type PatientLanguage = 'en' | 'hi' | 'es' | 'pt' | 'de'`
  - `type TurnRole = 'doctor' | 'patient' | 'unknown'`
  - `interface Turn { id: string; role: TurnRole; text: string }`
  - `interface ConsultResult { patient: { name: string | null; age: string | null; sex: string | null }; chiefComplaint: string; note: { format: string; sections: { heading: string; body: string }[] }; vitals: { label: string; value: string; unit: string }[]; medications: { genericName: string; dose: string; route: string; frequency: string; duration: string; quantity: string | null; refills: number | null; instructions: string }[]; codes: { system: string; items: { code: string; description: string; confidence: 'high' | 'medium' | 'low' }[]; billingHints: string[] }; doctorRegNo: string | null; patientHandout: { language: string; summary: string; medicationInstructions: string[]; warningSigns: string[]; followUp: string }; redFlags: string[]; followUp: string; disclaimer: string }`
  - `interface NotesRequest { turns: { role: TurnRole; text: string }[]; regionId: RegionId; consultLanguage: ConsultLanguage; patientLanguage: PatientLanguage }`
  - `interface NotesMeta { servedModel: string; latencyMs: number; usage: { promptTokens: number; completionTokens: number; totalTokens: number }; regionId: RegionId; generatedAt: string }`
  - `interface NotesResponse { result: ConsultResult; meta: NotesMeta }`
  - `interface RegionPack { id: RegionId; country: string; flag: string; label: string; clinicalLanguage: 'en' | 'pt-BR' | 'de-DE'; defaultConsultLanguage: ConsultLanguage; defaultPatientLanguage: PatientLanguage; noteFormatLabel: string; sectionHeadings: string[]; codeSystem: 'ICD-10' | 'CID-10' | 'ICD-10-GM' | string; includeCptHints: boolean; rxShowsQuantity: boolean; doctorRegNoPlaceholder: string | null; privacyLabel: string; disclaimer: string; promptGuidance: string }` (use `codeSystem: 'ICD-10' | 'CID-10' | 'ICD-10-GM'`)
  - `interface SampleConsult { id: string; title: string; regionId: RegionId; consultLanguage: ConsultLanguage; patientLanguage: PatientLanguage; turns: Turn[] }`
  - `type ChatRole = 'system' | 'user' | 'assistant'`; `interface ChatMessage { role: ChatRole; content: string }`
  - `interface ChatCompletionLike { model: string; choices: { message: { content: string | null } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null }`
  - `type ChatCompleter = (params: Record<string, unknown>) => Promise<ChatCompletionLike>`
- Produces (in `lib/schema.ts`): `consultResultSchema` (zod), `notesRequestSchema`, `consultResultJsonSchema` (plain strict JSON schema object matching the spec §8.5, `additionalProperties: false` on every object, all fields required, nullable fields expressed as `type: ['string','null']` / `['integer','null']`).

- [ ] **Step 1: Write failing tests** `tests/schema.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { consultResultJsonSchema, consultResultSchema, notesRequestSchema } from '@/lib/schema';

const valid = {
  patient: { name: 'Ramesh', age: '34', sex: 'male' },
  chiefComplaint: 'Fever for 2 days',
  note: { format: 'SOAP', sections: [{ heading: 'Subjective', body: '...' }] },
  vitals: [{ label: 'Temp', value: '101', unit: 'F' }],
  medications: [{ genericName: 'paracetamol', dose: '500mg', route: 'oral', frequency: 'TDS', duration: '3 days', quantity: null, refills: null, instructions: 'खाने के बाद' }],
  codes: { system: 'ICD-10', items: [{ code: 'R50.9', description: 'Fever, unspecified', confidence: 'high' }], billingHints: [] },
  doctorRegNo: null,
  patientHandout: { language: 'hi', summary: '...', medicationInstructions: ['...'], warningSigns: ['...'], followUp: '...' },
  redFlags: [],
  followUp: 'Review in 3 days',
  disclaimer: 'Not medical advice.',
};

describe('consultResultSchema', () => {
  it('accepts a valid result', () => { expect(consultResultSchema.parse(valid)).toEqual(valid); });
  it('rejects wrong confidence', () => {
    const bad = structuredClone(valid); (bad.codes.items[0] as any).confidence = 'certain';
    expect(() => consultResultSchema.parse(bad)).toThrow();
  });
  it('rejects missing disclaimer', () => {
    const { disclaimer, ...rest } = valid as any;
    expect(() => consultResultSchema.parse(rest)).toThrow();
  });
});

describe('notesRequestSchema', () => {
  it('rejects empty turns', () => {
    expect(notesRequestSchema.safeParse({ turns: [], regionId: 'us', consultLanguage: 'en-US', patientLanguage: 'en' }).success).toBe(false);
  });
  it('rejects whitespace-only turn text', () => {
    expect(notesRequestSchema.safeParse({ turns: [{ role: 'doctor', text: '   ' }], regionId: 'us', consultLanguage: 'en-US', patientLanguage: 'en' }).success).toBe(false);
  });
  it('accepts a valid request', () => {
    expect(notesRequestSchema.safeParse({ turns: [{ role: 'doctor', text: 'Hello' }], regionId: 'india', consultLanguage: 'hi-IN', patientLanguage: 'hi' }).success).toBe(true);
  });
});

describe('consultResultJsonSchema', () => {
  it('is strict everywhere', () => {
    const walk = (n: any) => {
      if (!n || typeof n !== 'object') return;
      if (n.type === 'object') expect(n.additionalProperties).toBe(false);
      Object.values(n.properties ?? {}).forEach(walk);
      if (n.items) walk(n.items);
    };
    walk(consultResultJsonSchema);
  });
});
```

- [ ] **Step 2: Run tests, verify failure** — `npm test` → module not found.

- [ ] **Step 3: Implement `lib/types.ts` and `lib/schema.ts`** per Interfaces. `consultResultJsonSchema` mirrors the zod shape: all keys in `required`, nullable fields via `anyOf`/`type: ['string','null']`, `refills` integer-or-null, `confidence` enum, `billingHints` array of strings.

- [ ] **Step 4: Run tests, verify pass** — `npm test` all green.

- [ ] **Step 5: Commit** — `git add lib tests && git commit -m "feat: add shared types and consult result schemas"`

---

### Task 3: Transcript utilities and sample consults

**Files:**
- Create: `lib/transcript.ts`, `lib/samples.ts`
- Test: `tests/transcript.test.ts`, `tests/samples.test.ts`

**Interfaces:**
- `parsePastedTranscript(text: string): Turn[]` — splits lines; trims; skips blanks; prefix `doctor:`/`dr:`/`dr.:` (case-insensitive, optional space) → `doctor`, `patient:`/`pt:`/`patient :` → `patient`, otherwise `unknown`; strips prefix; `id` = `turn-${index}`; returns turns in order.
- `hasContent(turns: { text: string }[]): boolean` — true iff some turn has non-whitespace text.
- `formatTranscriptForPrompt(turns: { role: TurnRole; text: string }[]): string` — one line per turn: `Doctor: ...` / `Patient: ...` / `Speaker: ...`.
- `SAMPLE_CONSULTS: SampleConsult[]` (3 items):
  1. `us-hypertension` — title "US · Hypertension follow-up (English)", regionId `us`, consultLanguage `en-US`, patientLanguage `en`, 6–8 turns (58yo male, BP 148/92, on amlodipine 5mg, doctor increases dose, lifestyle advice, follow-up 4 weeks).
  2. `india-child-fever` — title "India · Child fever (Hindi/Hinglish)", regionId `india`, consultLanguage `hi-IN`, patientLanguage `hi`, 6–8 turns in Hinglish (child 4yo, 2 days fever 101°F, cough, doctor advises paracetamol syrup and review in 48h).
  3. `brazil-sore-throat` — title "Brasil · Dor de garganta (Português)", regionId `brazil`, consultLanguage `pt-BR`, patientLanguage `pt`, 6–8 turns in Portuguese (adult sore throat, fever, amoxicillin, gargle, follow-up).
  Fictional patients only; doctor states any medication/dosage so the model never has to invent.

- [ ] **Step 1: Write failing tests** `tests/transcript.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { formatTranscriptForPrompt, hasContent, parsePastedTranscript } from '@/lib/transcript';

describe('parsePastedTranscript', () => {
  it('tags doctor and patient prefixes case-insensitively', () => {
    const turns = parsePastedTranscript('Doctor: How long is the fever?\npatient : Two days\nPT: 101 F');
    expect(turns.map(t => [t.role, t.text])).toEqual([
      ['doctor', 'How long is the fever?'],
      ['patient', 'Two days'],
      ['patient', '101 F'],
    ]);
  });
  it('marks unprefixed lines as unknown and skips blanks', () => {
    const turns = parsePastedTranscript('\n  just talking  \n\nDr.: follow up in 2 days');
    expect(turns.map(t => [t.role, t.text])).toEqual([['unknown', 'just talking'], ['doctor', 'follow up in 2 days']]);
  });
  it('returns empty for whitespace input', () => {
    expect(parsePastedTranscript('   \n  ')).toEqual([]);
  });
});

describe('hasContent', () => {
  it('is false for empty or whitespace turns', () => {
    expect(hasContent([])).toBe(false);
    expect(hasContent([{ text: '  ' }])).toBe(false);
    expect(hasContent([{ text: 'x' }])).toBe(true);
  });
});

describe('formatTranscriptForPrompt', () => {
  it('labels roles', () => {
    expect(formatTranscriptForPrompt([
      { role: 'doctor', text: 'Hi' }, { role: 'patient', text: 'Hello' }, { role: 'unknown', text: 'Hmm' },
    ])).toBe('Doctor: Hi\nPatient: Hello\nSpeaker: Hmm');
  });
});
```

`tests/samples.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { SAMPLE_CONSULTS } from '@/lib/samples';
import { notesRequestSchema } from '@/lib/schema';

describe('SAMPLE_CONSULTS', () => {
  it('has 3 samples covering 3 regions and languages', () => {
    expect(SAMPLE_CONSULTS).toHaveLength(3);
    expect(new Set(SAMPLE_CONSULTS.map(s => s.regionId)).size).toBe(3);
    expect(new Set(SAMPLE_CONSULTS.map(s => s.consultLanguage)).size).toBe(3);
  });
  it('every sample is a valid notes request with doctor and patient turns', () => {
    for (const s of SAMPLE_CONSULTS) {
      expect(notesRequestSchema.safeParse({ turns: s.turns, regionId: s.regionId, consultLanguage: s.consultLanguage, patientLanguage: s.patientLanguage }).success).toBe(true);
      expect(s.turns.some(t => t.role === 'doctor')).toBe(true);
      expect(s.turns.some(t => t.role === 'patient')).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement `lib/transcript.ts` and `lib/samples.ts`.**
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add lib tests && git commit -m "feat: add transcript parser and sample consults"`

---

### Task 4: Region packs

**Files:**
- Create: `lib/regions/us.ts`, `lib/regions/india.ts`, `lib/regions/brazil.ts`, `lib/regions/germany.ts`, `lib/regions/index.ts`
- Test: `tests/regions.test.ts`

**Interfaces:**
- Each file exports `export const us: RegionPack` (etc.). `lib/regions/index.ts` exports `REGIONS: Record<RegionId, RegionPack>`, `REGION_LIST: RegionPack[]` (order us, india, brazil, germany), `getRegion(id: RegionId): RegionPack`.
- Exact pack values (builder call — keep verbatim):

| Field | us | india | brazil | germany |
|---|---|---|---|---|
| country / flag / label | United States / 🇺🇸 / US | India / 🇮🇳 / India | Brasil / 🇧🇷 / Brazil | Deutschland / 🇩🇪 / Germany |
| clinicalLanguage | en | en | pt-BR | de-DE |
| defaultConsultLanguage | en-US | hi-IN | pt-BR | de-DE |
| defaultPatientLanguage | en | hi | pt | de |
| noteFormatLabel | SOAP | NMC-style consultation record | Consulta médica | Arztbrief |
| sectionHeadings | Subjective, Objective, Assessment, Plan | Chief Complaint, History, Examination, Assessment, Advice & Follow-up | Queixa Principal, História, Exame Físico, Avaliação, Conduta | Befund, Diagnose, Therapie, Empfehlung |
| codeSystem | ICD-10 | ICD-10 | CID-10 | ICD-10-GM |
| includeCptHints | true | false | false | false |
| rxShowsQuantity | true | false | false | false |
| doctorRegNoPlaceholder | null | `[Doctor Reg. No.]` | null | null |
| privacyLabel | US · HIPAA-aware template | India · DPDP-aware template | Brasil · LGPD-aware template | Deutschland · DSGVO-aware template |
| disclaimer | English "Demo only — not medical advice. Doctor must review." | same in English | Portuguese equivalent incl. "não é orientação médica" | German equivalent incl. "keine medizinische Beratung" |

- `promptGuidance`: 2–3 sentences per pack telling the model the note format, section headings to use in order, code system, whether to include CPT billing hints (US only), whether to include Rx quantity/refills (US only), doctorRegNo placeholder (India only), and that the output language rules from spec §8.3 apply.

- [ ] **Step 1: Write failing tests** `tests/regions.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { REGION_LIST, REGIONS, getRegion } from '@/lib/regions';

describe('region packs', () => {
  it('has all four regions in display order', () => {
    expect(REGION_LIST.map(r => r.id)).toEqual(['us', 'india', 'brazil', 'germany']);
  });
  it('pins language and code system per region', () => {
    expect(REGIONS.us).toMatchObject({ clinicalLanguage: 'en', defaultPatientLanguage: 'en', codeSystem: 'ICD-10', includeCptHints: true, rxShowsQuantity: true, doctorRegNoPlaceholder: null });
    expect(REGIONS.india).toMatchObject({ clinicalLanguage: 'en', defaultPatientLanguage: 'hi', codeSystem: 'ICD-10', includeCptHints: false, rxShowsQuantity: false, doctorRegNoPlaceholder: '[Doctor Reg. No.]' });
    expect(REGIONS.brazil).toMatchObject({ clinicalLanguage: 'pt-BR', defaultPatientLanguage: 'pt', codeSystem: 'CID-10' });
    expect(REGIONS.germany).toMatchObject({ clinicalLanguage: 'de-DE', defaultPatientLanguage: 'de', codeSystem: 'ICD-10-GM' });
  });
  it('every pack has non-empty required fields and guidance', () => {
    for (const r of REGION_LIST) {
      for (const k of ['country', 'flag', 'label', 'noteFormatLabel', 'privacyLabel', 'disclaimer', 'promptGuidance'] as const) expect(r[k].trim().length).toBeGreaterThan(0);
      expect(r.sectionHeadings.length).toBeGreaterThanOrEqual(3);
    }
  });
  it('getRegion returns the pack', () => { expect(getRegion('india').country).toBe('India'); });
});
```

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement the four pack files + index.**
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add lib tests && git commit -m "feat: add region packs for US, India, Brazil, Germany"`

---

### Task 5: Prompt builder

**Files:**
- Create: `lib/prompt.ts`
- Test: `tests/prompt.test.ts`

**Interfaces:**
- `buildMessages(input: { turns: { role: TurnRole; text: string }[]; region: RegionPack; consultLanguage: ConsultLanguage; patientLanguage: PatientLanguage }): ChatMessage[]` — returns exactly `[system, user]`.
- System message contains: medical-documentation-assistant role; JSON-only output instruction; no-invention guardrails (document only what was said; never invent vitals, meds or dosages; unknown → null/empty; generic drug names only; no diagnosis beyond what the doctor stated; mark uncertain codes low confidence); region instructions (note format + ordered section headings, clinical output language, code system, CPT hints allowed/not, Rx quantity/refills allowed/not, doctorRegNo placeholder or null, patient handout language name + code, disclaimer requirement); field-by-field schema description.
- User message contains: `Consult language: <code>`, `Patient language: <code>`, then the formatted transcript.

- [ ] **Step 1: Write failing tests** `tests/prompt.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { buildMessages } from '@/lib/prompt';
import { REGIONS } from '@/lib/regions';

const turns = [{ role: 'doctor' as const, text: 'Aapko bukhar hai' }, { role: 'patient' as const, text: 'Haan do din se' }];

describe('buildMessages', () => {
  it('returns system then user message with transcript and languages', () => {
    const msgs = buildMessages({ turns, region: REGIONS.us, consultLanguage: 'hi-IN', patientLanguage: 'hi' });
    expect(msgs.map(m => m.role)).toEqual(['system', 'user']);
    expect(msgs[1].content).toContain('Doctor: Aapko bukhar hai');
    expect(msgs[1].content).toContain('Patient: Haan do din se');
    expect(msgs[1].content).toContain('hi-IN');
  });
  it('US + Hindi consult keeps clinical output English and handout Hindi, with CPT and qty allowed', () => {
    const sys = buildMessages({ turns, region: REGIONS.us, consultLanguage: 'hi-IN', patientLanguage: 'hi' })[0].content;
    expect(sys).toMatch(/English/);
    expect(sys).toContain('SOAP');
    expect(sys).toContain('Subjective');
    expect(sys).toContain('ICD-10');
    expect(sys).toMatch(/CPT/);
    expect(sys).toContain('hi');
  });
  it('India pack requires doctorRegNo placeholder and forbids CPT', () => {
    const sys = buildMessages({ turns, region: REGIONS.india, consultLanguage: 'hi-IN', patientLanguage: 'hi' })[0].content;
    expect(sys).toContain('[Doctor Reg. No.]');
    expect(sys).toMatch(/no CPT|do not include CPT/i);
  });
  it('Germany pack uses Arztbrief and ICD-10-GM in German', () => {
    const sys = buildMessages({ turns, region: REGIONS.germany, consultLanguage: 'en-US', patientLanguage: 'de' })[0].content;
    expect(sys).toContain('Arztbrief');
    expect(sys).toContain('ICD-10-GM');
    expect(sys).toMatch(/German/);
  });
  it('includes no-invention and JSON-only guardrails', () => {
    const sys = buildMessages({ turns, region: REGIONS.brazil, consultLanguage: 'pt-BR', patientLanguage: 'pt' })[0].content;
    expect(sys).toMatch(/only.*JSON|JSON only/i);
    expect(sys).toMatch(/never invent/i);
    expect(sys).toMatch(/generic/i);
  });
});
```

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement `lib/prompt.ts`.**
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add lib tests && git commit -m "feat: add region-aware prompt builder"`

---

### Task 6: Fireworks generation service

**Files:**
- Create: `lib/fireworks.ts`
- Test: `tests/generate.test.ts`

**Interfaces:**
- `class NoteGenerationError extends Error { code: 'invalid_output' | 'upstream' | 'not_configured' }`
- `generateConsultNote(input: NotesRequest, deps?: { complete?: ChatCompleter; model?: string }): Promise<NotesResponse>`
  - Validates `input` with `notesRequestSchema`.
  - Default completer: OpenAI SDK client (`apiKey: process.env.FIREWORKS_API_KEY`, `baseURL: process.env.FIREWORKS_BASE_URL ?? 'https://api.fireworks.ai/inference/v1'`) calling `chat.completions.create(params)`; throws `NoteGenerationError('not_configured')` if no API key and no injected completer.
  - Params: `{ model: deps?.model ?? process.env.FIREWORKS_MODEL ?? 'auto', messages, temperature: 0.2, max_tokens: 4096, response_format: { type: 'json_schema', json_schema: { name: 'consult_note', strict: true, schema: consultResultJsonSchema } } }`; pass `{ timeout: 30_000 }` as second arg to `create` on the default client path.
  - Measures latency with `performance.now()` around the call (both attempts included).
  - Parses content: strips ```json fences if present and extracts the first balanced `{...}` object before `JSON.parse`; validates with `consultResultSchema`.
  - On parse/validation failure: one retry appending a `user` message `Your previous reply was invalid: <reason>. Reply with ONLY the corrected JSON object.` and an `assistant` message containing the raw previous content.
  - Second failure → `NoteGenerationError('invalid_output')`; thrown SDK/network error → `NoteGenerationError('upstream')`.
  - Returns `{ result, meta: { servedModel: completion.model || 'auto', latencyMs: Math.round(...), usage: { promptTokens: usage?.prompt_tokens ?? 0, completionTokens: usage?.completion_tokens ?? 0, totalTokens: usage?.total_tokens ?? 0 }, regionId: input.regionId, generatedAt: new Date().toISOString() } }`.

- [ ] **Step 1: Write failing tests** `tests/generate.test.ts`

```ts
import { describe, expect, it, vi } from 'vitest';
import { generateConsultNote, NoteGenerationError } from '@/lib/fireworks';
import type { ChatCompleter, ChatCompletionLike, NotesRequest } from '@/lib/types';

const req: NotesRequest = { turns: [{ role: 'doctor', text: 'Fever for 2 days, take paracetamol 500mg TDS' }], regionId: 'india', consultLanguage: 'en-US', patientLanguage: 'hi' };
const validResult = { patient: { name: null, age: null, sex: null }, chiefComplaint: 'Fever', note: { format: 'NMC-style consultation record', sections: [{ heading: 'Chief Complaint', body: 'Fever' }] }, vitals: [], medications: [{ genericName: 'paracetamol', dose: '500mg', route: 'oral', frequency: 'TDS', duration: '3 days', quantity: null, refills: null, instructions: 'खाने के बाद' }], codes: { system: 'ICD-10', items: [{ code: 'R50.9', description: 'Fever', confidence: 'medium' }], billingHints: [] }, doctorRegNo: '[Doctor Reg. No.]', patientHandout: { language: 'hi', summary: 's', medicationInstructions: ['i'], warningSigns: ['w'], followUp: 'f' }, redFlags: [], followUp: '3 days', disclaimer: 'Not medical advice.' };
const reply = (content: string, model = 'glm-5p3'): ChatCompletionLike => ({ model, choices: [{ message: { content } }], usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 } });

describe('generateConsultNote', () => {
  it('returns validated result and routing meta', async () => {
    const complete = vi.fn<ChatCompleter>().mockResolvedValue(reply(JSON.stringify(validResult)));
    const out = await generateConsultNote(req, { complete });
    expect(out.result.chiefComplaint).toBe('Fever');
    expect(out.meta).toMatchObject({ servedModel: 'glm-5p3', regionId: 'india', usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 } });
    expect(out.meta.latencyMs).toBeGreaterThanOrEqual(0);
    const params = complete.mock.calls[0][0] as any;
    expect(params.model).toBe('auto');
    expect(params.temperature).toBe(0.2);
    expect(params.response_format.json_schema.strict).toBe(true);
    expect(params.response_format.json_schema.name).toBe('consult_note');
  });
  it('extracts JSON wrapped in markdown fences', async () => {
    const complete = vi.fn<ChatCompleter>().mockResolvedValue(reply('```json\n' + JSON.stringify(validResult) + '\n```'));
    const out = await generateConsultNote(req, { complete });
    expect(out.result.patientHandout.language).toBe('hi');
  });
  it('retries once with validation feedback, then succeeds', async () => {
    const complete = vi.fn<ChatCompleter>()
      .mockResolvedValueOnce(reply('{"oops": true}'))
      .mockResolvedValueOnce(reply(JSON.stringify(validResult)));
    const out = await generateConsultNote(req, { complete });
    expect(complete).toHaveBeenCalledTimes(2);
    const secondMessages = (complete.mock.calls[1][0] as any).messages;
    expect(secondMessages.at(-2).role).toBe('assistant');
    expect(secondMessages.at(-1).content).toMatch(/invalid/i);
    expect(out.result.chiefComplaint).toBe('Fever');
  });
  it('throws invalid_output after two bad replies', async () => {
    const complete = vi.fn<ChatCompleter>().mockResolvedValue(reply('not json at all'));
    await expect(generateConsultNote(req, { complete })).rejects.toMatchObject({ code: 'invalid_output' });
    expect(complete).toHaveBeenCalledTimes(2);
  });
  it('wraps upstream errors', async () => {
    const complete = vi.fn<ChatCompleter>().mockRejectedValue(new Error('boom'));
    const err = await generateConsultNote(req, { complete }).catch(e => e);
    expect(err).toBeInstanceOf(NoteGenerationError);
    expect(err.code).toBe('upstream');
  });
  it('throws not_configured when no key and no injected completer', async () => {
    delete process.env.FIREWORKS_API_KEY; delete process.env.FIREWORKS_API_KEY;
    await expect(generateConsultNote(req)).rejects.toMatchObject({ code: 'not_configured' });
  });
});
```

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement `lib/fireworks.ts`** (`NoteGenerationError`, JSON extraction helper, `generateConsultNote` with injected/default completer).
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add lib tests && git commit -m "feat: add Fireworks generation service with retry and routing meta"`

---

### Task 7: API route and stale-request gate

**Files:**
- Create: `app/api/notes/route.ts`, `lib/requestGate.ts`
- Test: `tests/api-notes.test.ts`, `tests/requestGate.test.ts`

**Interfaces:**
- `export async function POST(request: Request): Promise<NextResponse>`:
  - invalid JSON body → 400 `{ error: 'Invalid JSON body' }`
  - `notesRequestSchema` failure → 400 `{ error: 'Invalid request', details: <flattened issues> }`
  - missing `process.env.FIREWORKS_API_KEY` → 500 `{ error: 'Server not configured: missing FIREWORKS_API_KEY' }`
  - success → 200 `NotesResponse`
  - `NoteGenerationError` → 502 `{ error: <friendly message> }` (invalid_output: `"The model returned an invalid note. Please try again."`; upstream: `"The model service is unavailable. Please try again."`); unknown error → 500 `{ error: 'Unexpected server error' }`
  - never logs transcript text.
- `createRequestGate(): { next(): number; isLatest(id: number): boolean }` — monotonically increasing ids; only the most recently issued id is latest.

- [ ] **Step 1: Write failing tests** `tests/requestGate.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { createRequestGate } from '@/lib/requestGate';

describe('createRequestGate', () => {
  it('tracks only the latest request', () => {
    const gate = createRequestGate();
    const a = gate.next(); const b = gate.next();
    expect(gate.isLatest(a)).toBe(false);
    expect(gate.isLatest(b)).toBe(true);
  });
});
```

`tests/api-notes.test.ts`:
```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const generate = vi.fn();
vi.mock('@/lib/fireworks', async (orig) => {
  const actual = await orig<any>();
  return { ...actual, generateConsultNote: (...args: any[]) => generate(...args) };
});
import { POST } from '@/app/api/notes/route';
import { NoteGenerationError } from '@/lib/fireworks';

const body = { turns: [{ role: 'doctor', text: 'Fever, paracetamol 500mg' }], regionId: 'us', consultLanguage: 'en-US', patientLanguage: 'en' };
const post = (b: any) => POST(new Request('http://localhost/api/notes', { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) }));
const okResponse = { result: { chiefComplaint: 'Fever' }, meta: { servedModel: 'glm-5p3', latencyMs: 900, usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 }, regionId: 'us', generatedAt: '2026-12-19T00:00:00.000Z' } };

describe('POST /api/notes', () => {
  beforeEach(() => { process.env.FIREWORKS_API_KEY = 'fw_test'; generate.mockReset(); });
  afterEach(() => { delete process.env.FIREWORKS_API_KEY; });
  it('returns 400 for invalid JSON', async () => { expect((await post('{oops')).status).toBe(400); });
  it('returns 400 for empty turns', async () => { expect((await post({ ...body, turns: [] })).status).toBe(400); });
  it('returns 500 when key is missing', async () => { delete process.env.FIREWORKS_API_KEY; const res = await post(body); expect(res.status).toBe(500); expect((await res.json()).error).toMatch(/FIREWORKS_API_KEY/); });
  it('returns 200 with result and meta', async () => { generate.mockResolvedValue(okResponse); const res = await post(body); expect(res.status).toBe(200); expect(await res.json()).toEqual(okResponse); });
  it('maps invalid_output to 502 with friendly message', async () => { generate.mockRejectedValue(new NoteGenerationError('invalid_output')); const res = await post(body); expect(res.status).toBe(502); expect((await res.json()).error).toMatch(/invalid note/i); });
  it('maps upstream to 502', async () => { generate.mockRejectedValue(new NoteGenerationError('upstream')); const res = await post(body); expect(res.status).toBe(502); });
});
```

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement `lib/requestGate.ts` and `app/api/notes/route.ts`.**
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add app lib tests && git commit -m "feat: add notes API route and request gate"`

---

### Task 8: Speech recognition hook + transcript input modes

**Files:**
- Create: `hooks/useSpeechRecognition.ts`, `components/TranscriptPane.tsx`, `components/RegionBar.tsx`
- Test: `tests/speech.test.tsx`, `tests/transcriptPane.test.tsx`

**Interfaces:**
- `useSpeechRecognition(opts: { lang: string; onFinal: (text: string) => void }): { supported: boolean; listeningRole: 'doctor' | 'patient' | null; interimText: string; error: string | null; start: (role: 'doctor' | 'patient') => void; stop: () => void; clearError: () => void }`
  - Constructor lookup: `window.SpeechRecognition ?? window.webkitSpeechRecognition`; `supported=false` if absent.
  - `start(role)`: creates a recognition instance with `continuous = true`, `interimResults = true`, `lang = opts.lang`; `onresult` appends final segments via `onFinal` and updates `interimText` from interim segments; `onerror` maps `not-allowed`/`service-not-allowed` → `"Microphone permission was denied. Allow mic access or use Paste Transcript."`, `network` → `"Speech recognition needs an internet connection. Try Paste Transcript."`, `no-speech`/`aborted` ignored, others → `"Speech recognition error: <code>"`; `onend` restarts recognition if the same role is still active (user did not stop).
  - Switching role stops the previous instance and starts a new one with the new role tag. `stop()` clears `listeningRole` and `interimText`. Changing `opts.lang` while listening restarts with the new language.
- `RegionBar` props: `{ regionId: RegionId; consultLanguage: ConsultLanguage; patientLanguage: PatientLanguage; mode: 'mic' | 'paste' | 'samples'; onRegionChange: (id: RegionId) => void; onConsultLanguageChange: (l: ConsultLanguage) => void; onPatientLanguageChange: (l: PatientLanguage) => void; onModeChange: (m: 'mic' | 'paste' | 'samples') => void }` — renders 4 flag buttons (data-testid `region-<id>`), consult language select (`data-testid="consult-lang"`), patient language select (`data-testid="patient-lang"`), mode buttons (`data-testid="mode-mic|paste|samples"`).
- `TranscriptPane` props: `{ mode; turns: Turn[]; interimText: string; listeningRole; micSupported: boolean; micError: string | null; onStartRole: (r: 'doctor' | 'patient') => void; onStopMic: () => void; onAddTurn: (t: { role: TurnRole; text: string }) => void; onUpdateTurn: (id: string, text: string) => void; onDeleteTurn: (id: string) => void; onLoadSample: (s: SampleConsult) => void; onPasteChange: (text: string) => void }` — mic mode shows Doctor/Patient buttons (`data-testid="mic-doctor"`, `mic-patient`), interim bubble, error banner (`data-testid="mic-error"`), unsupported notice; paste mode textarea (`data-testid="paste-input"`) parsed via `parsePastedTranscript`; samples mode lists `SAMPLE_CONSULTS` with load buttons (`data-testid="load-<id>"`).

- [ ] **Step 1: Write failing tests** `tests/speech.test.tsx` (top line `// @vitest-environment jsdom`)

```tsx
// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';

class FakeRecognition {
  static instances: FakeRecognition[] = [];
  lang = ''; continuous = false; interimResults = false;
  onresult: ((e: any) => void) | null = null; onerror: ((e: any) => void) | null = null; onend: (() => void) | null = null;
  start = vi.fn(); stop = vi.fn();
  constructor() { FakeRecognition.instances.push(this); }
}

describe('useSpeechRecognition', () => {
  afterEach(() => { FakeRecognition.instances = []; delete (window as any).webkitSpeechRecognition; });
  it('reports unsupported when constructor is missing', () => {
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    expect(result.current.supported).toBe(false);
  });
  it('emits final text and interim text, and tags the active role', () => {
    (window as any).webkitSpeechRecognition = FakeRecognition;
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'hi-IN', onFinal }));
    act(() => result.current.start('doctor'));
    const rec = FakeRecognition.instances[0];
    expect(rec.lang).toBe('hi-IN'); expect(rec.continuous).toBe(true); expect(rec.interimResults).toBe(true);
    act(() => rec.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'bukhar hai' }], { isFinal: false })] }));
    expect(result.current.interimText).toBe('bukhar hai');
    act(() => rec.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'bukhar do din se' }], { isFinal: true })] }));
    expect(onFinal).toHaveBeenCalledWith('bukhar do din se');
    expect(result.current.listeningRole).toBe('doctor');
  });
  it('maps permission errors to a friendly message', () => {
    (window as any).webkitSpeechRecognition = FakeRecognition;
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    act(() => result.current.start('patient'));
    act(() => FakeRecognition.instances[0].onerror?.({ error: 'not-allowed' }));
    expect(result.current.error).toMatch(/permission/i);
  });
  it('switching role stops the old instance and starts a new one', () => {
    (window as any).webkitSpeechRecognition = FakeRecognition;
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    act(() => result.current.start('doctor'));
    act(() => result.current.start('patient'));
    expect(FakeRecognition.instances[0].stop).toHaveBeenCalled();
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(result.current.listeningRole).toBe('patient');
  });
});
```

`tests/transcriptPane.test.tsx` (`// @vitest-environment jsdom`): renders TranscriptPane in paste mode, types `Doctor: fever\nPatient: 2 days` into `paste-input`, asserts `onAddTurn`/parsed turns rendered with role labels; in mic mode with `micError` set renders `mic-error` banner; with `micSupported=false` shows fallback hint mentioning Paste Transcript.

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement hook and components** (styling minimal here; polished in Task 10). Add `jsx`/testing deps if missing.
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add hooks components tests && git commit -m "feat: add speech recognition hook and transcript input UI"`

---

### Task 9: Output pane, routing receipt, sign card, page orchestration

**Files:**
- Create: `components/OutputPane.tsx`, `components/RoutingReceipt.tsx`, `components/SignCard.tsx`, `app/page.tsx` (replace placeholder)
- Test: `tests/output.test.tsx`, `tests/page.test.tsx`

**Interfaces:**
- `OutputPane` props: `{ result: ConsultResult | null; meta: NotesMeta | null; status: 'idle' | 'generating' | 'error'; region: RegionPack; onRerenderRegion: (id: RegionId) => void }` — tabs (`data-testid="tab-note|rx|codes|handout"`): Note renders `note.format` + sections; Rx table renders medications with quantity/refills columns only when non-null (US); Codes renders `codes.system` + items with confidence chips + `billingHints` only when non-empty; Handout renders summary, medicationInstructions, warningSigns, followUp and `language` label. Above tabs: flag buttons (`data-testid="rerender-<id>"`) for worldwide re-render, and speed chip `Note ready in {latencyMs/1000}s` when meta present. While `status==='generating'` shows skeleton (`data-testid="output-skeleton"`).
- `RoutingReceipt` props: `{ meta: NotesMeta }` — shows served model, latency, prompt/completion tokens, region label, generated time, badge text `Served via Nexus Auto`.
- `SignCard` props: `{ doctorName: string; signed: boolean; disabled: boolean; onDoctorNameChange: (v: string) => void; onSignedChange: (v: boolean) => void; onPrint: () => void }` — checkbox `data-testid="sign-checkbox"`, name input `data-testid="doctor-name"`, print button `data-testid="print-button"` disabled unless `signed && doctorName.trim().length > 0`; renders `Reviewed & approved by {doctorName}` when signed. Print header block with class `print-only`.
- `app/page.tsx` client component state: `regionId` (default `us`), `consultLanguage` (default `en-US`), `patientLanguage` (default `en`), `mode` (`mic`), `turns: Turn[]`, `pasteText`, `result`, `meta`, `status`, `error`, `doctorName`, `signed`, `activeRequestRef` via `createRequestGate`.
  - `handleRegionChange(id)`: sets region, resets `patientLanguage` to `getRegion(id).defaultPatientLanguage`, and if `result` exists immediately regenerates with the same turns (using the new region + default patient language).
  - `generate(overrides?: { regionId?; patientLanguage?; consultLanguage? })`: builds request, `gate.next()` id, POST `/api/notes`; on response updates `result/meta` only if `gate.isLatest(id)`; sets status idle/error accordingly; aborts on non-ok with error message from JSON.
  - Generate button (`data-testid="generate-button"`) disabled unless `hasContent(turns)` and `status !== 'generating'`.
  - Loading turns from sample sets region, consultLanguage, patientLanguage, turns, and clears result.
  - Footer: `Demo only — not medical advice.` + privacy line from spec.

- [ ] **Step 1: Write failing tests** `tests/output.test.tsx` (`// @vitest-environment jsdom`)
  - renders all 4 tabs; US result with quantity/refills shows them; India result with `quantity: null` hides quantity/refills labels; `billingHints: []` hides CPT section, non-empty shows it; `doctorRegNo: '[Doctor Reg. No.]'` shows in Rx; Handout tab shows language and warning signs; speed chip shows `Note ready in 0.9s` for `latencyMs: 900`; skeleton shown when generating.
  - `SignCard`: print button disabled until checkbox checked AND name non-empty; enabled after both; shows `Reviewed & approved by Dr. Rao`.
  - `RoutingReceipt`: shows `glm-5p3`, `Served via Nexus Auto`, token counts.

`tests/page.test.tsx` (`// @vitest-environment jsdom`): mock global `fetch`.
  - Generate button disabled on empty transcript; paste text + add turns enables it.
  - Selecting region `india` via `region-india` sets patient language select to `hi`.
  - Stale response test: first fetch returns a deferred promise, user switches region (triggers second fetch resolving first), then first resolves later → output shows second region's result, not stale one.
  - API error → error banner rendered, transcript preserved.

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement components and page orchestration.**
- [ ] **Step 4: Run tests, verify pass.** Run `npm test` (all suites) and `npm run build`.
- [ ] **Step 5: Commit** — `git add app components tests && git commit -m "feat: add output tabs, routing receipt, sign-off gate and page orchestration"`

---

### Task 10: Visual polish, error/edge states, print stylesheet

**Files:**
- Modify: `app/globals.css`, `app/layout.tsx`, `app/page.tsx`, `components/*`
- Test: manual checklist (no new automated tests unless behavior changes)

- [ ] **Step 1: Visual pass**
  - Light clinical-modern palette; region accents (US blue, India saffron, Brazil green, Germany graphite) applied via region pack `id` CSS classes; doctor bubbles teal, patient bubbles amber; interim text pulsing; monospace for codes; skeleton-to-content reveal; responsive 2-column desktop / stacked mobile; accessible labels on buttons/selects; focus states.
  - Ensure header shows logo, region flags, consult language, patient language, mode switch.
- [ ] **Step 2: Error/edge states**
  - Mic unsupported banner suggests Paste Transcript; mic error banner; Fireworks error banner with `Try again` button; empty transcript hint; long transcript (> ~12k chars) truncated client-side to last 12k chars with visible notice before sending.
- [ ] **Step 3: Print stylesheet**
  - `@media print`: hide header, transcript pane, controls, receipt; show signed note block with `Reviewed & approved by {doctorName}`, date, region label, disclaimer.
- [ ] **Step 4: Verify**
  - Run `npm test` and `npm run build` → pass.
  - Manual browser check (Chrome): mic in English + Hindi, paste fallback, samples, all 4 regions from one transcript, sign gate, print preview.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "style: polish clinical UI, edge states and print layout"`

---

### Task 11: README, env docs, live smoke test, submission artifacts

**Files:**
- Create: `README.md`
- Modify: `.env.example`

- [ ] **Step 1: Write README.md** covering: what NoteLingo is + one-line pitch; screenshot placeholders; features; quickstart (`npm install`, copy `.env.example` to `.env.local`, add `FIREWORKS_API_KEY`, `npm run dev`, open Chrome); env vars; architecture diagram (text); how Fireworks Nexus / Nexus Auto is used for both building (`nexus login`, `nexus opencode` / `nexus claude`, model `auto`, open-models-only) and runtime (`model: "auto"` + routing receipt); region packs table; testing (`npm test`); limitations & disclaimer (demo only, not medical advice, Chrome/Edge mic, no persistence); demo video outline.
- [ ] **Step 2: Live smoke test (manual, requires real key)**
  - Set `FIREWORKS_API_KEY`, run `npm run dev`, generate a note from the Hindi sample for region `india`; confirm response succeeds, `meta.servedModel` is a real model id, note is in English and handout in Hindi. Try US re-render on same transcript → English note + Hindi handout; Germany → German Arztbrief + German handout.
- [ ] **Step 3: Verify** — `npm test` and `npm run build` pass; `git status` clean after commit.
- [ ] **Step 4: Commit** — `git add README.md .env.example && git commit -m "docs: add README with setup, Nexus usage and demo guide"`

---

## Self-Review Notes

- **Spec coverage:** G1 (Task 8), G2 (Tasks 4–7, 9), G3 (Task 9 region re-render), G4 (Tasks 6, 9), G5 (Task 9), G6 (Tasks 3, 8), G7 (Task 11); language rules §8.3 (Tasks 4, 5, 9); schema §8.5 (Task 2); error handling §8.8 (Tasks 6, 8, 9, 10); testing §9 (each task); demo/submission §10–11 (Task 11 + manual steps).
- **Type consistency:** `RegionPack.codeSystem` is `'ICD-10' | 'CID-10' | 'ICD-10-GM'` everywhere; `Turn` has `id`, `NotesRequest.turns` omits `id`; `ChatCompleter` signature matches `generateConsultNote` deps; `NotesResponse` used by route and page.
- **Review Focus tests pinned:** mixed-language (Task 5, Task 9), fenced JSON (Task 6), mic errors/unsupported (Task 8), stale request (Task 7, Task 9), empty transcript (Task 3, Task 8/9).
