/**
 * The optional Visual section of a concept page. Formulas render with KaTeX.
 * Diagrams and interactive widgets come from a registry keyed by concept id;
 * the content file's `visual.spec` describes what each should show. Visuals
 * that have not been built yet render nothing (they arrive in Phase 5).
 */
import type { ComponentType } from "react";
import type { Visual as VisualSpec } from "../../schema/content.ts";
import { Markdown } from "./Markdown.tsx";
import { CosineSimilarityWidget } from "./widgets/CosineSimilarityWidget.tsx";

const WIDGETS: Record<string, ComponentType> = {
  "cosine-similarity": CosineSimilarityWidget,
};

export function hasVisual(conceptId: string, visual: VisualSpec | undefined): boolean {
  return !!visual && (visual.kind === "formula" || conceptId in WIDGETS);
}

export function Visual({ conceptId, visual }: { conceptId: string; visual: VisualSpec | undefined }) {
  if (!visual) return null;
  if (visual.kind === "formula") {
    const source = visual.spec.includes("$") ? visual.spec : `$$${visual.spec}$$`;
    return <Markdown text={source} noLinks />;
  }
  const Widget = WIDGETS[conceptId];
  return Widget ? <Widget /> : null;
}
