'use client';

export interface SignCardProps {
  doctorName: string;
  signed: boolean;
  disabled: boolean;
  onDoctorNameChange: (v: string) => void;
  onSignedChange: (v: boolean) => void;
  onPrint: () => void;
}

export function SignCard({
  doctorName,
  signed,
  disabled,
  onDoctorNameChange,
  onSignedChange,
  onPrint,
}: SignCardProps) {
  const canPrint = signed && doctorName.trim().length > 0 && !disabled;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          data-testid="sign-checkbox"
          checked={signed}
          disabled={disabled}
          onChange={(e) => onSignedChange(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 accent-teal-600"
        />
        I have reviewed this note
      </label>
      <input
        type="text"
        data-testid="doctor-name"
        value={doctorName}
        disabled={disabled}
        onChange={(e) => onDoctorNameChange(e.target.value)}
        placeholder="Doctor name"
        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100 disabled:opacity-50"
      />
      {signed && doctorName.trim().length > 0 && (
        <span className="text-sm font-medium text-teal-800">Reviewed &amp; approved by {doctorName.trim()}</span>
      )}
      <button
        type="button"
        data-testid="print-button"
        disabled={!canPrint}
        onClick={onPrint}
        className="ml-auto rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Export / Print
      </button>
    </div>
  );
}
