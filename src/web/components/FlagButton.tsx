/**
 * "Flag as wrong or confusing" (PRD: Rules for all types). Opens a small
 * inline form (no browser dialogs); flags are listed on the Flagged page.
 */
import { useId, useState } from "react";
import { href } from "../router.ts";
import { useApp } from "../state.tsx";

export function FlagButton({ targetId }: { targetId: string }) {
  const app = useApp();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const fieldId = useId();

  if (sent) {
    return (
      <p className="flag-note muted small" role="status">
        Flagged. It's listed under <a href={href.flagged()}>Flagged content</a>.
      </p>
    );
  }
  if (!open) {
    return (
      <button className="link-button flag-button small" onClick={() => setOpen(true)}>
        Flag as wrong or confusing
      </button>
    );
  }
  return (
    <form
      className="flag-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await app.flag(targetId, reason);
          setSent(true);
        } finally {
          setSaving(false);
        }
      }}
    >
      <label htmlFor={fieldId} className="small">What seems wrong or confusing? (optional)</label>
      <textarea id={fieldId} className="text-area" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
      <div className="button-row">
        <button className="button small-button primary" type="submit" disabled={saving}>Save flag</button>
        <button className="button small-button" type="button" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
