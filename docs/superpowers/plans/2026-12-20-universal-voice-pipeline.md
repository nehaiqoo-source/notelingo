# NoteLingo v2 — Universal Voice → Document Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn NoteLingo into a universal voice-first workspace: speak anything (meeting, lecture, interview, call, idea) → watch a visible 4-stage pipeline (Capture → Understand → Plan → Write) → get a polished markdown document in any chosen language, powered by Fireworks Nexus Auto.

**Architecture:** Single Next.js 15 App Router app. Browser Web Speech API captures speaker-tagged transcript turns (or paste/samples). Client orchestrates three server routes: `/api/understand` and `/api/plan` (strict JSON-schema structured output via Fireworks `model: "auto"`, one retry on invalid output) and `/api/write` (NDJSON stream of token deltas + final meta). Template packs and output languages are plain data. No persistence, no clinical code.

**Tech Stack:** Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS v4, OpenAI SDK (`openai`), zod, `react-markdown`, Vitest (+ jsdom, @testing-library/react).

**Spec:** `docs/superpowers/specs/2026-12-20-universal-voice-pipeline-design.md`

## Global Constraints

- Fireworks at `https://api.fireworks.ai/inference/v1`, `model: process.env.FIREWORKS_MODEL ?? 'auto'`; `FIREWORKS_API_KEY` server-side only; `FIREWORKS_BASE_URL` optional.
- Structured stages: `temperature: 0.2`, `max_tokens: 4096`, strict `json_schema` (`additionalProperties: false` at every object, all keys required, nullable via `anyOf` with `null`), one retry with validation feedback, 30s timeout.
- Write stage: `temperature: 0.4`, `max_tokens: 4096`, `stream: true`; NDJSON lines `{"type":"delta","text":"..."}` then `{"type":"meta","meta":StageMeta}`; mid-stream failure emits `{"type":"error","error":"..."}`.
- `StageMeta = { servedModel: string; latencyMs: number; usage: { promptTokens: number; completionTokens: number; totalTokens: number } }`.
- No persistence/logging of transcripts or results; no auth/DB/audio storage; no clinical/region code.
- Template ids: `auto` | `meeting` | `actions` | `lecture` | `interview` | `email` | `clean`. Output languages: `auto` | `en` | `hi` | `hinglish` | `es` | `pt` | `de` | `fr`.
- UI copy: tagline `Speak anything. Watch it understand. Get something great.`; primary button `Understand & Write`; receipt badge `Served via Nexus Auto`; footer `Demo only — AI can make mistakes. Review before sharing.`
- Max transcript sent to model: last 12,000 chars (`truncateTurns`).
- Speaker roles for mic: `SpeakerRole = 'a' | 'b'` → labels `Speaker A` / `Speaker B`.

## Review Focus

1. **Hindi/Hinglish speech → English document** (output language override): understanding detects language; plan/write use the requested output language, not the speech language. Pinned in Task 3 prompt tests.
2. **Rewrite reuses understanding**: changing template or output language after a run must NOT call `/api/understand` again; only plan + write. Pinned in Task 8 page test.
3. **Stale run overwrites newer run**: starting a new run while an old stream is still open must ignore old deltas/meta. Pinned in Task 8 page test.
4. **Empty/whitespace transcript**: primary button disabled, no API calls. Pinned in Task 2 + Task 8.
5. **Write stream edge cases**: multi-byte UTF-8 split across chunks and NDJSON lines split across chunks must reassemble; mid-stream error event shows error + Retry and keeps partial text. Pinned in Task 5 route test + Task 7 WriteCard test.

---

## File Structure

```
lib/types.ts        — Turn, Understanding, Plan, StageMeta, TemplateId, OutputLanguage, SpeakerRole, request/response types, ChatCompleter/ChatStreamer
lib/schema.ts       — zod + strict JSON schemas (Understanding, Plan, request bodies)
lib/languages.ts    — OUTPUT_LANGUAGES list + getOutputLanguage
lib/templates.ts    — template packs (auto, meeting, actions, lecture, interview, email, clean)
lib/transcript.ts   — parsePastedTranscript (Name: prefixes), hasContent, truncateTurns, formatTranscriptForPrompt, MAX_TRANSCRIPT_CHARS
lib/samples.ts      — 3 generic sample transcripts
lib/prompts.ts      — buildUnderstandMessages, buildPlanMessages, buildWriteMessages
lib/fireworks.ts    — NoteGenerationError, extractJsonObject, generateUnderstanding, generatePlan, streamDocument
lib/http.ts         — friendlyGenerationMessage(error), generationErrorResponse(error)
lib/requestGate.ts  — unchanged
hooks/useSpeechRecognition.ts — SpeakerRole 'a'|'b'
app/api/understand/route.ts, app/api/plan/route.ts, app/api/write/route.ts
components/TranscriptPane.tsx, StageCard.tsx, UnderstandingCard.tsx, PlanCard.tsx, WriteCard.tsx, MarkdownView.tsx, RoutingReceipt.tsx, PipelinePane.tsx
app/page.tsx, app/layout.tsx, app/globals.css
tests/*.test.ts(x)
```

Deleted: `lib/regions/`, `components/RegionBar.tsx`, `components/OutputPane.tsx`, `components/SignCard.tsx`, `components/PrintNote.tsx`, `app/api/notes/`, and their tests/spec references.

---

### Task 1: Types, schemas, languages, template packs

