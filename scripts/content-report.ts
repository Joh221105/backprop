/**
 * content-report: a summary for each content batch (PRD: Content in batches).
 *
 *   npm run report
 *
 * Prints, per Part and module: written vs planned concepts, core share, hard
 * concepts, flashcards and questions; every notes correction applied; term
 * collision coverage; and "forward mentions" (a concept's text using the term
 * of a concept taught later, which the learner may not know yet).
 */
import { resolve } from "node:path";
import { buildContentBundle, type BundleConcept } from "../src/core/content/bundle.ts";
import { comparePairId } from "../src/core/content/lookup.ts";
import { buildTermMatcher, splitByTerms } from "../src/core/term-links.ts";
import { validateAndIndex } from "../src/core/validate/index.ts";
import { loadContentDir } from "../src/content/loader.ts";

const { files } = loadContentDir(resolve(import.meta.dirname, "../content"));
const { report, index } = validateAndIndex(files);
if (!index) {
  console.error("curriculum.yaml is missing or invalid; run npm run validate.");
  process.exit(1);
}
const bundle = buildContentBundle(index);
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "-");

// --- Counts per module -----------------------------------------------------------
console.log("CONTENT REPORT\n");
let totalWritten = 0;
let totalPlanned = 0;
for (const part of bundle.parts) {
  console.log(`${part.title}`);
  for (const mod of bundle.modules.filter((m) => m.partId === part.id)) {
    const concepts = bundle.conceptOrder.map((id) => bundle.concepts[id]!).filter((c) => c.moduleId === mod.id);
    totalWritten += concepts.length;
    totalPlanned += mod.planned.length;
    if (concepts.length === 0) {
      console.log(`  ${String(mod.order).padStart(2)}. ${mod.title}: 0 / ${mod.planned.length} written`);
      continue;
    }
    const ids = new Set(concepts.map((c) => c.id));
    const cards = bundle.flashcards.filter((f) => (f.kind === "compare" ? ids.has(f.pairIds[0]) || ids.has(f.pairIds[1]) : ids.has(f.conceptId)));
    const questions = bundle.questions.filter((q) => q.conceptIds.some((id) => ids.has(id)));
    const core = concepts.filter((c) => c.core).length;
    const hard = concepts.filter((c) => c.difficulty === "hard").map((c) => c.id);
    console.log(
      `  ${String(mod.order).padStart(2)}. ${mod.title}: ${concepts.length} / ${mod.planned.length} written, ` +
        `${mod.lessonIds.length} lessons, ${pct(core, concepts.length)} core, ${cards.length} cards, ${questions.length} questions` +
        (hard.length ? `\n      hard: ${hard.join(", ")}` : ""),
    );
  }
}
console.log(`\nTotal: ${totalWritten} of ${totalPlanned} planned concepts written (${pct(totalWritten, totalPlanned)}).`);
console.log(`Validator: ${report.errors.length} errors, ${report.warnings.length} warnings.\n`);

// --- Notes corrections ---------------------------------------------------------------
const corrected = bundle.conceptOrder.map((id) => bundle.concepts[id]!).filter((c) => c.notesCorrection);
const fromNotes = bundle.conceptOrder.map((id) => bundle.concepts[id]!).filter((c) => c.source === "notes");
console.log(`NOTES: ${fromNotes.length} written concepts come from the learner's notes; ${corrected.length} carr${corrected.length === 1 ? "ies" : "y"} a correction.`);
for (const c of corrected) console.log(`  - ${c.id}: ${oneLine(c.notesCorrection!)}`);
console.log();

// --- Collisions ----------------------------------------------------------------------
console.log("TERM COLLISIONS (written members / total, compare card present):");
const comparePairs = new Set(
  bundle.flashcards.flatMap((f) => (f.kind === "compare" ? [comparePairId(f.pairIds[0], f.pairIds[1])] : [])),
);
for (const group of bundle.collisions) {
  const written = group.conceptIds.filter((id) => bundle.concepts[id]);
  if (written.length === 0) continue;
  const covered = written.every((id) => group.conceptIds.some((other) => other !== id && comparePairs.has(comparePairId(id, other))));
  console.log(`  - ${group.word}: ${written.length} / ${group.conceptIds.length} written, compare cards ${covered ? "ok" : "MISSING"}`);
}
console.log();

// --- Forward mentions -------------------------------------------------------------------
// Terms of WRITTEN later concepts get auto-linked in the app, so they are only
// worth a look; this lists them so authors can check each one is explained in place.
const matcher = buildTermMatcher(bundle);
const forward: string[] = [];
for (const id of bundle.conceptOrder) {
  const c = bundle.concepts[id]!;
  const text = [c.definition, c.analogy, c.simpleExplanation ?? "", c.deepExplanation, c.example].join("\n");
  const later = new Set<string>();
  for (const seg of splitByTerms(text, matcher, new Set(), new Set([id]))) {
    if (!seg.conceptId) continue;
    const target = bundle.concepts[seg.conceptId] as BundleConcept;
    if (target.position > c.position && !sameIndependentTrackMismatch(c, target)) later.add(target.term);
  }
  if (later.size) forward.push(`  - ${id} mentions later: ${[...later].join(", ")}`);
}
console.log(`FORWARD MENTIONS (auto-linked in the app; check each is explained where used): ${forward.length}`);
for (const line of forward) console.log(line);

function oneLine(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > 140 ? `${flat.slice(0, 137)}...` : flat;
}

/** Part 6 is an independent track; its order relative to Parts 1-5 is not "later". */
function sameIndependentTrackMismatch(a: BundleConcept, b: BundleConcept): boolean {
  return (a.partId === "part-6-computing") !== (b.partId === "part-6-computing");
}
