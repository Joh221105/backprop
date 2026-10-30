/**
 * Glossary search (PRD: Glossary search): instant, typo-tolerant search over
 * terms, aliases and definitions, plus an A to Z index with the same filters
 * as free browse. Each result shows term, definition, module, status and source;
 * colliding meanings each show their own module, so they can be told apart.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { BundleConcept } from "../../core/content/bundle.ts";
import { buildSearchIndex, search } from "../../core/search.ts";
import { conceptStatus, type ConceptStatus, isWeak } from "../../core/srs/labels.ts";
import { STATUS_LABELS } from "../components/Sidebar.tsx";
import { href } from "../router.ts";
import { useApp } from "../state.tsx";

type StatusFilter = ConceptStatus | "weak" | "all";
interface Filters {
  part: string;
  module: string;
  source: "all" | "notes" | "added" | "user-added";
  status: StatusFilter;
}

const SOURCE_LABELS: Record<BundleConcept["source"], string> = {
  notes: "Your notes",
  added: "Added",
  "user-added": "Your term",
};

export function SearchPage({ initialQuery }: { initialQuery: string }) {
  const app = useApp();
  const { content, items } = app;
  const [query, setQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<Filters>({ part: "all", module: "all", source: "all", status: "all" });
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);
  // Keep the address bar in sync so a search can be bookmarked or shared.
  useEffect(() => {
    const target = href.search(query.trim());
    if (window.location.hash !== target) history.replaceState(null, "", target);
  }, [query]);

  const index = useMemo(
    () =>
      buildSearchIndex(
        content.conceptOrder.map((id) => {
          const c = content.concepts[id]!;
          return { id, term: c.term, aliases: c.aliases, definition: c.definition };
        }),
      ),
    [content],
  );

  const passes = (c: BundleConcept) => {
    if (filters.part !== "all" && c.partId !== filters.part) return false;
    if (filters.module !== "all" && c.moduleId !== filters.module) return false;
    if (filters.source !== "all" && c.source !== filters.source) return false;
    if (filters.status !== "all") {
      const item = items.get(c.id);
      if (filters.status === "weak") return !!item && isWeak(item.fsrsState);
      if (conceptStatus(item) !== filters.status) return false;
    }
    return true;
  };

  const results: BundleConcept[] = query.trim()
    ? search(index, query, 100).map((h) => content.concepts[h.id]!).filter(passes)
    : content.conceptOrder
        .map((id) => content.concepts[id]!)
        .filter(passes)
        .sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: "base" }));

  // A to Z: group by first letter when there is no query.
  const groups = new Map<string, BundleConcept[]>();
  if (!query.trim()) {
    for (const c of results) {
      const letter = /[a-z]/i.test(c.term[0] ?? "") ? c.term[0]!.toUpperCase() : "#";
      if (!groups.has(letter)) groups.set(letter, []);
      groups.get(letter)!.push(c);
    }
  }

  const update = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  return (
    <div className="page search-page">
      <h1>Glossary</h1>
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="glossary-search" className="sr-only">Search terms, aliases and definitions</label>
        <input
          ref={input}
          id="glossary-search"
          type="search"
          className="text-input big-input"
          placeholder="Search terms, aliases and definitions"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      </form>
      <div className="filters" aria-label="Filter results">
        <FilterSelect label="Part" value={filters.part} onChange={(part) => update({ part, module: "all" })}
          options={[["all", "All parts"], ...content.parts.map((p): [string, string] => [p.id, p.title])]} />
        <FilterSelect label="Module" value={filters.module} onChange={(module) => update({ module })}
          options={[["all", "All modules"], ...content.modules
            .filter((m) => m.lessonIds.length > 0 && (filters.part === "all" || m.partId === filters.part))
            .map((m): [string, string] => [m.id, `${m.order}. ${m.title}`])]} />
        <FilterSelect label="Source" value={filters.source} onChange={(source) => update({ source: source as Filters["source"] })}
          options={[["all", "Any source"], ["notes", "Your notes"], ["added", "Added"], ["user-added", "Your terms"]]} />
        <FilterSelect label="Status" value={filters.status} onChange={(status) => update({ status: status as StatusFilter })}
          options={[["all", "Any status"], ...(Object.keys(STATUS_LABELS) as ConceptStatus[]).map((s): [string, string] => [s, STATUS_LABELS[s]]), ["weak", "Weak"]]} />
      </div>

      <p className="muted small" role="status">
        {results.length} {results.length === 1 ? "concept" : "concepts"}
        {query.trim() ? ` matching “${query.trim()}”` : ", A to Z"}
      </p>

      {query.trim() ? (
        <ResultList results={results} />
      ) : (
        <>
          <nav className="az-jump" aria-label="Jump to letter">
            {[...groups.keys()].map((letter) => (
              <a key={letter} href={`#az-${letter}`} onClick={(e) => {
                e.preventDefault();
                document.getElementById(`az-${letter}`)?.scrollIntoView();
              }}>{letter}</a>
            ))}
          </nav>
          {[...groups].map(([letter, list]) => (
            <section key={letter} aria-labelledby={`az-${letter}`}>
              <h2 id={`az-${letter}`} className="az-letter">{letter}</h2>
              <ResultList results={list} />
            </section>
          ))}
        </>
      )}
      {results.length === 0 && (
        <p>
          Nothing found. <a href={href.add()}>Add “{query.trim() || "a new term"}” as your own term</a>.
        </p>
      )}
    </div>
  );
}

function ResultList({ results }: { results: BundleConcept[] }) {
  const { content, items } = useApp();
  return (
    <ul className="results">
      {results.map((c) => {
        const mod = content.modules.find((m) => m.id === c.moduleId);
        const status = conceptStatus(items.get(c.id));
        return (
          <li key={c.id} className="result">
            <a href={href.concept(c.id)} className="result-term">
              {c.term}
              {c.aliases.length > 0 && <span className="aliases"> ({c.aliases.join(", ")})</span>}
            </a>
            <p className="result-def">{c.definition}</p>
            <p className="result-meta small">
              <span>{mod ? `Module ${mod.order}: ${mod.title}` : "Not in a module"}</span>
              <span><span className={`dot dot-${status}`} aria-hidden="true" /> {STATUS_LABELS[status]}</span>
              <span>{SOURCE_LABELS[c.source]}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function FilterSelect(props: { label: string; value: string; onChange: (v: string) => void; options: Array<[string, string]> }) {
  return (
    <label className="select">
      <span>{props.label}</span>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  );
}