**Files:**
- Rewrite: `lib/types.ts`, `lib/schema.ts`
- Create: `lib/languages.ts`, `lib/templates.ts`
- Rewrite: `tests/schema.test.ts`; Create: `tests/templates.test.ts`

**Interfaces:**
- `lib/types.ts` exports: `SpeakerRole = 'a' | 'b'`; `Turn { id: string; speaker: string; text: string }`; `TemplateId`, `OutputLanguage`, `Intent = 'meeting' | 'lecture' | 'interview' | 'call' | 'idea' | 'note' | 'other'`; `Person { name: string; role: string | null }`; `ActionItem { task: string; owner: string | null; due: string | null }`; `Understanding { languageName: string; languageCode: string; intent: Intent; summary: string; topics: string[]; keyPoints: string[]; people: Person[]; decisions: string[]; actionItems: ActionItem[]; questions: string[]; tone: string }`; `Plan { title: string; documentType: string; audience: string; language: string; tone: string; outline: { heading: string; points: string[] }[] }`; `StageMeta`; `UnderstandRequest { turns: { speaker: string; text: string }[] }`; `PlanRequest extends UnderstandRequest { understanding: Understanding; templateId: TemplateId; outputLanguage: OutputLanguage }`; `WriteRequest extends PlanRequest { plan: Plan }`; `UnderstandResponse { understanding: Understanding; meta: StageMeta }`; `PlanResponse { plan: Plan; meta: StageMeta }`; `TemplatePack { id: TemplateId; label: string; description: string; planGuidance: string; writeGuidance: string }`; `SampleTranscript { id: string; title: string; turns: Turn[] }`; `StageKey = 'understand' | 'plan' | 'write'`; `StageStatus = 'pending' | 'running' | 'done' | 'error'`; `InputMode = 'mic' | 'paste' | 'samples'`; `WriteStreamEvent = { type: 'delta'; text: string } | { type: 'meta'; meta: StageMeta } | { type: 'error'; error: string }`; `ChatRole`, `ChatMessage`, `ChatCompletionLike`, `ChatCompleter = (params: Record<string, unknown>) => Promise<ChatCompletionLike>`, `ChatStreamChunk { model?: string; choices: { delta?: { content?: string | null } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null }`, `ChatStreamer = (params: Record<string, unknown>) => AsyncIterable<ChatStreamChunk>`.
- `lib/schema.ts` exports: `understandingSchema`, `planSchema`, `understandRequestSchema`, `planRequestSchema`, `writeRequestSchema` (all zod), `understandingJsonSchema`, `planJsonSchema` (strict JSON schemas).
- `lib/languages.ts` exports `OUTPUT_LANGUAGES: { id: OutputLanguage; label: string; promptName: string }[]` (auto: label `Auto (match speech)`, promptName `the same language as the transcript`; en English; hi `Hindi (Devanagari)`; hinglish `Hinglish (Hindi in Latin script, natural code-mixed English)`; es Spanish; pt Portuguese; de German; fr French) and `getOutputLanguage(id)`.
- `lib/templates.ts` exports `TEMPLATES: Record<TemplateId, TemplatePack>`, `TEMPLATE_LIST` (auto, meeting, actions, lecture, interview, email, clean), `getTemplate(id)`. Labels: Auto, Meeting minutes, Action items, Lecture notes, Interview summary, Email draft, Clean notes. Each pack has non-empty `planGuidance` and `writeGuidance`; `actions` guidance mentions task/owner/due; `email` mentions subject line; `meeting` mentions attendees, decisions, action items.

- [ ] **Step 1: Write failing tests**

