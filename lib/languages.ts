import type { OutputLanguage } from './types';

export interface OutputLanguageOption {
  id: OutputLanguage;
  label: string;
  promptName: string;
}

export const OUTPUT_LANGUAGES: OutputLanguageOption[] = [
  { id: 'auto', label: 'Auto (match speech)', promptName: 'the same language as the transcript' },
  { id: 'en', label: 'English', promptName: 'English' },
  { id: 'hi', label: 'Hindi', promptName: 'Hindi (Devanagari)' },
  {
    id: 'hinglish',
    label: 'Hinglish',
    promptName: 'Hinglish (Hindi in Latin script, natural code-mixed English)',
  },
  { id: 'es', label: 'Español', promptName: 'Spanish' },
  { id: 'pt', label: 'Português', promptName: 'Portuguese' },
  { id: 'de', label: 'Deutsch', promptName: 'German' },
  { id: 'fr', label: 'Français', promptName: 'French' },
];

export function getOutputLanguage(id: OutputLanguage): OutputLanguageOption {
  return OUTPUT_LANGUAGES.find((l) => l.id === id) ?? OUTPUT_LANGUAGES[0];
}
