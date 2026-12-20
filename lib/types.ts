export interface Turn {
  id: string;
  text: string;
}

export type TemplateId = 'auto' | 'meeting' | 'actions' | 'lecture' | 'interview' | 'email' | 'clean';

export type OutputLanguage = 'auto' | 'en' | 'hi' | 'hinglish' | 'es' | 'pt' | 'de' | 'fr';

export type Intent = 'meeting' | 'lecture' | 'interview' | 'call' | 'idea' | 'note' | 'other';

export interface Person {
  name: string;
  role: string | null;
}

export interface ActionItem {
  task: string;
  owner: string | null;
  due: string | null;
}

export interface Understanding {
  languageName: string;
  languageCode: string;
  intent: Intent;
  summary: string;
  topics: string[];
  keyPoints: string[];
  people: Person[];
  decisions: string[];
  actionItems: ActionItem[];
  questions: string[];
  tone: string;
}

export interface PlanSection {
  heading: string;
  points: string[];
}

export interface Plan {
  title: string;
  documentType: string;
  audience: string;
  language: string;
  tone: string;
  outline: PlanSection[];
}

export interface StageMeta {
  servedModel: string;
  latencyMs: number;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface UnderstandRequest {
  turns: { text: string }[];
  contextSummary?: string;
}

export interface SummarizeRequest {
  turns: { text: string }[];
}

export interface SummarizeResponse {
  summary: string;
  meta: StageMeta;
}

export interface PipelineEvent {
  at: number;
  type: string;
  detail?: string;
}

export type AssistantState = 'idle' | 'listening' | 'thinking' | 'writing' | 'done' | 'error';

export interface PlanRequest extends UnderstandRequest {
  understanding: Understanding;
  templateId: TemplateId;
  outputLanguage: OutputLanguage;
}

export interface WriteRequest extends PlanRequest {
  plan: Plan;
  adjustment?: string;
}

export interface OutputCheck {
  ok: boolean;
  warnings: string[];
}

export interface SavedNote {
  id: string;
  title: string;
  templateId: TemplateId;
  outputLanguage: OutputLanguage;
  createdAt: number;
  turns: { text: string }[];
  understanding: Understanding;
  plan: Plan;
  documentText: string;
  metas: Partial<Record<StageKey, StageMeta>>;
  ttftMs: number | null;
  outputCheck: OutputCheck | null;
  events: PipelineEvent[];
  contextSummary: string | null;
  summaryMeta: StageMeta | null;
  piiMaskedCount: number;
}

export interface UnderstandResponse {
  understanding: Understanding;
  meta: StageMeta;
}

export interface PlanResponse {
  plan: Plan;
  meta: StageMeta;
}

export interface TemplatePack {
  id: TemplateId;
  label: string;
  description: string;
  planGuidance: string;
  writeGuidance: string;
}

export interface SampleTranscript {
  id: string;
  title: string;
  turns: Turn[];
}

export type StageKey = 'understand' | 'plan' | 'write';

export type StageStatus = 'pending' | 'running' | 'done' | 'error';

export type InputMode = 'mic' | 'paste' | 'samples' | 'upload';

export type WriteStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'meta'; meta: StageMeta }
  | { type: 'error'; error: string };

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatCompletionLike {
  model: string;
  choices: { message: { content: string | null } }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  } | null;
}

export type ChatCompleter = (params: Record<string, unknown>) => Promise<ChatCompletionLike>;

export interface ChatStreamChunk {
  model?: string;
  choices: { delta?: { content?: string | null } }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  } | null;
}

export type ChatStreamer = (
  params: Record<string, unknown>,
) => AsyncIterable<ChatStreamChunk> | Promise<AsyncIterable<ChatStreamChunk>>;
