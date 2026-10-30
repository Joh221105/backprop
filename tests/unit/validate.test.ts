/**
 * Content validator: one test per rule. Each test starts from a small valid
 * content set built in code, breaks exactly one thing, and checks that the
 * validator reports that rule.
 */
import { describe, expect, it } from "vitest";
import { validateContent, type RawFile } from "../../src/core/validate/index.ts";

// ---------------------------------------------------------------------------
// Builders for a small valid content set
// ---------------------------------------------------------------------------

type Obj = Record<string, any>;

/** A complete, valid glossary concept. */
function concept(id: string, overrides: Obj = {}): Obj {
  return {
    id,
    term: id.replace(/-/g, " "),
    lessonId: "mod-a-1",
    source: "added",
    core: false,
    difficulty: "basic",
    definition: `Definition of ${id}.`,
    analogy: "An analogy.",
    analogyLimit: "Where it breaks.",
    deepExplanation: "An explanation.",
    example: "An example.",
    confusions: "A confusion.",
    ...overrides,
  };
}

/** Two flashcards, a quick-check MCQ and a typed recall question: a glossary concept's minimum. */
function minimumFor(id: string) {
  return {
    flashcards: [
      { id: `${id}-t2m`, kind: "term_to_meaning", conceptId: id, front: id, back: "Meaning." },
      { id: `${id}-m2t`, kind: "meaning_to_term", conceptId: id, front: "Meaning.", back: id },
    ],
    questions: [mcq(`${id}-mcq`, [id], { quickCheck: true }), { id: `${id}-recall`, type: "recall_term", conceptIds: [id], prompt: "Which term?" }],
  };
}

function mcq(id: string, conceptIds: string[], overrides: Obj = {}): Obj {
  return {
    id,
    type: "mcq",
    conceptIds,
    prompt: "Which one?",
    options: ["A", "B", "C", "D"].map((text) => ({ text, explanation: `Why ${text}.` })),
    correctIndex: 0,
    ...overrides,
  };
}

/** The extra questions a core concept needs on top of the glossary minimum. */
function coreExtrasFor(id: string): Obj[] {
  return [
    mcq(`${id}-mcq-2`, [id]),
    { ...mcq(`${id}-scenario`, [id]), type: "scenario" },
    { id: `${id}-explain`, type: "explain", conceptIds: [id], prompt: "Explain.", modelAnswer: "Answer.", rubric: ["One", "Two", "Three"] },
  ];
}

/**
 * A valid content set: one Part, one module, one lesson holding concepts
 * "alpha", "beta", "gamma" in that order (beta builds on alpha).
 * Returns mutable objects so tests can break them before validating.
 */
function validContent() {
  const curriculum: Obj = {
    parts: [
      { id: "part-1", order: 1, title: "Main", after: [] },
      { id: "part-2", order: 2, title: "Second", after: ["part-1"] },
      { id: "part-6", order: 6, title: "Independent", after: [] },
    ],
    modules: [
      { id: "mod-a", partId: "part-1", order: 1, title: "A", planned: ["alpha", "beta", "gamma", "later-concept"] },
      { id: "mod-b", partId: "part-2", order: 2, title: "B", planned: ["delta"] },
      { id: "mod-c", partId: "part-6", order: 3, title: "C", planned: ["track-concept"] },
    ],
  };
  const concepts = [
    concept("alpha"),
    concept("beta", {
      prerequisites: ["alpha"],
      bridges: [{ conceptId: "alpha", relation: "extends", sentence: "Beta extends alpha." }],
    }),
    concept("gamma"),
  ];
  const moduleA: Obj = {
    moduleId: "mod-a",
    lessons: [{ id: "mod-a-1", moduleId: "mod-a", title: "Lesson", order: 1, conceptIds: ["alpha", "beta", "gamma"] }],
    concepts,
    flashcards: concepts.flatMap((c) => minimumFor(c.id).flashcards),
    questions: concepts.flatMap((c) => minimumFor(c.id).questions),
  };
  const collisions: Obj = { groups: [] };
  return { curriculum, moduleA, collisions };
}

