import { formatTranscriptForPrompt } from './transcript';
import type { ChatMessage, ConsultLanguage, PatientLanguage, RegionPack, TurnRole } from './types';

const CLINICAL_LANGUAGE_NAME: Record<RegionPack['clinicalLanguage'], string> = {
  en: 'English',
  'pt-BR': 'Brazilian Portuguese',
  'de-DE': 'German',
};

const PATIENT_LANGUAGE_NAME: Record<PatientLanguage, string> = {
  en: 'English',
  hi: 'Hindi',
  es: 'Spanish',
  pt: 'Portuguese',
  de: 'German',
};

export interface BuildMessagesInput {
  turns: { role: TurnRole; text: string }[];
  region: RegionPack;
  consultLanguage: ConsultLanguage;
  patientLanguage: PatientLanguage;
}

export function buildMessages(input: BuildMessagesInput): ChatMessage[] {
  const { turns, region, consultLanguage, patientLanguage } = input;
  const clinical = CLINICAL_LANGUAGE_NAME[region.clinicalLanguage];
  const patient = PATIENT_LANGUAGE_NAME[patientLanguage];

  const system = [
    'You are a medical documentation assistant. You turn a doctor-patient consultation transcript into a structured clinical note.',
    'Reply with ONLY a single JSON object that matches the required schema. Do not add markdown, commentary or any text outside the JSON.',
    '',
    'STRICT GUARDRAILS:',
    '- Document only what was said in the transcript. Never invent vitals, medications, dosages, allergies or history that the doctor did not state.',
    '- If a value was not mentioned, use null for nullable fields or an empty array/string as appropriate.',
    '- Use generic drug names only, exactly as stated by the doctor. Never add or change a dose.',
    '- Do not make diagnoses beyond what the doctor stated. List anything uncertain in redFlags for the doctor to double-check.',
    '- Mark ICD codes you are unsure about with confidence "low".',
    '',
    `REGION: ${region.country} (${region.noteFormatLabel}).`,
    region.promptGuidance,
    '',
    'LANGUAGE RULES:',
    `- Write the clinical note (note.sections), chiefComplaint, vitals, medication clinical fields (genericName, dose, route, frequency, duration), codes, redFlags, followUp and disclaimer in ${clinical}.`,
    `- Write the patientHandout (summary, medicationInstructions, warningSigns, followUp), medications[].instructions and patientHandout.language in ${patient} (language code "${patientLanguage}").`,
    `- The consultation was spoken in ${consultLanguage}; the transcript may be code-mixed. Translate as needed into the output languages above.`,
    '',
    'SCHEMA FIELDS:',
    '- patient: { name, age, sex } — nullable strings.',
    `- note.format: "${region.noteFormatLabel}". note.sections: ordered array of { heading, body } using these headings in order: ${region.sectionHeadings.join(', ')}.`,
    `- codes.system: "${region.codeSystem}". codes.items: up to 6 suggested codes { code, description, confidence } with confidence high|medium|low. codes.billingHints: ${
      region.includeCptHints
        ? 'include CPT billing hints where reasonable.'
        : 'do not include CPT billing hints; set codes.billingHints to an empty array.'
    }`,
    `- medications: array of { genericName, dose, route, frequency, duration, quantity, refills, instructions }. ${
      region.rxShowsQuantity
        ? 'Include quantity and refills for every medication.'
        : 'Set quantity and refills to null for every medication.'
    }`,
    `- doctorRegNo: ${region.doctorRegNoPlaceholder ? `"${region.doctorRegNoPlaceholder}"` : 'null'}.`,
    `- patientHandout: { language: "${patientLanguage}", summary, medicationInstructions[], warningSigns[], followUp } in ${patient}.`,
    `- redFlags: array of strings for the doctor to verify. followUp: string. disclaimer: use exactly this text: "${region.disclaimer}"`,
  ].join('\n');

  const user = [
    `Consult language: ${consultLanguage}`,
    `Patient language: ${patientLanguage}`,
    `Region: ${region.id}`,
    '',
    'Consultation transcript:',
    formatTranscriptForPrompt(turns),
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}
