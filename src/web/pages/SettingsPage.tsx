/**
 * Settings and data (PRD: Settings and data): daily caps, target retention,
 * theme and font size; export and import of everything; and reset, which
 * needs a typed confirmation word.
 */
import { useRef, useState } from "react";
import type { Settings } from "../../schema/progress.ts";
import { api } from "../api.ts";
import { useApp } from "../state.tsx";

const RESET_WORD = "RESET";

export function SettingsPage() {
  const app = useApp();
  const s = app.progress.settings;
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async (patch: Partial<Settings>) => {
    setError(null);
    try {
      await app.updateSettings(patch);
      setStatus("Saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="page settings">
      <h1>Settings</h1>
      {status && <p className="muted small" role="status">{status}</p>}
      {error && <p className="callout warning" role="alert">{error}</p>}

      <section aria-labelledby="study-title">
        <h2 id="study-title">Study</h2>
        <NumberField label="New concepts per day" value={s.newPerDay} min={0} max={500} onSave={(v) => save({ newPerDay: v })} />
        <NumberField label="Reviews per day" value={s.reviewsPerDay} min={0} max={5000} onSave={(v) => save({ reviewsPerDay: v })} />
        <label className="field">
          <span>Target retention: {Math.round(s.targetRetention * 100)}%</span>
          <input
            type="range"
            min={0.8}
            max={0.95}
            step={0.01}
            value={s.targetRetention}
            onChange={(e) => void save({ targetRetention: Number(e.target.value) })}
            aria-describedby="retention-help"
          />
          <span id="retention-help" className="muted small">
            How likely you should be to remember a concept when it comes due. Higher means more frequent reviews.
          </span>
        </label>
      </section>

      <section aria-labelledby="look-title">
        <h2 id="look-title">Appearance</h2>
        <fieldset className="field radio-row">
          <legend>Theme</legend>
          {(["system", "light", "dark"] as const).map((t) => (
            <label key={t} className="check">
              <input type="radio" name="theme" checked={s.theme === t} onChange={() => void save({ theme: t })} />
              {t === "system" ? "Match system" : t === "light" ? "Light" : "Dark"}
            </label>
          ))}
        </fieldset>
        <label className="field">
          <span>Font size: {Math.round(s.fontScale * 100)}%</span>
          <input type="range" min={0.8} max={1.6} step={0.05} value={s.fontScale} onChange={(e) => void save({ fontScale: Number(e.target.value) })} />
        </label>
      </section>

      <DataSection />
    </div>
  );
}

function NumberField({ label, value, min, max, onSave }: { label: string; value: number; min: number; max: number; onSave: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  const commit = () => {
    const n = Number(text);
    if (Number.isInteger(n) && n >= min && n <= max && n !== value) onSave(n);
    else setText(String(value));
  };
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        className="text-input narrow-input"
        min={min}
        max={max}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
      />
    </label>
  );
}

function DataSection() {
  const app = useApp();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{ name: string; data: unknown } | null>(null);
  const [confirmWord, setConfirmWord] = useState("");

  const readFile = async (file: File) => {
    setError(null);
    setMessage(null);
    try {
      setPendingImport({ name: file.name, data: JSON.parse(await file.text()) });
    } catch {
      setError("That file is not valid JSON.");
    }
  };

  return (
    <section aria-labelledby="data-title">
      <h2 id="data-title">Your data</h2>
      <p className="muted small">
        Progress is stored only on this computer, with a daily backup (the last 7 are kept) in the data folder's backups.
      </p>
      {message && <p className="callout info" role="status">{message}</p>}
      {error && <p className="callout warning" role="alert">{error}</p>}

      <h3>Export</h3>
      <p className="small">One JSON file with all progress, your terms, flags and settings.</p>
      <a className="button" href={api.exportUrl} download>Download export</a>

      <h3>Import</h3>
      <p className="small">Restores an export. This replaces everything currently stored.</p>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void readFile(file);
          e.target.value = "";
        }}
        aria-label="Choose an export file to import"
      />
      {pendingImport && (
        <div className="callout warning">
          <p>Replace all current progress with <strong>{pendingImport.name}</strong>?</p>
          <div className="button-row">
            <button
              className="button danger"
              onClick={async () => {
                try {
                  await app.importData(pendingImport.data);
                  setMessage("Import complete.");
                } catch (err) {
                  setError(`Import failed, nothing was changed: ${err instanceof Error ? err.message : String(err)}`);
                } finally {
                  setPendingImport(null);
                }
              }}
            >
              Yes, replace everything
            </button>
            <button className="button" onClick={() => setPendingImport(null)}>Cancel</button>
          </div>
        </div>
      )}

      <h3>Reset progress</h3>
      <p className="small">
        Clears all reviews, answers, finished lessons and flags. Your own terms and settings are kept. Type <strong>{RESET_WORD}</strong> to
        confirm.
      </p>
      <form
        className="button-row"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await app.reset(confirmWord);
            setConfirmWord("");
            setMessage("Progress reset.");
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
          }
        }}
      >
        <label className="sr-only" htmlFor="reset-word">Confirmation word</label>
        <input id="reset-word" className="text-input narrow-input" value={confirmWord} onChange={(e) => setConfirmWord(e.target.value)} autoComplete="off" />
        <button className="button danger" type="submit" disabled={confirmWord !== RESET_WORD}>Reset progress</button>
      </form>
    </section>
  );
}
