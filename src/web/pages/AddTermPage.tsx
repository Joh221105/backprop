/**
 * Add a term (PRD: Add a term). Only term and definition are required, so a
 * new term takes seconds: type, Tab, type, Enter. The concept gets two
 * flashcards and enters the review queue immediately.
 */
import { useMemo, useState } from "react";
import { normalizeTerm } from "../../core/text.ts";
import { href, navigate } from "../router.ts";
import { useApp } from "../state.tsx";

export function AddTermPage() {
  const app = useApp();
  const { content } = app;
  const [term, setTerm] = useState("");
  const [definition, setDefinition] = useState("");
  const [aliases, setAliases] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [analogy, setAnalogy] = useState("");
  const [notes, setNotes] = useState("");
  const [related, setRelated] = useState<string[]>([]);
  const [relatedQuery, setRelatedQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [added, setAdded] = useState<{ id: string; term: string } | null>(null);

  // Warn (don't block) when the term already exists.
  const existing = useMemo(() => {
    const key = normalizeTerm(term);
    if (!key) return undefined;
    return content.conceptOrder.map((id) => content.concepts[id]!).find(
      (c) => normalizeTerm(c.term) === key || c.aliases.some((a) => normalizeTerm(a) === key),
    );
  }, [term, content]);

  const suggestions = useMemo(() => {
    const q = normalizeTerm(relatedQuery);
    if (!q) return [];
    return content.conceptOrder
      .map((id) => content.concepts[id]!)
      .filter((c) => !related.includes(c.id) && (normalizeTerm(c.term).includes(q) || c.aliases.some((a) => normalizeTerm(a).includes(q))))
      .slice(0, 6);
  }, [relatedQuery, related, content]);

  const reset = () => {
    setTerm(""); setDefinition(""); setAliases(""); setModuleId(""); setAnalogy(""); setNotes(""); setRelated([]); setRelatedQuery("");
  };

  const submit = async () => {
    if (!term.trim() || !definition.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const concept = await app.addTerm({
        term,
        definition,
        aliases: aliases.split(",").map((a) => a.trim()).filter(Boolean),
        moduleId: moduleId || null,
        analogy,
        notes,
        related,
      });
      setAdded({ id: concept.id, term: concept.term });
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page add-term">
      <h1>Add a term</h1>
      <p className="muted">Only the term and a definition are needed. It goes straight into your reviews with two flashcards.</p>

      {added && (
        <p className="callout info" role="status">
          Added <a href={href.concept(added.id)}>{added.term}</a>. It's in your review queue now. Add another below, or{" "}
          <a href={href.terms()}>see your terms</a>.
        </p>
      )}
      {error && <p className="callout warning" role="alert">{error}</p>}

      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        onKeyDown={(e) => {
          // Ctrl/Cmd+Enter saves from anywhere in the form, even inside a text area.
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void submit();
          }
        }}
      >
        <label className="field">
          <span>Term <span aria-hidden="true">*</span></span>
          <input className="text-input" value={term} onChange={(e) => setTerm(e.target.value)} required autoFocus autoComplete="off" />
        </label>
        {existing && (
          <p className="muted small" role="note">
            Already in the course as <a href={href.concept(existing.id)}>{existing.term}</a>. You can still add your own.
          </p>
        )}
        <label className="field">
          <span>Definition <span aria-hidden="true">*</span></span>
          <input className="text-input" value={definition} onChange={(e) => setDefinition(e.target.value)} required autoComplete="off" />
        </label>
        <button className="button primary" type="submit" disabled={!term.trim() || !definition.trim() || saving}>
          Add term <kbd>Enter</kbd>
        </button>

        <details className="optional-fields">
          <summary>Optional details</summary>
          <label className="field">
            <span>Aliases (comma separated)</span>
            <input className="text-input" value={aliases} onChange={(e) => setAliases(e.target.value)} autoComplete="off" />
          </label>
          <label className="field">
            <span>Module</span>
            <select className="text-input" value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
              <option value="">None</option>
              {content.modules.map((m) => (
                <option key={m.id} value={m.id}>{m.order}. {m.title}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Analogy</span>
            <textarea className="text-area" rows={2} value={analogy} onChange={(e) => setAnalogy(e.target.value)} />
          </label>
          <label className="field">
            <span>Notes</span>
            <textarea className="text-area" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <div className="field">
            <label htmlFor="related-search">Related terms</label>
            {related.length > 0 && (
              <ul className="chips">
                {related.map((id) => (
                  <li key={id}>
                    {content.concepts[id]?.term ?? id}{" "}
                    <button type="button" className="link-button" aria-label={`Remove ${content.concepts[id]?.term ?? id}`}
                      onClick={() => setRelated((r) => r.filter((x) => x !== id))}>×</button>
                  </li>
                ))}
              </ul>
            )}
            <input
              id="related-search"
              className="text-input"
              value={relatedQuery}
              onChange={(e) => setRelatedQuery(e.target.value)}
              placeholder="Start typing to find a concept"
              autoComplete="off"
              role="combobox"
              aria-expanded={suggestions.length > 0}
              aria-controls="related-options"
              onKeyDown={(e) => {
                if (e.key === "Enter" && suggestions[0]) {
                  e.preventDefault();
                  setRelated((r) => [...r, suggestions[0]!.id]);
                  setRelatedQuery("");
                }
              }}
            />
            {suggestions.length > 0 && (
              <ul id="related-options" className="suggestions" role="listbox">
                {suggestions.map((c) => (
                  <li key={c.id} role="option" aria-selected="false">
                    <button type="button" className="link-button" onClick={() => {
                      setRelated((r) => [...r, c.id]);
                      setRelatedQuery("");
                    }}>
                      {c.term}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
      </form>
      <p className="muted small">
        Tip: press <kbd>Ctrl</kbd>+<kbd>Enter</kbd> to save from any field. <button className="link-button" onClick={() => navigate(href.terms())}>Your terms</button>
      </p>
    </div>
  );
}
