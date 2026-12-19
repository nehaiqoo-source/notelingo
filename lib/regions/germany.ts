import type { RegionPack } from '../types';

export const germany: RegionPack = {
  id: 'germany',
  country: 'Deutschland',
  flag: '🇩🇪',
  label: 'Germany',
  clinicalLanguage: 'de-DE',
  defaultConsultLanguage: 'de-DE',
  defaultPatientLanguage: 'de',
  noteFormatLabel: 'Arztbrief',
  sectionHeadings: ['Befund', 'Diagnose', 'Therapie', 'Empfehlung'],
  codeSystem: 'ICD-10-GM',
  includeCptHints: false,
  rxShowsQuantity: false,
  doctorRegNoPlaceholder: null,
  privacyLabel: 'Deutschland · DSGVO-aware template',
  disclaimer: 'Nur Demo — keine medizinische Beratung. Der Arzt muss prüfen.',
  promptGuidance:
    'Write the clinical note in German as an Arztbrief using exactly these section headings in order: Befund, Diagnose, Therapie, Empfehlung. Write the clinical note, prescription and codes in German. Use ICD-10-GM codes. Do not include CPT billing hints; set codes.billingHints to an empty array. Use a Privatrezept-style layout; set quantity and refills to null and doctorRegNo to null.',
  printLabels: {
    chiefComplaint: 'Beschwerden',
    vitals: 'Vitalwerte',
    prescription: 'Verordnung',
    codes: 'Codes',
    patientHandout: 'Patienteninformation',
    warningSigns: 'Warnzeichen',
    followUp: 'Nachsorge',
    doctorVerify: 'Vom Arzt zu prüfen',
    reviewedBy: 'Geprüft und freigegeben von',
  },
};
