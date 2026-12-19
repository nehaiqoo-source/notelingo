// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OutputPane } from '@/components/OutputPane';
import { RoutingReceipt } from '@/components/RoutingReceipt';
import { SignCard } from '@/components/SignCard';
import { REGIONS } from '@/lib/regions';
import type { ConsultResult, NotesMeta } from '@/lib/types';

const baseResult = (overrides: Partial<ConsultResult> = {}): ConsultResult => ({
  patient: { name: 'Ramesh', age: '34', sex: 'male' },
  chiefComplaint: 'Fever for 2 days',
  note: { format: 'SOAP', sections: [{ heading: 'Subjective', body: 'Fever and cough' }] },
  vitals: [{ label: 'Temp', value: '101', unit: 'F' }],
  medications: [
    {
      genericName: 'paracetamol',
      dose: '500mg',
      route: 'oral',
      frequency: 'TDS',
      duration: '3 days',
      quantity: null,
      refills: null,
      instructions: 'खाने के बाद',
    },
  ],
  codes: {
    system: 'ICD-10',
    items: [{ code: 'R50.9', description: 'Fever, unspecified', confidence: 'high' }],
    billingHints: [],
  },
  doctorRegNo: null,
  patientHandout: {
    language: 'hi',
    summary: 'Aapko bukhar hai',
    medicationInstructions: ['Khane ke baad dawai lein'],
    warningSigns: ['Saans lene mein dikkat ho to turant aayein'],
    followUp: '48 ghante mein review',
  },
  redFlags: [],
  followUp: 'Review in 3 days',
  disclaimer: 'Not medical advice.',
  ...overrides,
});

const meta: NotesMeta = {
  servedModel: 'glm-5p3',
  latencyMs: 900,
  usage: { promptTokens: 1200, completionTokens: 400, totalTokens: 1600 },
  regionId: 'us',
  generatedAt: '2026-12-19T10:00:00.000Z',
};

