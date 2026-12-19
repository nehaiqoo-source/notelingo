'use client';

import { useCallback, useRef, useState } from 'react';
import { OutputPane } from '@/components/OutputPane';
import { RegionBar, type InputMode } from '@/components/RegionBar';
import { RoutingReceipt } from '@/components/RoutingReceipt';
import { SignCard } from '@/components/SignCard';
import { TranscriptPane } from '@/components/TranscriptPane';
import { useSpeechRecognition, type SpeechRole } from '@/hooks/useSpeechRecognition';
import { getRegion } from '@/lib/regions';
import { createRequestGate } from '@/lib/requestGate';
import { hasContent, truncateTurns } from '@/lib/transcript';
import type {
  ConsultLanguage,
  ConsultResult,
  NotesMeta,
  PatientLanguage,
  RegionId,
  SampleConsult,
  Turn,
  TurnRole,
} from '@/lib/types';

type Status = 'idle' | 'generating' | 'error';

const REGION_CHIP: Record<RegionId, string> = {
  us: 'bg-blue-50 text-blue-900 ring-blue-200',
  india: 'bg-orange-50 text-orange-900 ring-orange-200',
  brazil: 'bg-emerald-50 text-emerald-900 ring-emerald-200',
  germany: 'bg-slate-100 text-slate-800 ring-slate-300',
};

