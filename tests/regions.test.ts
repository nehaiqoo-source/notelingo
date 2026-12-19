import { describe, expect, it } from 'vitest';
import { REGION_LIST, REGIONS, getRegion } from '@/lib/regions';

describe('region packs', () => {
  it('has all four regions in display order', () => {
    expect(REGION_LIST.map((r) => r.id)).toEqual(['us', 'india', 'brazil', 'germany']);
  });

  it('pins language and code system per region', () => {
    expect(REGIONS.us).toMatchObject({
      clinicalLanguage: 'en',
      defaultPatientLanguage: 'en',
      codeSystem: 'ICD-10',
      includeCptHints: true,
      rxShowsQuantity: true,
      doctorRegNoPlaceholder: null,
    });
    expect(REGIONS.india).toMatchObject({
      clinicalLanguage: 'en',
      defaultPatientLanguage: 'hi',
      codeSystem: 'ICD-10',
      includeCptHints: false,
      rxShowsQuantity: false,
      doctorRegNoPlaceholder: '[Doctor Reg. No.]',
    });
    expect(REGIONS.brazil).toMatchObject({
      clinicalLanguage: 'pt-BR',
      defaultPatientLanguage: 'pt',
      codeSystem: 'CID-10',
    });
    expect(REGIONS.germany).toMatchObject({
      clinicalLanguage: 'de-DE',
      defaultPatientLanguage: 'de',
      codeSystem: 'ICD-10-GM',
    });
  });

  it('every pack has non-empty required fields and guidance', () => {
    for (const r of REGION_LIST) {
      for (const k of [
        'country',
        'flag',
        'label',
        'noteFormatLabel',
        'privacyLabel',
        'disclaimer',
        'promptGuidance',
      ] as const) {
        expect(r[k].trim().length).toBeGreaterThan(0);
      }
      expect(r.sectionHeadings.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('every pack has complete print labels', () => {
    for (const r of REGION_LIST) {
      for (const k of [
        'chiefComplaint',
        'vitals',
        'prescription',
        'codes',
        'patientHandout',
        'warningSigns',
        'followUp',
        'doctorVerify',
        'reviewedBy',
      ] as const) {
        expect(r.printLabels[k].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('getRegion returns the pack', () => {
    expect(getRegion('india').country).toBe('India');
  });
});