describe('OutputPane', () => {
  afterEach(cleanup);

  it('renders all four tabs and note content', () => {
    render(<OutputPane result={baseResult()} meta={meta} status="idle" region={REGIONS.us} onRerenderRegion={vi.fn()} />);
    expect(screen.getByTestId('tab-note')).toBeTruthy();
    expect(screen.getByTestId('tab-rx')).toBeTruthy();
    expect(screen.getByTestId('tab-codes')).toBeTruthy();
    expect(screen.getByTestId('tab-handout')).toBeTruthy();
    expect(screen.getByText('Fever and cough')).toBeTruthy();
  });

  it('shows quantity and refills only when present', () => {
    const usResult = baseResult({
      medications: [
        {
          genericName: 'amlodipine',
          dose: '10mg',
          route: 'oral',
          frequency: 'OD',
          duration: '30 days',
          quantity: '30 tablets',
          refills: 2,
          instructions: 'Take in the morning',
        },
      ],
    });
    const { unmount } = render(
      <OutputPane result={usResult} meta={meta} status="idle" region={REGIONS.us} onRerenderRegion={vi.fn()} />,
    );
    fireEvent.click(screen.getByTestId('tab-rx'));
    expect(screen.getByText('30 tablets')).toBeTruthy();
    expect(screen.getByText('Quantity')).toBeTruthy();
    unmount();

    render(<OutputPane result={baseResult()} meta={meta} status="idle" region={REGIONS.india} onRerenderRegion={vi.fn()} />);
    fireEvent.click(screen.getByTestId('tab-rx'));
    expect(screen.queryByText('Quantity')).toBeNull();
    expect(screen.queryByText('Refills')).toBeNull();
  });

  it('shows CPT billing hints only when non-empty and shows doctorRegNo when set', () => {
    const withCpt = baseResult({
      codes: {
        system: 'ICD-10',
        items: [{ code: 'I10', description: 'Essential hypertension', confidence: 'high' }],
        billingHints: ['99214 — established patient visit'],
      },
    });
    const { unmount } = render(
      <OutputPane result={withCpt} meta={meta} status="idle" region={REGIONS.us} onRerenderRegion={vi.fn()} />,
    );
    fireEvent.click(screen.getByTestId('tab-codes'));
    expect(screen.getByText(/99214/)).toBeTruthy();
    unmount();

    render(
      <OutputPane
        result={baseResult({ doctorRegNo: '[Doctor Reg. No.]' })}
        meta={meta}
        status="idle"
        region={REGIONS.india}
        onRerenderRegion={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTestId('tab-rx'));
    expect(screen.getByText('[Doctor Reg. No.]')).toBeTruthy();
  });

  it('shows handout language and warning signs', () => {
    render(<OutputPane result={baseResult()} meta={meta} status="idle" region={REGIONS.india} onRerenderRegion={vi.fn()} />);
    fireEvent.click(screen.getByTestId('tab-handout'));
    expect(screen.getByText(/hi/)).toBeTruthy();
    expect(screen.getByText('Saans lene mein dikkat ho to turant aayein')).toBeTruthy();
  });

  it('shows the speed chip and skeleton state', () => {
    const { unmount } = render(
      <OutputPane result={baseResult()} meta={meta} status="idle" region={REGIONS.us} onRerenderRegion={vi.fn()} />,
    );
    expect(screen.getByText('Note ready in 0.9s')).toBeTruthy();
    unmount();
    render(<OutputPane result={null} meta={null} status="generating" region={REGIONS.us} onRerenderRegion={vi.fn()} />);
    expect(screen.getByTestId('output-skeleton')).toBeTruthy();
  });

  it('hides quantity columns and billing hints for regions that do not use them even if the model returned them', () => {
    const usShapeForIndia = baseResult({
      medications: [
        {
          genericName: 'paracetamol',
          dose: '500mg',
          route: 'oral',
          frequency: 'TDS',
          duration: '3 days',
          quantity: '15 tablets',
          refills: 1,
          instructions: 'खाने के बाद',
        },
      ],
      codes: {
        system: 'ICD-10',
        items: [{ code: 'R50.9', description: 'Fever', confidence: 'high' }],
        billingHints: ['99213'],
      },
    });
    render(
      <OutputPane result={usShapeForIndia} meta={meta} status="idle" region={REGIONS.india} onRerenderRegion={vi.fn()} />,
    );
    fireEvent.click(screen.getByTestId('tab-rx'));
    expect(screen.queryByText('Quantity')).toBeNull();
    fireEvent.click(screen.getByTestId('tab-codes'));
    expect(screen.queryByText(/99213/)).toBeNull();
  });

  it('shows a live timer while generating', () => {
    vi.useFakeTimers();
    try {
      render(<OutputPane result={null} meta={null} status="generating" region={REGIONS.us} onRerenderRegion={vi.fn()} />);
      expect(screen.getByTestId('output-skeleton').textContent).toMatch(/0s/);
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(screen.getByTestId('output-skeleton').textContent).toMatch(/3s/);
    } finally {
      vi.useRealTimers();
    }
  });

  it('re-render flag buttons call onRerenderRegion', () => {
    const onRerender = vi.fn();
    render(<OutputPane result={baseResult()} meta={meta} status="idle" region={REGIONS.us} onRerenderRegion={onRerender} />);
    fireEvent.click(screen.getByTestId('rerender-brazil'));
    expect(onRerender).toHaveBeenCalledWith('brazil');
  });
});

describe('RoutingReceipt', () => {
  afterEach(cleanup);

  it('shows served model, badge and tokens', () => {
    render(<RoutingReceipt meta={meta} />);
    expect(screen.getByText('glm-5p3')).toBeTruthy();
    expect(screen.getByText('Served via Nexus Auto')).toBeTruthy();
    expect(screen.getByText(/1600/)).toBeTruthy();
  });
});

describe('SignCard', () => {
  afterEach(cleanup);

  it('keeps print disabled until signed with a doctor name', () => {
    const onPrint = vi.fn();
    const { rerender } = render(
      <SignCard doctorName="" signed={false} disabled={false} onDoctorNameChange={vi.fn()} onSignedChange={vi.fn()} onPrint={onPrint} />,
    );
    expect((screen.getByTestId('print-button') as HTMLButtonElement).disabled).toBe(true);

    rerender(<SignCard doctorName="Dr. Rao" signed={true} disabled={false} onDoctorNameChange={vi.fn()} onSignedChange={vi.fn()} onPrint={onPrint} />);
    expect((screen.getByTestId('print-button') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText('Reviewed & approved by Dr. Rao')).toBeTruthy();
  });
});