export default function Home() {
  const [regionId, setRegionId] = useState<RegionId>('us');
  const [consultLanguage, setConsultLanguage] = useState<ConsultLanguage>('en-US');
  const [patientLanguage, setPatientLanguage] = useState<PatientLanguage>('en');
  const [mode, setMode] = useState<InputMode>('mic');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pasteText, setPasteText] = useState('');
  const [result, setResult] = useState<ConsultResult | null>(null);
  const [meta, setMeta] = useState<NotesMeta | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [doctorName, setDoctorName] = useState('');
  const [signed, setSigned] = useState(false);
  const [truncatedNotice, setTruncatedNotice] = useState(false);

  const gateRef = useRef(createRequestGate());
  const listeningRoleRef = useRef<SpeechRole | null>(null);
  const turnSeqRef = useRef(0);

  const nextTurnId = () => {
    turnSeqRef.current += 1;
    return `turn-${turnSeqRef.current}`;
  };

  const addTurn = useCallback((role: TurnRole, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTurns((prev) => [...prev, { id: `turn-${Date.now()}-${prev.length}`, role, text: trimmed }]);
  }, []);

  const speech = useSpeechRecognition({
    lang: consultLanguage,
    onFinal: (text) => addTurn(listeningRoleRef.current ?? 'unknown', text),
  });
  listeningRoleRef.current = speech.listeningRole;

  const handleAddTurn = useCallback((t: { role: TurnRole; text: string }) => {
    addTurn(t.role, t.text);
  }, [addTurn]);

  const handleUpdateTurn = useCallback((id: string, text: string) => {
    setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, text } : t)));
  }, []);

  const handleDeleteTurn = useCallback((id: string) => {
    setTurns((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const generate = useCallback(
    async (overrides?: {
      regionId?: RegionId;
      patientLanguage?: PatientLanguage;
      consultLanguage?: ConsultLanguage;
    }) => {
      const cleanedTurns = turns
        .map(({ role, text }) => ({ role, text: text.trim() }))
        .filter((t) => t.text.length > 0);
      if (cleanedTurns.length === 0) return;

      const { turns: payloadTurns, truncated } = truncateTurns(cleanedTurns);
      setTruncatedNotice(truncated);

      const region = overrides?.regionId ?? regionId;
      const pLang = overrides?.patientLanguage ?? patientLanguage;
      const cLang = overrides?.consultLanguage ?? consultLanguage;

      const requestId = gateRef.current.next();
      setResult(null);
      setMeta(null);
      setSigned(false);
      setStatus('generating');
      setError(null);

      try {
        const res = await fetch('/api/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            turns: payloadTurns,
            regionId: region,
            consultLanguage: cLang,
            patientLanguage: pLang,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          result?: ConsultResult;
          meta?: NotesMeta;
          error?: string;
        };
        if (!gateRef.current.isLatest(requestId)) return;
        if (!res.ok || !data.result || !data.meta) {
          setStatus('error');
          setError(data.error ?? 'Something went wrong. Please try again.');
          return;
        }
        setResult(data.result);
        setMeta(data.meta);
        setSigned(false);
        setStatus('idle');
      } catch {
        if (!gateRef.current.isLatest(requestId)) return;
        setStatus('error');
        setError('Could not reach the server. Please try again.');
      }
    },
    [turns, regionId, patientLanguage, consultLanguage],
  );

  const handleRegionChange = useCallback(
    (id: RegionId) => {
      if (id === regionId) return;
      const pack = getRegion(id);
      setRegionId(id);
      setPatientLanguage(pack.defaultPatientLanguage);
      if (result !== null || status === 'generating') {
        void generate({ regionId: id, patientLanguage: pack.defaultPatientLanguage });
      }
    },
    [regionId, result, status, generate],
  );

  const handleRerenderRegion = useCallback(
    (id: RegionId) => {
      handleRegionChange(id);
    },
    [handleRegionChange],
  );

  const handleLoadSample = useCallback((s: SampleConsult) => {
    gateRef.current.next();
    setRegionId(s.regionId);
    setConsultLanguage(s.consultLanguage);
    setPatientLanguage(s.patientLanguage);
    setTurns(s.turns.map((t) => ({ ...t, id: nextTurnId() })));
    setResult(null);
    setMeta(null);
    setSigned(false);
    setError(null);
    setStatus('idle');
  }, []);

  const region = getRegion(regionId);
  const generating = status === 'generating';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 p-4 md:p-6 print:hidden">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                <span className="text-teal-700">Note</span>Lingo
              </h1>
              <p className="text-sm text-slate-500">The AI scribe that speaks every clinic&apos;s language.</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ${REGION_CHIP[regionId]}`}>
              {region.flag} {region.label} · {region.noteFormatLabel} · {region.codeSystem}
            </span>
          </div>
          <RegionBar
            regionId={regionId}
            consultLanguage={consultLanguage}
            patientLanguage={patientLanguage}
            mode={mode}
            onRegionChange={handleRegionChange}
            onConsultLanguageChange={(l) => {
              setConsultLanguage(l);
            }}
            onPatientLanguageChange={setPatientLanguage}
            onModeChange={(m) => {
              if (speech.listeningRole) speech.stop();
              setMode(m);
            }}
          />
        </header>

        <main className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <TranscriptPane
            mode={mode}
            turns={turns}
            pasteText={pasteText}
            interimText={speech.interimText}
            listeningRole={speech.listeningRole}
            micSupported={speech.supported}
            micError={speech.error}
            onStartRole={(r) => speech.start(r)}
            onStopMic={() => speech.stop()}
            onAddTurn={handleAddTurn}
            onUpdateTurn={handleUpdateTurn}
            onDeleteTurn={handleDeleteTurn}
            onLoadSample={handleLoadSample}
            onPasteChange={setPasteText}
          />

          <div className="flex min-h-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="generate-button"
                disabled={!hasContent(turns) || generating}
                onClick={() => void generate()}
                className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {generating ? 'Generating…' : `Generate ${region.noteFormatLabel} note`}
              </button>
              <span className="text-xs text-slate-500">
                {hasContent(turns) ? `${turns.length} turns ready` : 'Add transcript turns to enable generation'}
              </span>
            </div>

            {truncatedNotice && (
              <p
                data-testid="truncation-notice"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                Transcript is very long — only the most recent ~12,000 characters were sent to the model.
              </p>
            )}

            {error && (
              <div
                data-testid="error-banner"
                className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void generate()}
                  className="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Try again
                </button>
              </div>
            )}

            <OutputPane
              result={result}
              meta={meta}
              status={status}
              region={region}
              onRerenderRegion={handleRerenderRegion}
            />

            {meta && <RoutingReceipt meta={meta} />}

            <SignCard
              doctorName={doctorName}
              signed={signed}
              disabled={!result}
              onDoctorNameChange={setDoctorName}
              onSignedChange={setSigned}
              onPrint={() => window.print()}
            />
          </div>
        </main>

        <footer className="pb-2 text-center text-xs text-slate-400">
          <p className="font-medium text-slate-500">Demo only — not medical advice.</p>
          <p>Transcripts are sent to Fireworks for processing and are not stored by this app.</p>
        </footer>
      </div>

      {/* Print-only signed note */}
      {result && signed && doctorName.trim().length > 0 && status !== 'generating' && meta?.regionId === regionId && (
        <div data-testid="print-note" className="hidden p-8 print:block">
          <div className="mb-6 border-b border-slate-300 pb-3">
            <h1 className="text-xl font-bold">NoteLingo — {region.noteFormatLabel}</h1>
            <p className="text-sm text-slate-600">
              {region.flag} {region.label} · {region.privacyLabel} · {new Date(meta?.generatedAt ?? Date.now()).toLocaleString()}
            </p>
            <p className="mt-2 text-sm font-semibold">
              Reviewed &amp; approved by {doctorName.trim() || '—'}
            </p>
          </div>
          <p className="text-sm">
            <strong>Chief complaint:</strong> {result.chiefComplaint}
          </p>
          <div className="mt-4 space-y-3">
            {result.note.sections.map((s, i) => (
              <div key={i}>
                <h2 className="text-sm font-semibold uppercase tracking-wide">{s.heading}</h2>
                <p className="whitespace-pre-wrap text-sm">{s.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide">Prescription</h2>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {result.medications.map((m, i) => (
                <li key={i}>
                  {m.genericName} {m.dose} — {m.route}, {m.frequency}, {m.duration}
                  {m.quantity ? `, qty ${m.quantity}` : ''}
                  {m.refills !== null ? `, refills ${m.refills}` : ''} — {m.instructions}
                </li>
              ))}
            </ul>
            {result.doctorRegNo && <p className="mt-1 text-xs">{result.doctorRegNo}</p>}
          </div>
          <div className="mt-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide">Codes ({result.codes.system})</h2>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {result.codes.items.map((c, i) => (
                <li key={i}>
                  {c.code} — {c.description} ({c.confidence})
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide">
              Patient handout ({result.patientHandout.language})
            </h2>
            <p className="text-sm">{result.patientHandout.summary}</p>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {result.patientHandout.medicationInstructions.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
            <p className="mt-1 text-sm font-medium">Warning signs:</p>
            <ul className="list-disc pl-5 text-sm">
              {result.patientHandout.warningSigns.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
            <p className="mt-1 text-sm">Follow-up: {result.patientHandout.followUp}</p>
          </div>
          <p className="mt-6 text-xs text-slate-500">{result.disclaimer} Demo only — not medical advice.</p>
        </div>
      )}
    </div>
  );
}