`tests/schema.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { planJsonSchema, planRequestSchema, planSchema, understandingJsonSchema, understandingSchema, understandRequestSchema, writeRequestSchema } from '@/lib/schema';

const understanding = {
  languageName: 'Hindi (Hinglish)', languageCode: 'hi', intent: 'meeting',
  summary: 'Team agreed to launch on Dec 28.', topics: ['launch'], keyPoints: ['Launch date fixed'],
  people: [{ name: 'Priya', role: 'PM' }], decisions: ['Launch on Dec 28'],
  actionItems: [{ task: 'Finalize pricing', owner: 'Priya', due: 'Tuesday' }],
  questions: ['Who owns the pricing page?'], tone: 'collaborative',
};
const plan = {
  title: 'Product Launch Meeting Minutes', documentType: 'Meeting minutes', audience: 'Product team',
  language: 'English', tone: 'professional', outline: [{ heading: 'Decisions', points: ['Launch Dec 28'] }],
};
const turns = [{ speaker: 'Speaker A', text: 'We launch on Dec 28.' }];

describe('understandingSchema', () => {
  it('accepts valid understanding', () => { expect(understandingSchema.parse(understanding)).toEqual(understanding); });
  it('rejects unknown intent', () => { expect(() => understandingSchema.parse({ ...understanding, intent: 'party' })).toThrow(); });
  it('rejects action item with non-nullable missing fields', () => {
    expect(() => understandingSchema.parse({ ...understanding, actionItems: [{ task: 'x' }] })).toThrow();
  });
});
describe('planSchema', () => {
  it('accepts valid plan', () => { expect(planSchema.parse(plan)).toEqual(plan); });
  it('rejects missing outline', () => { const { outline: _o, ...rest } = plan; expect(() => planSchema.parse(rest)).toThrow(); });
});
describe('request schemas', () => {
  it('understandRequest rejects empty turns', () => { expect(understandRequestSchema.safeParse({ turns: [] }).success).toBe(false); });
  it('understandRequest rejects whitespace-only turn', () => { expect(understandRequestSchema.safeParse({ turns: [{ speaker: 'Speaker A', text: '  ' }] }).success).toBe(false); });
  it('planRequest accepts valid body', () => {
    expect(planRequestSchema.safeParse({ turns, understanding, templateId: 'meeting', outputLanguage: 'en' }).success).toBe(true);
  });
  it('planRequest rejects bad templateId', () => {
    expect(planRequestSchema.safeParse({ turns, understanding, templateId: 'clinical', outputLanguage: 'en' }).success).toBe(false);
  });
  it('writeRequest requires plan', () => {
    expect(writeRequestSchema.safeParse({ turns, understanding, templateId: 'auto', outputLanguage: 'auto' }).success).toBe(false);
    expect(writeRequestSchema.safeParse({ turns, understanding, plan, templateId: 'auto', outputLanguage: 'auto' }).success).toBe(true);
  });
});
describe('strict JSON schemas', () => {
  it('understandingJsonSchema is strict everywhere', () => {
    const walk = (n: any) => { if (!n || typeof n !== 'object') return; if (n.type === 'object') expect(n.additionalProperties).toBe(false); Object.values(n.properties ?? {}).forEach(walk); if (n.items) walk(n.items); if (Array.isArray(n.anyOf)) n.anyOf.forEach(walk); };
    walk(understandingJsonSchema);
  });
  it('planJsonSchema is strict everywhere', () => {
    const walk = (n: any) => { if (!n || typeof n !== 'object') return; if (n.type === 'object') expect(n.additionalProperties).toBe(false); Object.values(n.properties ?? {}).forEach(walk); if (n.items) walk(n.items); if (Array.isArray(n.anyOf)) n.anyOf.forEach(walk); };
    walk(planJsonSchema);
  });
});
```