function files(content: ReturnType<typeof validContent>, extra: RawFile[] = []): RawFile[] {
  return [
    { path: "curriculum.yaml", data: content.curriculum },
    { path: "collisions.yaml", data: content.collisions },
    { path: "modules/01-a.yaml", data: content.moduleA },
    ...extra,
  ];
}

const errorCodes = (fs: RawFile[]) => validateContent(fs).errors.map((e) => e.code);
const conceptById = (c: ReturnType<typeof validContent>, id: string) => c.moduleA.concepts.find((x: Obj) => x.id === id);

// ---------------------------------------------------------------------------

describe("the valid baseline", () => {
  it("passes with no errors", () => {
    const report = validateContent(files(validContent()));
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.stats.concepts).toBe(3);
  });
});

describe("schema", () => {
  it("rejects a concept missing a required field, naming the concept", () => {
    const c = validContent();
    delete conceptById(c, "alpha").analogyLimit;
    const report = validateContent(files(c));
    expect(report.errors.map((e) => e.code)).toContain("schema");
    expect(report.errors[0]!.message).toContain("concepts[0] (alpha).analogyLimit");
  });

  it("rejects unknown fields and bad ids", () => {
    const c = validContent();
    conceptById(c, "alpha").colour = "blue";
    expect(errorCodes(files(c))).toContain("schema");

    const d = validContent();
    conceptById(d, "alpha").id = "Not_Kebab";
    expect(errorCodes(files(d))).toContain("schema");
  });

  it("rejects an MCQ without exactly 4 options or with correctIndex out of range", () => {
    const c = validContent();
    c.moduleA.questions[0].options.pop();
    expect(errorCodes(files(c))).toContain("schema");

    const d = validContent();
    d.moduleA.questions[0].correctIndex = 4;
    expect(errorCodes(files(d))).toContain("schema");
  });

  it("requires curriculum.yaml", () => {
    const c = validContent();
    const report = validateContent(files(c).filter((f) => f.path !== "curriculum.yaml"));
    expect(report.errors.map((e) => e.code)).toEqual(["missing-file"]);
  });
});

describe("referenced ids exist", () => {
  it("flags a typo in related as an unknown id", () => {
    const c = validContent();
    conceptById(c, "alpha").related = ["gama"];
    expect(errorCodes(files(c))).toContain("unknown-id");
  });

  it("only warns about a planned concept that is not written yet", () => {
    const c = validContent();
    conceptById(c, "alpha").related = ["later-concept"];
    const report = validateContent(files(c));
    expect(report.ok).toBe(true);
    expect(report.warnings.map((w) => w.code)).toContain("planned-not-authored");
  });

  it("strict mode turns unwritten planned concepts into errors", () => {
    const c = validContent();
    conceptById(c, "alpha").related = ["later-concept"];
    expect(validateContent(files(c), { strict: true }).errors.map((e) => e.code)).toContain("planned-not-authored");
  });

  it("flags a flashcard or question for a concept that does not exist", () => {
    const c = validContent();
    c.moduleA.flashcards[0].conceptId = "nope";
    expect(errorCodes(files(c))).toContain("unknown-id");

    const d = validContent();
    d.moduleA.questions[0].conceptIds = ["nope"];
    expect(errorCodes(files(d))).toContain("unknown-id");
  });

  it("flags a concept that is not planned in curriculum.yaml", () => {
    const c = validContent();
    c.curriculum.modules[0].planned = ["alpha", "beta"]; // gamma removed
    expect(errorCodes(files(c))).toContain("not-planned");
  });

  it("flags a lessonId that does not match the lesson listing the concept", () => {
    const c = validContent();
    c.moduleA.lessons.push({ id: "mod-a-2", moduleId: "mod-a", title: "Other", order: 2, conceptIds: ["gamma"] });
    c.moduleA.lessons[0].conceptIds = ["alpha", "beta"];
    // gamma still says lessonId mod-a-1
    expect(errorCodes(files(c))).toContain("wrong-lesson");
  });

  it("flags duplicate ids", () => {
    const c = validContent();
    c.moduleA.flashcards[1].id = c.moduleA.flashcards[0].id;
    expect(errorCodes(files(c))).toContain("duplicate-id");
  });
});

