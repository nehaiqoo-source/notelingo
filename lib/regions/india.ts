import type { RegionPack } from '../types';

export const india: RegionPack = {
  id: 'india',
  country: 'India',
  flag: '🇮🇳',
  label: 'India',
  clinicalLanguage: 'en',
  defaultConsultLanguage: 'hi-IN',
  defaultPatientLanguage: 'hi',
  noteFormatLabel: 'NMC-style consultation record',
  sectionHeadings: ['Chief Complaint', 'History', 'Examination', 'Assessment', 'Advice & Follow-up'],
  codeSystem: 'ICD-10',
  includeCptHints: false,
  rxShowsQuantity: false,
  doctorRegNoPlaceholder: '[Doctor Reg. No.]',
  privacyLabel: 'India · DPDP-aware template',
  disclaimer: 'Demo only — not medical advice. Doctor must review.',
  promptGuidance:
    'Write the clinical note as an NMC-style consultation record using exactly these section headings in order: Chief Complaint, History, Examination, Assessment, Advice & Follow-up. Write the clinical note, prescription and codes in English. Use ICD-10 codes. Do not include CPT billing hints; set codes.billingHints to an empty array. The prescription is an Indian Rx with generic drug names emphasized; set quantity and refills to null and set doctorRegNo to the placeholder "[Doctor Reg. No.]".',
  printLabels: {
    chiefComplaint: 'Chief complaint',
    vitals: 'Vitals',
    prescription: 'Prescription',
    codes: 'Codes',
    patientHandout: 'Patient handout',
    warningSigns: 'Warning signs',
    followUp: 'Follow-up',
    doctorVerify: 'For doctor to verify',
    reviewedBy: 'Reviewed & approved by',
  },
};