`tests/templates.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { OUTPUT_LANGUAGES, getOutputLanguage } from '@/lib/languages';
import { TEMPLATE_LIST, TEMPLATES, getTemplate } from '@/lib/templates';

describe('templates', () => {
  it('lists all seven templates in order', () => {
    expect(TEMPLATE_LIST.map((t) => t.id)).toEqual(['auto', 'meeting', 'actions', 'lecture', 'interview', 'email', 'clean']);
  });
  it('every pack has non-empty guidance', () => {
    for (const t of TEMPLATE_LIST) {
      expect(t.label.trim().length).toBeGreaterThan(0);
      expect(t.description.trim().length).toBeGreaterThan(0);
      expect(t.planGuidance.trim().length).toBeGreaterThan(0);
      expect(t.writeGuidance.trim().length).toBeGreaterThan(0);
    }
    expect(TEMPLATES.meeting.planGuidance).toMatch(/action/i);
    expect(TEMPLATES.actions.planGuidance).toMatch(/owner/i);
    expect(TEMPLATES.email.writeGuidance).toMatch(/subject/i);
    expect(getTemplate('lecture').label).toBe('Lecture notes');
  });
});
describe('languages', () => {
  it('lists auto + 7 languages and resolves prompt names', () => {
    expect(OUTPUT_LANGUAGES.map((l) => l.id)).toEqual(['auto', 'en', 'hi', 'hinglish', 'es', 'pt', 'de', 'fr']);
    expect(getOutputLanguage('auto').promptName).toMatch(/same language/i);
    expect(getOutputLanguage('en').promptName).toBe('English');
    expect(getOutputLanguage('hi').label).toBe('Hindi');
  });
});
```

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement the four lib files.** Note `writeRequestSchema` = `planRequestSchema.extend({ plan: planSchema })`; request `turns` item = `{ speaker: z.string().trim().min(1), text: z.string().trim().min(1) }`, `.min(1)`. JSON schemas mirror zod exactly with `required` listing all keys and `additionalProperties: false`.
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add lib tests && git commit -m "feat: add v2 types, schemas, languages and template packs"`

---

### Task 2: Transcript utilities and generic sample transcripts

**Files:**
- Rewrite: `lib/transcript.ts`, `lib/samples.ts`, `tests/transcript.test.ts`, `tests/samples.test.ts`

**Interfaces:**
- `parsePastedTranscript(text: string): Turn[]` — per non-empty line: `Name:` prefix (`^([A-Za-z][A-Za-z0-9 .'_-]{0,24}?)\s*:\s*(.*)$`) → `{ id: 'turn-N', speaker: name.trim(), text: body.trim() }`; no prefix → speaker `'Speaker'`; skip lines whose body is empty; `N` increments per kept turn.
- `hasContent(turns: { text: string }[]): boolean`; `MAX_TRANSCRIPT_CHARS = 12000`; `truncateTurns<T extends { text: string }>(turns: T[], maxChars?): { turns: T[]; truncated: boolean }` (keeps newest whole turns; single oversized turn sliced from the end); `formatTranscriptForPrompt(turns: { speaker: string; text: string }[]): string` → `${speaker}: ${text.trim()}` lines (skip empty).
- `SAMPLE_CONSULTS` (keep name `SAMPLE_CONSULTS: SampleTranscript[]`, 3 items):
  1. `en-product-meeting` — title `Team meeting · Product launch (English)` — speakers `Priya` and `Arjun`, 8 turns: launch date Dec 28 agreed; beta feedback mostly positive; onboarding bug; decisions (launch Dec 28, free tier for first month); action items (Priya finalize pricing by Tuesday; Arjun fix onboarding bug by Friday); open question who owns pricing page.
  2. `hi-client-call` — title `Client call · Website redesign (Hindi/Hinglish)` — speakers `Rahul` and `Meera`, 8 turns in Hinglish: budget ₹2 lakh, deadline 3 weeks, homepage redesign first; action items (Rahul share mockups by Friday, Meera send logo files by tomorrow); open question about payment terms.
  3. `pt-lecture` — title `Aula · Introdução à Inteligência Artificial (Português)` — speakers `Professor` and `Aluna`, 8 turns in Portuguese: definition of AI, machine learning vs deep learning, example (spam filter), key takeaway, exam question.

- [ ] **Step 1: Write failing tests**

`tests/transcript.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { formatTranscriptForPrompt, hasContent, parsePastedTranscript, truncateTurns } from '@/lib/transcript';

describe('parsePastedTranscript', () => {
  it('tags speaker prefixes', () => {
    const turns = parsePastedTranscript('Priya: We launch Dec 28.\nSpeaker B : Agreed\nA: yes');
    expect(turns.map((t) => [t.speaker, t.text])).toEqual([
      ['Priya', 'We launch Dec 28.'], ['Speaker B', 'Agreed'], ['A', 'yes'],
    ]);
  });
  it('marks unprefixed lines as Speaker and skips blanks', () => {
    const turns = parsePastedTranscript('\n  just talking  \n\nArjun.: fix by Friday');
    expect(turns.map((t) => [t.speaker, t.text])).toEqual([
      ['Speaker', 'just talking'], ['Arjun.', 'fix by Friday'],
    ]);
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
describe('truncateTurns', () => {
  it('keeps everything under the limit', () => {
    const out = truncateTurns([{ speaker: 'A', text: 'hello' }], 100);
    expect(out.truncated).toBe(false);
    expect(out.turns).toHaveLength(1);
  });
  it('keeps newest turns within the limit', () => {
    const turns = [
      { speaker: 'A', text: 'a'.repeat(60) }, { speaker: 'B', text: 'b'.repeat(60) }, { speaker: 'A', text: 'c'.repeat(60) },
    ];
    const out = truncateTurns(turns, 130);
    expect(out.truncated).toBe(true);
    expect(out.turns.map((t) => t.text[0])).toEqual(['b', 'c']);
  });
  it('slices a single oversized turn from the end', () => {
    const out = truncateTurns([{ speaker: 'A', text: 'x'.repeat(50) + 'TAIL' }], 10);
    expect(out.truncated).toBe(true);
    expect(out.turns[0].text).toBe('xxxxxxTAIL');
  });
});
describe('formatTranscriptForPrompt', () => {
  it('labels speakers and skips blanks', () => {
    expect(formatTranscriptForPrompt([
      { speaker: 'Priya', text: 'Hi' }, { speaker: 'Arjun', text: '  ' }, { speaker: 'Speaker', text: 'Hmm' },
    ])).toBe('Priya: Hi\nSpeaker: Hmm');
  });
});
```

`tests/samples.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { SAMPLE_CONSULTS } from '@/lib/samples';
import { understandRequestSchema } from '@/lib/schema';

describe('SAMPLE_CONSULTS', () => {
  it('has 3 samples with at least two speakers each', () => {
    expect(SAMPLE_CONSULTS).toHaveLength(3);
    for (const s of SAMPLE_CONSULTS) {
      expect(new Set(s.turns.map((t) => t.speaker)).size).toBeGreaterThanOrEqual(2);
      expect(understandRequestSchema.safeParse({ turns: s.turns }).success).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement `lib/transcript.ts` and `lib/samples.ts`.**
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add lib tests && git commit -m "feat: add speaker-aware transcript utilities and generic samples"`

---

### Task 3: Prompt builders

**Files:**
- Create: `lib/prompts.ts`
- Create: `tests/prompts.test.ts`

**Interfaces:**
- `buildUnderstandMessages(input: { turns: { speaker: string; text: string }[]; languageHint?: string }): ChatMessage[]` — `[system, user]`; system: expert listener/analyst; detect language; extract structured understanding; never invent facts/people/owners/dates — use null when not stated; JSON only matching schema; user: transcript (`formatTranscriptForPrompt`) + optional hint line.
- `buildPlanMessages(input: { turns; understanding: Understanding; template: TemplatePack; outputLanguage: OutputLanguage }): ChatMessage[]` — system: expert document planner; follow template `planGuidance`; plan in resolved output language (`getOutputLanguage(outputLanguage).promptName`; for `auto` → `the same language as the transcript (detected: ${understanding.languageName})`); never add facts not in transcript/understanding; JSON only. User: transcript + `Understanding JSON: ...` + `Template: ...` + `Output language: ...`.
- `buildWriteMessages(input: { turns; understanding: Understanding; plan: Plan; template: TemplatePack; outputLanguage: OutputLanguage }): ChatMessage[]` — system: expert writer; write the final polished markdown document following the plan and template `writeGuidance` in the resolved output language; output markdown only — no preamble, no commentary, no code fences around the whole document; keep every fact grounded in the transcript/understanding; never invent. User: transcript + understanding JSON + plan JSON.

- [ ] **Step 1: Write failing tests** `tests/prompts.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { buildPlanMessages, buildUnderstandMessages, buildWriteMessages } from '@/lib/prompts';
import { getTemplate } from '@/lib/templates';
import type { Plan, Understanding } from '@/lib/types';

const turns = [
  { speaker: 'Priya', text: 'We will launch on December 28.' },
  { speaker: 'Arjun', text: 'Main onboarding bug Friday tak fix kar dunga.' },
];
const understanding: Understanding = {
  languageName: 'Hindi (Hinglish)', languageCode: 'hi', intent: 'meeting',
  summary: 'Launch on Dec 28.', topics: ['launch'], keyPoints: ['Launch Dec 28'],
  people: [{ name: 'Priya', role: null }, { name: 'Arjun', role: null }],
  decisions: ['Launch on Dec 28'],
  actionItems: [{ task: 'Fix onboarding bug', owner: 'Arjun', due: 'Friday' }],
  questions: [], tone: 'collaborative',
};
const plan: Plan = {
  title: 'Launch Minutes', documentType: 'Meeting minutes', audience: 'Team',
  language: 'English', tone: 'professional', outline: [{ heading: 'Decisions', points: ['Launch Dec 28'] }],
};

describe('buildUnderstandMessages', () => {
  it('returns system+user with transcript and guardrails', () => {
    const msgs = buildUnderstandMessages({ turns, languageHint: 'hi-IN' });
    expect(msgs.map((m) => m.role)).toEqual(['system', 'user']);
    expect(msgs[1].content).toContain('Priya: We will launch on December 28.');
    expect(msgs[1].content).toContain('Arjun: Main onboarding bug Friday tak fix kar dunga.');
    expect(msgs[1].content).toContain('hi-IN');
    expect(msgs[0].content).toMatch(/only.*JSON|JSON only/i);
    expect(msgs[0].content).toMatch(/never invent/i);
    expect(msgs[0].content).toMatch(/null/i);
  });
});

describe('buildPlanMessages', () => {
  it('includes template guidance and explicit output language', () => {
    const msgs = buildPlanMessages({ turns, understanding, template: getTemplate('meeting'), outputLanguage: 'en' });
    expect(msgs[0].content).toContain(getTemplate('meeting').planGuidance);
    expect(msgs[0].content).toMatch(/English/);
    expect(msgs[0].content).toMatch(/never add facts/i);
    expect(msgs[1].content).toContain('"intent": "meeting"');
    expect(msgs[1].content).toContain('Priya: We will launch');
  });
  it('auto output language resolves to transcript language', () => {
    const msgs = buildPlanMessages({ turns, understanding, template: getTemplate('auto'), outputLanguage: 'auto' });
    expect(msgs[0].content).toMatch(/same language as the transcript/i);
    expect(msgs[0].content).toContain('Hindi (Hinglish)');
  });
  it('Hindi/Hinglish speech with English output requests English document', () => {
    const msgs = buildWriteMessages({ turns, understanding, plan, template: getTemplate('clean'), outputLanguage: 'en' });
    expect(msgs[0].content).toMatch(/in English/);
    expect(msgs[0].content).not.toMatch(/in Hindi/);
  });
});

describe('buildWriteMessages', () => {
  it('includes plan JSON, template write guidance and markdown-only rule', () => {
    const msgs = buildWriteMessages({ turns, understanding, plan, template: getTemplate('email'), outputLanguage: 'en' });
    expect(msgsRoles(msgs)).toEqual(['system', 'user']);
    expect(msgs[0].content).toContain(getTemplate('email').writeGuidance);
    expect(msgs[0].content).toMatch(/markdown only/i);
    expect(msgs[0].content).toMatch(/never invent/i);
    expect(msgs[1].content).toContain('"title": "Launch Minutes"');
  });
});

function msgsRoles(msgs: { role: string }[]) { return msgs.map((m) => m.role); }
```

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement `lib/prompts.ts`.**
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add lib tests && git commit -m "feat: add understand, plan and write prompt builders"`

---

### Task 4: Fireworks generation service (understand, plan, stream write)

**Files:**
- Rewrite: `lib/fireworks.ts`
- Create: `tests/fireworks.test.ts`

**Interfaces:**
- `NoteGenerationError` (`code: 'invalid_output' | 'upstream' | 'not_configured'`), `extractJsonObject(text): unknown` (same balanced-brace logic).
- `generateUnderstanding(input: UnderstandRequest, deps?: { complete?: ChatCompleter; model?: string }): Promise<UnderstandResponse>`
- `generatePlan(input: PlanRequest, deps?: { complete?: ChatCompleter; model?: string }): Promise<PlanResponse>`
  - Both validate input with their zod schema, build messages via `lib/prompts`, call completer with `{ model: model ?? env ?? 'auto', messages, temperature: 0.2, max_tokens: 4096, response_format: { type: 'json_schema', json_schema: { name: 'understanding' | 'plan', strict: true, schema: understandingJsonSchema | planJsonSchema } } }`, measure latency across attempts, parse JSON (fence-safe), validate with zod, retry exactly once with assistant raw reply (only when non-empty) + user feedback `Your previous reply was invalid: <reason>. Reply with ONLY the corrected JSON object.`; second failure → `NoteGenerationError('invalid_output')`; thrown completer → `NoteGenerationError('upstream')`; missing key with no injected completer → `NoteGenerationError('not_configured')`. Return `{ understanding|plan, meta }`.
- `streamDocument(input: WriteRequest, deps?: { stream?: ChatStreamer; model?: string }): AsyncGenerator<WriteStreamEvent>` — validates input with `writeRequestSchema`, builds write messages, calls streamer with `{ model, messages, temperature: 0.4, max_tokens: 4096, stream: true }`, iterates chunks: yields `{ type: 'delta', text }` for non-empty `choices[0]?.delta?.content`; tracks `servedModel` from chunk.model (fallback `'auto'`) and usage from last chunk with usage; accumulates text; after stream ends: if accumulated text trimmed is empty → throw `NoteGenerationError('invalid_output')`; else yield `{ type: 'meta', meta }`. Missing key/no streamer → `not_configured`; streamer throw → `upstream`.
- Default completer/streamer: OpenAI SDK client with `apiKey`, `baseURL` env fallback, timeout 30s (structured) / 60s (stream), typed with `ChatCompletionCreateParamsNonStreaming` / `ChatCompletionCreateParamsStreaming` boundary casts (no `as never`).

- [ ] **Step 1: Write failing tests** `tests/fireworks.test.ts` (use fixtures for valid understanding/plan; `reply(content, model='glm-5p3')` helper; `streamOf(chunks)` async generator helper; tests: understanding happy path + params shape + fence extraction + retry once + invalid_output twice + upstream error + not_configured; plan happy path + meta; streamDocument yields deltas in order then meta with servedModel/usage and accumulates text; streamDocument empty text → invalid_output; streamDocument streamer throw → upstream; streamDocument not_configured without key).

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement `lib/fireworks.ts`.**
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add lib tests && git commit -m "feat: add v2 Fireworks understand, plan and streaming write service"`

---

### Task 5: API routes and HTTP error mapping

**Files:**
- Create: `lib/http.ts`, `app/api/understand/route.ts`, `app/api/plan/route.ts`, `app/api/write/route.ts`
- Delete: `app/api/notes/route.ts`, `tests/api-notes.test.ts`
- Create: `tests/api.test.ts`

**Interfaces:**
- `lib/http.ts`: `friendlyGenerationMessage(error: NoteGenerationError): string` (`invalid_output` → `The model returned an invalid result. Please try again.`; `upstream` → `The model service is unavailable. Please try again.`; `not_configured` → `Server not configured: missing FIREWORKS_API_KEY`); `generationErrorResponse(error: unknown): NextResponse` (NoteGenerationError → 502 or 500 for not_configured with `{ error: friendlyGenerationMessage }`; unknown → 500 `{ error: 'Unexpected server error' }`); `requireApiKey(): NextResponse | null` (500 `{ error: 'Server not configured: missing FIREWORKS_API_KEY' }` when missing).
- `POST /api/understand`: parse JSON (400 `Invalid JSON body`) → `understandRequestSchema` (400 `{ error: 'Invalid request', details: string[] }`) → `requireApiKey` → `generateUnderstanding` → 200 JSON.
- `POST /api/plan`: same with `planRequestSchema` → `generatePlan`.
- `POST /api/write`: parse/validate `writeRequestSchema` → `requireApiKey` → return `NextResponse` with `ReadableStream` body and `Content-Type: application/x-ndjson; charset=utf-8`: for each event from `streamDocument` enqueue `JSON.stringify(event) + '\n'`; on caught error enqueue `{ type: 'error', error: friendlyGenerationMessage(...) }` (or `'Unexpected server error'`) + `\n`, then close.

- [ ] **Step 1: Write failing tests** `tests/api.test.ts`: mock `@/lib/fireworks` (spread actual + override `generateUnderstanding`, `generatePlan`, `streamDocument`); test understand 400 invalid JSON, 400 empty turns + details, 500 missing key, 200 ok, 502 invalid_output/upstream; plan 200 ok + 400 bad template; write 200 NDJSON content-type and body lines `delta`/`meta` parse in order; write pre-stream failure (generator throws before yielding) still streams an `error` line; write missing key 500.

- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement `lib/http.ts` and three routes; delete old notes route/test.**
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add -A app lib tests && git commit -m "feat: add understand, plan and NDJSON streaming write API routes"`

---

### Task 6: Generic speech roles + TranscriptPane rewrite, remove clinical components

**Files:**
- Modify: `hooks/useSpeechRecognition.ts` (roles `SpeakerRole` = `'a' | 'b'`), `tests/speech.test.tsx`
- Rewrite: `components/TranscriptPane.tsx`, `tests/transcriptPane.test.tsx`
- Delete: `lib/regions/`, `components/RegionBar.tsx`, `components/OutputPane.tsx`, `components/SignCard.tsx`, `components/PrintNote.tsx`, `tests/regions.test.ts`, `tests/output.test.tsx`, `tests/printNote.test.tsx`, `tests/prompt.test.ts`, `tests/generate.test.ts`, `tests/samples.test.ts` (replaced in Task 2 — delete old only if not yet replaced), `tests/page.test.tsx` (rewritten in Task 8; remove now to keep suite green until Task 8), `tests/requestGate.test.ts` stays.

**Interfaces:**
- `useSpeechRecognition({ lang, onFinal })` returns `{ supported, listeningRole: SpeakerRole | null, interimText, error, start(role: SpeakerRole), stop(), clearError() }` — same behavior/tests as before but roles `'a' | 'b'`.
- `TranscriptPane` props: `{ mode: InputMode; turns: Turn[]; pasteText: string; interimText: string; listeningRole: SpeakerRole | null; micSupported: boolean; micError: string | null; onStartRole: (r: SpeakerRole) => void; onStopMic: () => void; onAddTurn: (t: { speaker: string; text: string }) => void; onUpdateTurn: (id: string, text: string) => void; onDeleteTurn: (id: string) => void; onLoadSample: (s: SampleTranscript) => void; onPasteChange: (text: string) => void }`.
  - Mic buttons `mic-a` / `mic-b` labeled `🎙 Speaker A speaks` / `🎙 Speaker B speaks` (active shows `⏹ Stop Speaker A`); timer `consult-timer` `⏱ mm:ss` while listening/paused; error `mic-error`; unsupported notice mentions `Paste Transcript`.
  - Paste: textarea `paste-input`, button `add-pasted` parses `parsePastedTranscript`, emits `{ speaker, text }` per turn then calls `onPasteChange('')`.
  - Samples: buttons `load-<id>` from `SAMPLE_CONSULTS`.
  - Turns: each shows speaker label, editable textarea `turn-text-<id>`, delete `delete-<id>`.
  - Mode switch buttons inside pane: `mode-mic`, `mode-paste`, `mode-samples` (moved here from deleted RegionBar).

- [ ] **Step 1: Update tests first** (speech tests roles `'a'`/`'b'`; transcriptPane tests: speaker turns render, paste emits speaker-tagged turns + clears, timer fake-timers, mic error, unsupported, mic buttons call onStartRole('a')/('b'), sample load button calls onLoadSample).
- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Update hook + implement TranscriptPane; delete clinical files/components/tests.**
- [ ] **Step 4: Run tests, verify pass** (only surviving suites).
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat: generic speaker capture UI and remove clinical mode"`

---

### Task 7: Pipeline UI components

**Files:**
- Create: `components/MarkdownView.tsx`, `components/StageCard.tsx`, `components/UnderstandingCard.tsx`, `components/PlanCard.tsx`, `components/WriteCard.tsx`, `components/RoutingReceipt.tsx`, `components/PipelinePane.tsx`
- Create: `tests/pipeline.test.tsx`

**Interfaces:**
- `MarkdownView({ markdown }: { markdown: string })` — wraps `react-markdown` in `prose`-style classes (headings, lists, bold, paragraphs).
- `StageCard({ step, title, status, elapsedMs, testId, children, defaultOpen? })` — header with step number, title, status dot (pending gray / running amber pulse / done emerald / error red), elapsed `X.Xs` when `elapsedMs` given; body children; root `data-testid={testId}`.
- `UnderstandingCard({ understanding })` — summary (`understanding-summary`), intent badge (`intent-badge`), language chip (`language-chip`), topics chips, key points list, people list (name + role or —), decisions list, action items list (`action-items`; each task + owner/due chips or `—`), questions list, tone. Empty arrays show a subtle "None mentioned" line.
- `PlanCard({ plan })` — title (`plan-title`), documentType, audience, language, tone, outline headings + points.
- `WriteCard({ text, status, meta, error, onRetry, onCopy, onDownload, onPrint })` — `MarkdownView` of text; blinking cursor while `status==='running'`; speed chip `Document ready in X.Xs` when done + meta; buttons `copy-button` (Copy), `download-button` (Download .md), `print-button` (Print) disabled when text empty; error state shows `write-error` + `retry-button`. Default copy/download handlers implemented internally if props omitted (`navigator.clipboard.writeText`, Blob + temporary anchor download `notelingo-document.md`); `onPrint` defaults to `window.print`.
- `RoutingReceipt({ meta }: { meta: { understand?: StageMeta; plan?: StageMeta; write?: StageMeta } })` — `routing-receipt`; badge `Served via Nexus Auto`; rows for present stages with served model, latency, tokens; totals row when ≥1 stage.
- `PipelinePane` props: `{ turnsCount: number; listeningRole: SpeakerRole | null; running: boolean; status: Record<StageKey, StageStatus>; understanding: Understanding | null; plan: Plan | null; documentText: string; metas: { understand?: StageMeta; plan?: StageMeta; write?: StageMeta }; error: { stage: StageKey; message: string } | null; stale: boolean; canRun: boolean; onRun: () => void; onRetry: () => void; onCopy?: () => void; onDownload?: () => void; onPrint?: () => void }` — top bar with `Understand & Write` button (`run-button`), running total timer (`total-timer`, ticks while `running`); four StageCards (`stage-capture`, `stage-understand`, `stage-plan`, `stage-write`); stale banner (`stale-notice`); RoutingReceipt when any meta.

- [ ] **Step 1: Write failing tests** `tests/pipeline.test.tsx` (`// @vitest-environment jsdom`): UnderstandingCard renders summary/intent/topics/action item owner+due and `—` for null owner; PlanCard renders title + outline; WriteCard renders markdown heading, copy/download/print buttons enabled, speed chip `Document ready in 0.8s` for meta latency 800, running cursor, error + retry calls onRetry; RoutingReceipt shows each stage model + badge + totals; PipelinePane shows all 4 stages, run button disabled when `canRun=false` / calls onRun, stale notice, total timer ticks with fake timers.
- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Install `react-markdown`; implement components.**
- [ ] **Step 4: Run tests, verify pass.**
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat: add visible pipeline UI components"`

---

### Task 8: Page orchestration, streaming client, print view

**Files:**
- Rewrite: `app/page.tsx`, `app/layout.tsx` (metadata title `NoteLingo — Speak anything. Watch it understand.`), `app/globals.css` (print styles)
- Create: `tests/page.test.tsx`

**Behavior:**
- Header: NoteLingo wordmark + tagline `Speak anything. Watch it understand. Get something great.`; template `<select data-testid="template-select">` (`TEMPLATE_LIST`), output language `<select data-testid="output-language-select">` (`OUTPUT_LANGUAGES`).
- Left: TranscriptPane wired to `useSpeechRecognition({ lang: 'en-US', ... })`? Language auto-detect: speech recognition uses a fixed `en-US`? Better: mic language select? Spec G7: "speech language auto-detected (model detects from transcript; browser mic language selector for recognition)". Add a small mic language select in TranscriptPane? Simpler: pass `consultLanguage` state? To limit scope: keep hook lang fixed to `'en-US'`? That would hurt Hindi live demo. Include a small `mic-lang` select in page header/left pane with the 5 browser recognition languages (en-US, hi-IN, es-ES, pt-BR, de-DE), default en-US; state `micLanguage`; hook uses it. TranscriptPane gets optional `micLanguage` + `onMicLanguageChange` props rendering select `mic-lang`. Output language stays separate.
- `runPipeline(reuseUnderstanding: boolean)` per spec §8: gate ids; sets statuses, calls `/api/understand` → `/api/plan` → `/api/write`; parses NDJSON stream with `TextDecoder({ stream: true })` and line buffer; ignores all updates when gate stale; on error sets `error` + stage status error and stops; write stream `error` event handled same; final status done.
- Template/output-language change handler: update state; if `understanding && status.understand === 'done'` → `runPipeline(true)` (reuse understanding).
- `onRetry`: error.stage === 'understand' ? runPipeline(false) : (understanding ? runPipeline(true) : runPipeline(false)).
- Turn edits/add/delete set `stale` when understanding exists; loading sample resets all pipeline state (understanding/plan/text/metas/statuses/error/stale) and sets turns.
- `canRun = hasContent(turns) && !running`.
- Print-only block (`print-note`): title `plan?.title ?? 'NoteLingo document'`, date, MarkdownView of documentText; rendered only when `status.write === 'done' && documentText && !stale`? Print button in WriteCard calls `window.print`; print block always present when documentText exists and write done.
- Footer: `Demo only — AI can make mistakes. Review before sharing.`

- [ ] **Step 1: Write failing tests** `tests/page.test.tsx`: mock `fetch` with helper `jsonRes` and `ndjsonRes(events)` using `ReadableStream` + `TextEncoder`; tests:
  1. run button disabled on empty transcript; enabled after sample load.
  2. full staged run: understand → plan → write stream; assert fetch calls in order `/api/understand`, `/api/plan`, `/api/write`; understanding summary visible; plan title visible; streamed document text visible; receipt shows stage models.
  3. template change after run calls only `/api/plan` + `/api/write` (no new `/api/understand`), reusing understanding.
  4. output language change after run regenerates with new `outputLanguage` in plan body.
  5. stale-request gate: first run's write stream held open; change template starts second run; resolve second; then push old deltas/meta → document shows second run's text only.
  6. write error event mid-stream shows write-error + retry button, keeps partial text; clicking retry re-runs plan+write.
  7. editing a turn after run shows stale-notice.
- [ ] **Step 2: Run tests, verify failure.**
- [ ] **Step 3: Implement page/layout/globals.**
- [ ] **Step 4: Run tests + `npm run build` verify pass.**
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat: orchestrate visible voice-to-document pipeline in the app page"`

---

### Task 9: README, live smoke test, demo guide

**Files:**
- Rewrite: `README.md`

- [ ] **Step 1: Rewrite README** for v2: pitch, screenshot placeholders, quickstart, env vars, architecture diagram, 4-stage pipeline + API contracts, templates & languages tables, how Fireworks Nexus is used (build + runtime `auto` + routing receipt), testing (exact test count), limitations, demo video outline, hackathon checklist.
- [ ] **Step 2: Live smoke test** against dev server with real `FIREWORKS_API_KEY`: `/api/understand` → `/api/plan` → `/api/write` for the Hindi/Hinglish sample with output language `en`; verify detected language Hindi/Hinglish, English document, streaming works, servedModel real.
- [ ] **Step 3: Verify** `npm test` and `npm run build` pass; dev server home 200.
- [ ] **Step 4: Commit** — `git add README.md && git commit -m "docs: rewrite README for the universal voice pipeline"`

---

## Self-Review Notes

- Spec coverage: G1 (Tasks 2, 6, 8), G2 (Tasks 7, 8), G3 (Tasks 1, 3, 4, 5), G4 (Tasks 1, 3, 4, 5), G5 (Tasks 4, 5, 7, 8), G6 (Tasks 1, 3), G7 (Tasks 1, 3, 7, 8), G8 (Tasks 4, 7), G9 (Tasks 4, 5, 8), G10 (Task 9); non-goals respected (no clinical code left after Task 6).
- Review Focus tests pinned: language override (Task 3), rewrite reuse (Task 8), stale run (Task 8), empty transcript (Task 2/8), stream chunk reassembly + mid-stream error (Task 5/7/8).