describe("prerequisite cycles", () => {
  it("reports a loop", () => {
    const c = validContent();
    Object.assign(conceptById(c, "alpha"), {
      prerequisites: ["beta"],
      bridges: [{ conceptId: "beta", relation: "extends", sentence: "Loop." }],
    });
    const report = validateContent(files(c));
    const cycle = report.errors.find((e) => e.code === "cycle");
    expect(cycle?.message).toMatch(/alpha -> beta -> alpha|beta -> alpha -> beta/);
  });
});

describe("curriculum order", () => {
  it("rejects a prerequisite that comes later in the same module", () => {
    const c = validContent();
    Object.assign(conceptById(c, "alpha"), {
      prerequisites: ["gamma"],
      bridges: [{ conceptId: "gamma", relation: "extends", sentence: "Backwards." }],
    });
    const codes = errorCodes(files(c));
    expect(codes).toContain("order-prerequisite");
    expect(codes).toContain("order-bridge");
  });

  it("rejects a prerequisite in a later module", () => {
    const c = validContent();
    conceptById(c, "alpha").prerequisites = ["delta"];
    conceptById(c, "alpha").bridges = [{ conceptId: "delta", relation: "extends", sentence: "Forward." }];
    expect(errorCodes(files(c))).toContain("order-prerequisite");
  });

  it("rejects an independent-track concept that builds on the main path", () => {
    const c = validContent();
    const track = concept("track-concept", {
      lessonId: "mod-c-1",
      prerequisites: ["alpha"],
      bridges: [{ conceptId: "alpha", relation: "extends", sentence: "Crosses tracks." }],
    });
    const moduleC = {
      moduleId: "mod-c",
      lessons: [{ id: "mod-c-1", moduleId: "mod-c", title: "C", order: 1, conceptIds: ["track-concept"] }],
      concepts: [track],
      ...minimumFor("track-concept"),
    };
    const report = validateContent(files(c, [{ path: "modules/03-c.yaml", data: moduleC }]));
    const err = report.errors.find((e) => e.code === "order-prerequisite");
    expect(err?.message).toContain('part "part-1", which does not come before part "part-6"');
  });

  it("rejects a bridge to a later concept even when it is not a prerequisite", () => {
    const c = validContent();
    conceptById(c, "beta").bridges.push({ conceptId: "gamma", relation: "contrasts", sentence: "Later." });
    expect(errorCodes(files(c))).toContain("order-bridge");
  });

  it("rejects teaching order that disagrees with the planned order", () => {
    const c = validContent();
    c.moduleA.lessons[0].conceptIds = ["alpha", "gamma", "beta"];
    expect(errorCodes(files(c))).toContain("planned-order-mismatch");
  });
});

