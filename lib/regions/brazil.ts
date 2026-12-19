import type { RegionPack } from '../types';

export const brazil: RegionPack = {
  id: 'brazil',
  country: 'Brasil',
  flag: '🇧🇷',
  label: 'Brazil',
  clinicalLanguage: 'pt-BR',
  defaultConsultLanguage: 'pt-BR',
  defaultPatientLanguage: 'pt',
  noteFormatLabel: 'Consulta médica',
  sectionHeadings: ['Queixa Principal', 'História', 'Exame Físico', 'Avaliação', 'Conduta'],
  codeSystem: 'CID-10',
  includeCptHints: false,
  rxShowsQuantity: false,
  doctorRegNoPlaceholder: null,
  privacyLabel: 'Brasil · LGPD-aware template',
  disclaimer: 'Apenas demonstração — não é orientação médica. O médico deve revisar.',
  promptGuidance:
    'Write the clinical note in Brazilian Portuguese as a "Consulta médica" record using exactly these section headings in order: Queixa Principal, História, Exame Físico, Avaliação, Conduta. Write the clinical note, prescription and codes in Brazilian Portuguese. Use CID-10 codes. Do not include CPT billing hints; set codes.billingHints to an empty array. Use a Receituário layout; set quantity and refills to null and doctorRegNo to null.',
  printLabels: {
    chiefComplaint: 'Queixa principal',
    vitals: 'Sinais vitais',
    prescription: 'Receituário',
    codes: 'Códigos',
    patientHandout: 'Orientações ao paciente',
    warningSigns: 'Sinais de alerta',
    followUp: 'Retorno',
    doctorVerify: 'Para o médico verificar',
    reviewedBy: 'Revisado e aprovado por',
  },
};
