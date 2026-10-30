/** Typed-recall matching, rubric ratings and glossary search. */
import { describe, expect, it } from "vitest";
import { editDistance, matchTypedAnswer, suggestRecallRating, suggestRubricRating } from "../../src/core/matching.ts";
import { buildSearchIndex, search } from "../../src/core/search.ts";

describe("typed recall matching", () => {
  const iou = ["Intersection over Union", "IoU"];

  it("accepts the term or any alias, ignoring case, punctuation and hyphens", () => {
    expect(matchTypedAnswer("IoU", iou).kind).toBe("exact");
    expect(matchTypedAnswer("iou", iou).kind).toBe("exact");
    expect(matchTypedAnswer("intersection-over-union", iou).kind).toBe("exact");
    expect(matchTypedAnswer("  Intersection over union. ", iou).kind).toBe("exact");
    expect(matchTypedAnswer("intersectionoverunion", iou).kind).toBe("exact");
  });

  it("allows up to 2 typos for answers over 6 characters", () => {
    const result = matchTypedAnswer("intersecton ovr union", iou);
    expect(result).toMatchObject({ kind: "fuzzy", matched: "Intersection over Union", distance: 2 });
    expect(matchTypedAnswer("intrsecton ovr union", iou).kind).toBe("wrong"); // 3 typos
  });

  it("allows no typos for short answers", () => {
    expect(matchTypedAnswer("IoX", iou).kind).toBe("wrong");
    expect(matchTypedAnswer("matrx", ["matrix"]).kind).toBe("wrong"); // "matrix" is 6 characters
    expect(matchTypedAnswer("tenser", ["tensor"]).kind).toBe("wrong");
    expect(matchTypedAnswer("histogarm", ["histogram"]).kind).toBe("fuzzy");
  });

  it("treats an empty answer as wrong", () => {
    expect(matchTypedAnswer("   ", iou).kind).toBe("wrong");
  });

  it("maps results to ratings: exact Good, confirmed fuzzy Hard, otherwise Again", () => {
    expect(suggestRecallRating({ kind: "exact", matched: "x" }, false)).toBe("good");
    expect(suggestRecallRating({ kind: "fuzzy", matched: "x", distance: 1 }, true)).toBe("hard");
    expect(suggestRecallRating({ kind: "fuzzy", matched: "x", distance: 1 }, false)).toBe("again");
    expect(suggestRecallRating({ kind: "wrong" }, true)).toBe("again");
  });

  it("computes edit distance, with an early stop", () => {
    expect(editDistance("kitten", "sitting")).toBe(3);
    expect(editDistance("", "abc")).toBe(3);
    expect(editDistance("same", "same")).toBe(0);
    expect(editDistance("abcdef", "uvwxyz", 2)).toBe(3);
  });

  it("counts swapping two neighbouring letters as one typo", () => {
    expect(editDistance("teh", "the")).toBe(1);
    expect(editDistance("mixpu", "mixup")).toBe(1);
    expect(matchTypedAnswer("histogarm", ["histogram"]).kind).toBe("fuzzy");
  });
});

describe("rubric rating", () => {
  it("80%+ is Good, 50-79% Hard, under 50% Again", () => {
    expect(suggestRubricRating(4, 5)).toBe("good");
    expect(suggestRubricRating(3, 3)).toBe("good");
    expect(suggestRubricRating(2, 4)).toBe("hard");
    expect(suggestRubricRating(3, 5)).toBe("hard");
    expect(suggestRubricRating(1, 3)).toBe("again");
    expect(suggestRubricRating(0, 0)).toBe("again");
  });
});

describe("glossary search", () => {
  const index = buildSearchIndex([
    { id: "iou", term: "Intersection over Union", aliases: ["IoU"], definition: "Overlap between two boxes divided by their union." },
    { id: "cosine-similarity", term: "Cosine similarity", aliases: ["cosine sim"], definition: "How closely two vectors point the same way." },
    { id: "dot-product", term: "Dot product", aliases: [], definition: "Multiply matching entries of two vectors and add them up." },
    { id: "vector", term: "Vector", aliases: [], definition: "An ordered list of numbers." },
    { id: "kernel-cnn", term: "Kernel (CNN)", aliases: [], definition: "Small learned grid slid over an image." },
    { id: "os-kernel", term: "Kernel (operating system)", aliases: [], definition: "Core of the operating system." },
  ]);
  const ids = (q: string) => search(index, q).map((h) => h.id);

  it("ranks an exact term first, then prefix matches", () => {
    expect(ids("vector")[0]).toBe("vector");
    expect(ids("cos")[0]).toBe("cosine-similarity");
  });

  it("finds aliases", () => {
    expect(search(index, "iou")[0]).toMatchObject({ id: "iou", matchedOn: "IoU" });
  });

  it("tolerates typos", () => {
    expect(ids("cosin similarty")).toContain("cosine-similarity");
    expect(ids("vectr")).toContain("vector");
    expect(ids("intersecton over unoin")).toContain("iou"); // one typo per longer word
  });

  it("falls back to definitions", () => {
    expect(ids("boxes")).toEqual(["iou"]);
  });

  it("shows every meaning of a colliding word", () => {
    expect(ids("kernel").sort()).toEqual(["kernel-cnn", "os-kernel"]);
  });

  it("returns nothing for an empty query", () => {
    expect(search(index, "  ")).toEqual([]);
  });

  it("is fast enough for the whole curriculum", () => {
    const big = buildSearchIndex(
      Array.from({ length: 800 }, (_, i) => ({ id: `c${i}`, term: `Concept number ${i}`, aliases: [`alias ${i}`], definition: "Some words about it." })),
    );
    const start = performance.now();
    for (let i = 0; i < 10; i++) search(big, "concpt numbr 42");
    expect((performance.now() - start) / 10).toBeLessThan(100);
  });
});