describe("minimum content", () => {
  it("glossary concepts need 2 flashcards, 1 MCQ and 1 typed recall", () => {
    const c = validContent();
    c.moduleA.flashcards = c.moduleA.flashcards.filter((f: Obj) => f.id !== "gamma-m2t");
    c.moduleA.questions = c.moduleA.questions.filter((q: Obj) => q.id !== "gamma-recall");
    const codes = errorCodes(files(c));
    expect(codes).toContain("min-flashcards");
    expect(codes).toContain("min-recall");
  });

  it("core concepts also need a second MCQ, a scenario and an explain question", () => {
    const c = validContent();
    conceptById(c, "gamma").core = true;
    const codes = errorCodes(files(c));
    expect(codes).toContain("min-mcq");
    expect(codes).toContain("min-scenario");
    expect(codes).toContain("min-explain");

    c.moduleA.questions.push(...coreExtrasFor("gamma"));
    expect(errorCodes(files(c))).toEqual([]);
  });

  it("a core concept may skip the scenario with a reason", () => {
    const c = validContent();
    Object.assign(conceptById(c, "gamma"), { core: true, skipScenario: "No real choice exists." });
    c.moduleA.questions.push(...coreExtrasFor("gamma").filter((q) => q.type !== "scenario"));
    expect(errorCodes(files(c))).toEqual([]);
  });

  it("glossary concepts may not have explain questions", () => {
    const c = validContent();
    c.moduleA.questions.push(coreExtrasFor("gamma")[2]);
    expect(errorCodes(files(c))).toContain("explain-on-glossary");
  });

  it("needs exactly one quick-check MCQ per concept", () => {
    const c = validContent();
    c.moduleA.questions.find((q: Obj) => q.id === "gamma-mcq").quickCheck = false;
    expect(errorCodes(files(c))).toContain("quick-check");

    const d = validContent();
    d.moduleA.questions.push(mcq("gamma-mcq-extra", ["gamma"], { quickCheck: true }));
    expect(errorCodes(files(d))).toContain("quick-check");
  });

  it("hard concepts need both explanation layers; basic concepts only one", () => {
    const c = validContent();
    conceptById(c, "gamma").difficulty = "hard";
    expect(errorCodes(files(c))).toContain("missing-layer");
    conceptById(c, "gamma").simpleExplanation = "Simply put.";
    expect(errorCodes(files(c))).toEqual([]);

    const d = validContent();
    conceptById(d, "gamma").simpleExplanation = "Simply put.";
    expect(errorCodes(files(d))).toContain("extra-layer");
  });

  it("concepts with prerequisites need at least one bridge", () => {
    const c = validContent();
    conceptById(c, "beta").bridges = [];
    expect(errorCodes(files(c))).toContain("missing-bridge");
  });

  it("every compareWith link needs a compare card", () => {
    const c = validContent();
    conceptById(c, "gamma").compareWith = ["alpha"];
    expect(errorCodes(files(c))).toContain("missing-compare-card");

    c.moduleA.flashcards.push({ id: "compare-a-g", kind: "compare", pairIds: ["alpha", "gamma"], front: "Alpha vs gamma?", back: "They differ." });
    expect(errorCodes(files(c))).toEqual([]);
  });
});

describe("choice questions", () => {
  it("rejects duplicate option text, ignoring case, spacing and trailing punctuation", () => {
    const c = validContent();
    c.moduleA.questions[0].options[1].text = "a.";
    expect(errorCodes(files(c))).toContain("duplicate-option");
  });

  it("keeps signs and symbols, so -4 and 4 are different options", () => {
    const c = validContent();
    c.moduleA.questions[0].options[0].text = "-4";
    c.moduleA.questions[0].options[1].text = "4";
    expect(errorCodes(files(c))).toEqual([]);
  });
});

describe("terms and collisions", () => {
  it("rejects two concepts sharing a term or alias", () => {
    const c = validContent();
    conceptById(c, "gamma").aliases = ["Alpha"];
    expect(errorCodes(files(c))).toContain("duplicate-term");
  });

  it("matches terms ignoring case, hyphens and punctuation", () => {
    const c = validContent();
    conceptById(c, "alpha").term = "Intersection-over-Union";
    conceptById(c, "gamma").term = "intersection over union";
    expect(errorCodes(files(c))).toContain("duplicate-term");
  });

  it("allows a shared term inside a declared collision group with notes and a compare card", () => {
    const c = validContent();
    conceptById(c, "alpha").term = "Kernel";
    conceptById(c, "gamma").term = "Kernel";
    c.collisions.groups = [{ word: "Kernel", conceptIds: ["alpha", "gamma"] }];

    const codes = errorCodes(files(c));
    expect(codes).not.toContain("duplicate-term");
    expect(codes).toContain("missing-disambiguation");
    expect(codes).toContain("collision-compare-missing");

    conceptById(c, "alpha").disambiguation = "Here: the CNN filter.";
    conceptById(c, "gamma").disambiguation = "Here: the OS kernel.";
    c.moduleA.flashcards.push({ id: "compare-kernels", kind: "compare", pairIds: ["alpha", "gamma"], front: "Kernel vs kernel?", back: "Different fields." });
    expect(errorCodes(files(c))).toEqual([]);
  });

  it("flags an unknown id in a collision group", () => {
    const c = validContent();
    c.collisions.groups = [{ word: "X", conceptIds: ["alpha", "typo"] }];
    expect(errorCodes(files(c))).toContain("unknown-id");
  });
});
