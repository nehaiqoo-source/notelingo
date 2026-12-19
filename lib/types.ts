export type RegionId = 'us' | 'india' | 'brazil' | 'germany';

export type ConsultLanguage = 'en-US' | 'hi-IN' | 'es-ES' | 'pt-BR' | 'de-DE';

export type PatientLanguage = 'en' | 'hi' | 'es' | 'pt' | 'de';

export type TurnRole = 'doctor' | 'patient' | 'unknown';

export interface Turn {
  id: string;
  role: TurnRole;
  text: string;
}

export type Confidence = 'high' | 'medium' | 'low';

export interface ConsultResult {
  patient: { name: string | null; age: string | null; sex: string | null };
  chiefComplaint: string;
  note: {
    format: string;
    sections: { heading: string; body: string }[];
  };
  vitals: { label: string; value: string; unit: string }[];
  medications: {
    genericName: string;
    dose: string;
    route: string;
    frequency: string;
    duration: string;
    quantity: string | null;
    refills: number | null;
    instructions: string;
  }[];
  codes: {
    system: string;
    items: { code: string; description: string; confidence: Confidence }[];
    billingHints: string[];
  };
  doctorRegNo: string | null;
  patientHandout: {
    language: string;
    summary: string;
    medicationInstructions: string[];
    warningSigns: string[];
    followUp: string;
  };
  redFlags: string[];
  followUp: string;
  disclaimer: string;
}

export interface NotesRequest {
  turns: { role: TurnRole; text: string }[];
  regionId: RegionId;
  consultLanguage: ConsultLanguage;
  patientLanguage: PatientLanguage;
}

export interface NotesMeta {
  servedModel: string;
  latencyMs: number;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  regionId: RegionId;
  generatedAt: string;
}

export interface NotesResponse {
  result: ConsultResult;
  meta: NotesMeta;
}

export interface PrintLabels {
  chiefComplaint: string;
  vitals: string;
  prescription: string;
  codes: string;
  patientHandout: string;
  warningSigns: string;
  followUp: string;
  doctorVerify: string;
  reviewedBy: string;
}

export interface RegionPack {
  id: RegionId;
  country: string;
  flag: string;
  label: string;
  clinicalLanguage: 'en' | 'pt-BR' | 'de-DE';
  defaultConsultLanguage: ConsultLanguage;
  defaultPatientLanguage: PatientLanguage;
  noteFormatLabel: string;
  sectionHeadings: string[];
  codeSystem: 'ICD-10' | 'CID-10' | 'ICD-10-GM';
  includeCptHints: boolean;
  rxShowsQuantity: boolean;
  doctorRegNoPlaceholder: string | null;
  privacyLabel: string;
  disclaimer: string;
  promptGuidance: string;
  printLabels: PrintLabels;
}

export interface SampleConsult {
  id: string;
  title: string;
  regionId: RegionId;
  consultLanguage: ConsultLanguage;
  patientLanguage: PatientLanguage;
  turns: Turn[];
}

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
