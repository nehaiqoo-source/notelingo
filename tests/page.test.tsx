// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '@/app/page';

const resultFor = (region: string) => ({
  patient: { name: null, age: null, sex: null },
  chiefComplaint: `Complaint ${region}`,
  note: { format: 'SOAP', sections: [{ heading: 'Subjective', body: `Body ${region}` }] },
  vitals: [],
  medications: [],
  codes: { system: 'ICD-10', items: [], billingHints: [] },
  doctorRegNo: null,
  patientHandout: { language: 'en', summary: 's', medicationInstructions: [], warningSigns: [], followUp: 'f' },
  redFlags: [],
  followUp: 'f',
  disclaimer: 'Not medical advice.',
});

const okBody = (region: string) => ({
  result: resultFor(region),
  meta: {
    servedModel: 'glm-5p3',
    latencyMs: 800,
    usage: { promptTokens: 10, completionTokens: 10, totalTokens: 20 },
    regionId: region,
    generatedAt: '2026-12-19T10:00:00.000Z',
  },
});

const jsonRes = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);

describe('Home page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });
  afterEach(cleanup);

  it('disables Generate on empty transcript and enables after loading a sample', () => {
    render(<Home />);
    expect((screen.getByTestId('generate-button') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    expect((screen.getByTestId('generate-button') as HTMLButtonElement).disabled).toBe(false);
  });

  it('resets patient language to region default when region changes', () => {
    render(<Home />);
    const patientSelect = screen.getByTestId('patient-lang') as HTMLSelectElement;
    expect(patientSelect.value).toBe('en');
    fireEvent.click(screen.getByTestId('region-india'));
    expect((screen.getByTestId('patient-lang') as HTMLSelectElement).value).toBe('hi');
  });

  it('ignores stale responses after a newer region switch', async () => {
    let resolveIndia: ((v: Response) => void) | null = null;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { regionId: string };
      if (body.regionId === 'india') {
        return new Promise<Response>((resolve) => {
          resolveIndia = resolve;
        });
      }
      return jsonRes(200, okBody(body.regionId));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    fireEvent.click(screen.getByTestId('generate-button'));
    await screen.findByText('Body us');

    fireEvent.click(screen.getByTestId('rerender-india'));
    fireEvent.click(screen.getByTestId('rerender-brazil'));
    await screen.findByText('Body brazil');

    await act(async () => {
      resolveIndia?.(await jsonRes(200, okBody('india')));
      await Promise.resolve();
    });

    expect(screen.getByText('Body brazil')).toBeTruthy();
    expect(screen.queryByText('Body india')).toBeNull();
  });

  it('clears stale output and sign-off when a region switch fails', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => jsonRes(200, okBody('us')))
      .mockImplementationOnce(() =>
        jsonRes(502, { error: 'The model service is unavailable. Please try again.' }),
      );
    vi.stubGlobal('fetch', fetchMock);
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    fireEvent.click(screen.getByTestId('generate-button'));
    await screen.findByText('Body us');

    fireEvent.click(screen.getByTestId('sign-checkbox'));
    fireEvent.change(screen.getByTestId('doctor-name'), { target: { value: 'Dr. Rao' } });
    expect(screen.getByTestId('print-note')).toBeTruthy();

    fireEvent.click(screen.getByTestId('rerender-india'));
    await waitFor(() => expect(screen.getByTestId('error-banner').textContent).toMatch(/unavailable/i));
    expect(screen.queryByText('Body us')).toBeNull();
    expect(screen.queryByTestId('print-note')).toBeNull();
    expect(screen.queryByText('Served via Nexus Auto')).toBeNull();
    expect((screen.getByTestId('sign-checkbox') as HTMLInputElement).checked).toBe(false);
  });

  it('hides previous output while a new generation is in flight', async () => {
    let resolveIndia: ((v: Response) => void) | null = null;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { regionId: string };
      if (body.regionId === 'india') {
        return new Promise<Response>((resolve) => {
          resolveIndia = resolve;
        });
      }
      return jsonRes(200, okBody(body.regionId));
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    fireEvent.click(screen.getByTestId('generate-button'));
    await screen.findByText('Body us');

    fireEvent.click(screen.getByTestId('rerender-india'));
    expect(screen.getByTestId('output-skeleton')).toBeTruthy();
    expect(screen.queryByText('Body us')).toBeNull();
    expect(screen.queryByText('Served via Nexus Auto')).toBeNull();

    await act(async () => {
      resolveIndia?.(await jsonRes(200, okBody('india')));
    });
    await screen.findByText('Body india');
  });

  it('does not call the API when switching region before any note exists', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    fireEvent.click(screen.getByTestId('region-india'));
    expect(fetchMock).not.toHaveBeenCalled();
    expect((screen.getByTestId('patient-lang') as HTMLSelectElement).value).toBe('hi');
  });

  it('keeps a patient-language override when the active region is clicked again', () => {
    const fetchMock = vi.fn(() => jsonRes(200, okBody('us')));
    vi.stubGlobal('fetch', fetchMock);
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    fireEvent.change(screen.getByTestId('patient-lang'), { target: { value: 'hi' } });
    fireEvent.click(screen.getByTestId('region-us'));
    expect((screen.getByTestId('patient-lang') as HTMLSelectElement).value).toBe('hi');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('renders the print-only note only after signing with a doctor name', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonRes(200, okBody('us'))));
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    fireEvent.click(screen.getByTestId('generate-button'));
    await screen.findByText('Body us');

    fireEvent.click(screen.getByTestId('sign-checkbox'));
    expect(screen.queryByTestId('print-note')).toBeNull();
    fireEvent.change(screen.getByTestId('doctor-name'), { target: { value: 'Dr. Rao' } });
    expect(screen.getByTestId('print-note')).toBeTruthy();
  });

  it('regenerates when the patient language changes after a note exists', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { patientLanguage: string; regionId: string };
      const base = okBody(body.regionId);
      const res = {
        ...base,
        result: {
          ...base.result,
          patientHandout: { ...base.result.patientHandout, language: body.patientLanguage },
          chiefComplaint: `Complaint ${body.patientLanguage}`,
        },
      };
      return jsonRes(200, res);
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    fireEvent.click(screen.getByTestId('generate-button'));
    await screen.findByText('Complaint en');

    fireEvent.change(screen.getByTestId('patient-lang'), { target: { value: 'hi' } });
    await screen.findByText('Complaint hi');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body)) as { patientLanguage: string };
    expect(secondBody.patientLanguage).toBe('hi');
  });

  it('shows a stale notice after the transcript is edited post-generation', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonRes(200, okBody('us'))));
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    fireEvent.click(screen.getByTestId('generate-button'));
    await screen.findByText('Body us');
    expect(screen.queryByTestId('stale-notice')).toBeNull();

    const firstTurn = screen.getAllByTestId(/^turn-text-/)[0] as HTMLTextAreaElement;
    fireEvent.change(firstTurn, { target: { value: 'Changed text' } });
    expect(screen.getByTestId('stale-notice')).toBeTruthy();
  });

  it('shows an error banner on API failure and keeps the transcript', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => jsonRes(502, { error: 'The model service is unavailable. Please try again.' })),
    );
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-us-hypertension'));
    fireEvent.click(screen.getByTestId('generate-button'));
    await waitFor(() => expect(screen.getByTestId('error-banner').textContent).toMatch(/unavailable/i));
    expect(screen.getByText(/Good morning Mr\. Miller/)).toBeTruthy();
  });
});
