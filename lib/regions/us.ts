import type { RegionPack } from '../types';

export const us: RegionPack = {
  id: 'us',
  country: 'United States',
  flag: '🇺🇸',
  label: 'US',
  clinicalLanguage: 'en',
  defaultConsultLanguage: 'en-US',
  defaultPatientLanguage: 'en',
  noteFormatLabel: 'SOAP',
  sectionHeadings: ['Subjective', 'Objective', 'Assessment', 'Plan'],
  codeSystem: 'ICD-10',
  includeCptHints: true,
  rxShowsQuantity: true,
  doctorRegNoPlaceholder: null,
  privacyLabel: 'US · HIPAA-aware template',
  disclaimer: 'Demo only — not medical advice. Doctor must review.',
  promptGuidance:
    'Write the clinical note as a US SOAP note using exactly these section headings in order: Subjective, Objective, Assessment, Plan. Write the clinical note, prescription and codes in English. Use ICD-10 codes and include CPT billing hints in codes.billingHints where reasonable. The prescription layout is a standard US Rx: include quantity and refills for every medication. Set doctorRegNo to null.',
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
