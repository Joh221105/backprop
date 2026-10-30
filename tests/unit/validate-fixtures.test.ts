/**
 * Runs the validator on real files: the shipped content/ must pass, and the
 * deliberately broken fixture must be rejected with every expected error.
 */
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContentDir } from "../../src/content/loader.ts";
import { validateContent } from "../../src/core/validate/index.ts";

const ROOT = resolve(import.meta.dirname, "../..");

describe("content/ (the real content)", () => {
  const { files, problems } = loadContentDir(resolve(ROOT, "content"));
  const report = validateContent(files);

  it("parses and passes validation", () => {
    expect(problems).toEqual([]);
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it("includes the cosine-similarity sample concept", () => {
    expect(report.stats.concepts).toBeGreaterThanOrEqual(1);
  });

  it("passes strict mode: every planned concept is written (final acceptance check)", () => {
    const strict = validateContent(files, { strict: true });
    expect(strict.errors).toEqual([]);
    expect(strict.ok).toBe(true);
  });
});

describe("tests/fixtures/broken (deliberately broken)", () => {
  const { files, problems } = loadContentDir(resolve(ROOT, "tests/fixtures/broken"));
  const report = validateContent(files);
  const codes = new Set(report.errors.map((e) => e.code));

  it("is rejected", () => {
    expect(problems).toEqual([]);
    expect(report.ok).toBe(false);
  });

  // One entry per mistake planted in the fixture (see the BROKEN comments there).
  const expected = [
    "schema",
    "unknown-id",
    "cycle",
    "order-prerequisite",
    "order-bridge",
    "min-flashcards",
    "min-recall",
    "missing-layer",
    "missing-bridge",
    "missing-compare-card",
    "explain-on-glossary",
    "quick-check",
    "duplicate-option",
    "duplicate-term",
    "missing-disambiguation",
    "collision-compare-missing",
  ];

  it.each(expected)("reports %s", (code) => {
    expect(codes).toContain(code);
  });

  it("reports nothing unexpected", () => {
    expect([...codes].sort()).toEqual([...expected].sort());
  });
});
