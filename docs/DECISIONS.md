# Decisions

One line per judgment call. Newest at the bottom of each phase.

## Phase 1: Foundation

- Stack: TypeScript, React + Vite UI (Phase 2+), one local Node server, built-in `node:sqlite` for progress, Zod schema, `ts-fsrs`, Vitest.
- Rejected Tauri/Electron (heavier toolchain; a responsive local web app already covers the 360 px requirement) and a Python backend (two languages; matching logic would be split).
- Node is the only runtime; `.ts` files run directly via Node's built-in type stripping, so no build step or `tsx` for scripts.
- PRD renamed from `docs/AI & CV Interactive Textbook PRD.md` to `docs/PRD.md` to match the PRD's handoff instructions.
- Source notes arrived at the repo root; moved them unedited into `source-notes/` as the PRD's handoff section specifies.
- `notesOriginal` holds the full note entry verbatim (multi-line), minus trailing whitespace. The cosine-similarity sample now uses the real note, which is accurate, so `notesCorrection` stays null.
- `extra_terms.tsv` is not strict TSV (entries continue on `- ` lines), so notes are read by hand per batch rather than parsed by a script.
- Content files are YAML (one per module) instead of JSON, so markdown and KaTeX backslashes need no escaping. Field names match the PRD exactly.
- YAML merge keys (`<<: *anchor`) are allowed in content files to cut repetition.
- Parts and Modules live in one `content/curriculum.yaml` rather than in each module file, so the full map exists before modules are written.
- Each module lists its `planned` concept ids in teaching order. References to planned-but-unwritten concepts are warnings; unknown ids are errors; `--strict` makes the warnings errors.
- A concept must be in its module's `planned` list, and teaching order must match planned order, so planned order can stand in for unwritten concepts in ordering checks.
- Parts declare `after: [...]`. Prerequisites may only point into the same Part or a Part listed (transitively) in `after`. Part 6 lists none, Part 7 lists Parts 5 and 6.
- Bridge targets must also come earlier (PRD rule), even for a "contrasts" bridge; so `euclidean-distance` is planned before `cosine-similarity`.
- Module 1 planned order is provisional and will be finalised in the Part 1 content batch.
- Minimum counts follow the PRD table, not the worked example: core concepts need 2 MCQs (the example said 1).
- Exactly one MCQ per concept has `quickCheck: true`; a quick-check MCQ must test exactly one concept.
- "Scenario where a choice exists" is enforced for core concepts unless the concept sets `skipScenario: "<reason>"`.
- Compare cards do not count toward a concept's 2-flashcard minimum. A question tagged with several concepts counts toward each.
- Typed recall minimum is met by either `recall_term` or `recall_definition`.
- MCQ and scenario questions have exactly 4 options. "Exactly one correct option" is enforced structurally by a single `correctIndex` plus unique option text.
- Basic concepts must have `simpleExplanation: null` (one explanation, in `deepExplanation`).
- Added a `disambiguation` field to Concept, required on every member of a collision group in `content/collisions.yaml`.
- A collision group passes when each written member appears in a compare card with another member (not one card per possible pair: Kernel alone would need 15).
- Term matching for duplicates ignores case, accents, punctuation and hyphens (`normalizeTerm`), so "LoRA" and "LoRa" must be a declared collision.
- Lessons outside 3 to 8 concepts are a warning, not an error, because lessons fill in gradually.
- Bridge relations are `extends`, `fixes-flaw-in`, `special-case-of`, `contrasts` (the PRD's four).
- Flashcard and question ids share one id space, because an Attempt refers to either.
- Compare-pair review items use id `compare:<idA>+<idB>` with the ids sorted.
- Progress rows store full validated JSON in a `data` column, plus a few indexed columns (due, concept id, timestamp) for queries.
- Progress schema version is tracked with SQLite `PRAGMA user_version`; migrations are append-only.
- Data folder defaults to `./data` (gitignored), overridable with `BACKPROP_DATA_DIR`.
- Added a `Flag` progress entity now (PRD lists flags as progress) so the schema is complete before Phase 3.
- `UserConcept` makes everything except id, term and definition optional, and adds `moduleId` and `notes` for quick adds.
- Settings: `fontScale` multiplier (0.75 to 2) instead of named font sizes.
- Node installed as the official portable zip (v26.13.0, checksum verified) in `%LOCALAPPDATA%\Programs`, on the user PATH, because the admin MSI install was cancelled at the UAC prompt.
- `ts-fsrs` resolved to v6, whose recommended API is the async `DefaultScheduler` (FSRS-7). Used it rather than the deprecated v5-style `fsrs()`/`Card` API, so `createScheduler()` is async; `schedule()` stays sync and pure.
- `SchedulerState` keeps generic fields (state, due, scheduledDays, reps, lapses, lastReview) and puts algorithm-specific memory in an opaque `model` record, so the algorithm can be swapped.
- The library's `cardId` is set to the item id (concept or compare-pair id) instead of a random UUID, keeping `newItem` deterministic and seeding fuzz per item.
- Learning and relearning steps are one 10-minute step each, with the FSRS-7 default `allowModelOverride` on: Again on a new item returns in 10 min; Good on a new item goes straight to Review (about 4.8 days); a lapse goes to Relearning and FSRS-7 may wait up to a day instead of 10 min.
- FSRS's first Good interval is a few days, not 1; we keep standard FSRS and will show the Phase 2 "due next day" gate with a dev-only simulated clock.
- `scheduledDays` is fractional under FSRS-7; "Mastered" compares it directly against 21.
- Fuzz is on by default (spreads due dates); it is derived from item state so `schedule()` stays deterministic. Tests turn it off for exact intervals.
- Maximum interval capped at 3 years.
- "Mastered" = Review state with a scheduled interval of 21+ days; "weak" = 3+ lapses. Display only.
- Answer matching, auto-backup and export/import are deferred to Phase 3 as the PRD phases specify.

## Phase 2: Vertical slice

- Wrote the full curriculum map up front: one planned id per curriculum-table entry (659 ids, more than the PRD's ~550 estimate), so every module can link forward by stable id.
- Added planned ids the collision table needs but the curriculum table lacks: `os-kernel`, `cuda-kernel` (Module 26), `edge-thinning-nms` (14), `bottleneck-encoder-decoder` (10), `system-bottleneck` (30), `cluster-node` (31), `data-sharding`, `parameter-sharding` (9), `database-sharding` (31).
- "Dimension invariant" is split into `size-invariance` and `permutation-invariance` per the accuracy correction.
- All 20 collision groups declared now; groups also cover confusable sets (e.g. bandwidth/throughput/latency), each needing a compare card once written.
- Modules 1 and 13 were written by parallel agents, then fact-checked by an independent agent that recomputed every answer key and number.
- Notes from `extra_terms.tsv` are stored in `notesOriginal` as `Term: note` (tab replaced) to match the markdown notes.
- Module 1 is 79% core and Module 13 69% core (above the ~60% course target) because they are foundations; later modules should run lower.
- Module 1 hard concepts: `matrix-multiplication`, `linear-transformation`. Module 13: `histogram-equalization`.
- Module 1 planned order changed: `bivariate` after `dimensions`; `projection` after `weight-matrix`. Module 13: `pixel-normalization` moved last.
- Module 13's `bit-depth` builds on `numeric-precision` (Module 9) because Part 4 may not depend on Part 6's `bit-and-byte`.
- Questions are tagged only with concepts they directly test; quick checks test exactly one concept.
- Server: one Node process using plain `node:http` (no framework). In dev it mounts Vite as middleware, with hot reload on the same port; in production it serves `dist/web`.
- The server validates content at startup and refuses to start on errors.
- The browser gets the whole content bundle once (`/api/content`); queue, prompt choice and lesson checks are pure core functions run in the browser; every write goes through the server's progress service.
- Hash routing (`#/lesson/...`) with a tiny hand-written router instead of a routing library.
- System font stack (no web fonts); KaTeX CSS and fonts are bundled locally by Vite.
- Forced every nested `katex` copy to the patched top-level version via npm `overrides` (npm audit advisory in older versions).
- A study day starts at 4:00 local time.
- Daily queue: overdue reviews, then today's reviews, then never-reviewed (new) items; interleaved so no two consecutive items share a lesson when avoidable; caps apply per study day.
- Learn ahead: when nothing is due, a (re)learning item due within 20 minutes is shown early.
- Prompt rotation: least recently used prompt kind, then least recently used prompt; once the interval exceeds 7 days, recall/explain kinds get a 30-day head start. History keeps the last 20 uses.
- Lesson completion: each concept's first rating from that lesson's quick check or end-of-lesson check becomes its first review, at the time it was given (PRD). Later ratings in the same lesson are recorded but do not reschedule.
- Unrated lesson concepts enter as new items due immediately.
- Answers about already-scheduled concepts update their schedule in every context (quick check, lesson check, review, browse), since the PRD says every question feeds the SRS.
- Free-browse ratings of unscheduled concepts are recorded but change nothing; "Add to reviews" schedules them.
- A compare-pair item is created (as new, due now) once both of its concepts are scheduled.
- In lessons, the suggested MCQ rating is saved automatically to keep the flow fast; the review session always shows rating buttons so the learner can override.
- End-of-lesson check: round-robin across the lesson's concepts using questions other than quick checks, up to 8; quick checks only top up to the 5-question minimum; 1-2 questions from learned concepts of other lessons are mixed in. Phase 2 uses MCQ and scenario only.
- "Next" in a lesson is locked until the concept's quick check is answered (PRD: "answered inline before moving on"); revisiting a completed lesson does not lock.
- Term auto-linking: first mention of each other written concept per text block, whole words, longest match first; aliases under 3 characters and ambiguous (colliding) terms are not auto-linked; flashcard fronts and question prompts are never linked (would leak answers).
- One-line `$$...$$` formulas are rewritten to fenced display math before rendering, so authors need not put fences on separate lines.
- Visual registry keyed by concept id; unbuilt diagrams render nothing (no placeholders shown to the learner).
- Dashboard retention = share of reviews of items in Review state in the last 30 days not rated Again.
- Dev-only time travel shifts the server clock forward (dashboard panel in `npm run dev`); refused in production.
- Browser end-to-end test (`npm run e2e`) drives installed Chrome/Edge over the DevTools protocol with Node's built-in WebSocket, so no test framework install is needed.

## Phase 3: Full feature set

- Typed recall matching: normalized (case, punctuation, hyphens, accents), spaces ignored for exact matches; up to 2 edits when the expected answer is over 6 characters; swapping two neighbouring letters counts as one edit.
- A near miss asks "Is that what you meant?": yes saves Hard, no saves Again (PRD: fuzzy match the learner confirms = Hard).
- Definition recall and explain answers must be written before the model answer is revealed (commit before feedback).
- Explain rating from ticked rubric points (80%+ Good, 50-79% Hard, else Again) is a suggestion; the learner can pick any rating, in lessons too.
- In lesson checks, automatically graded answers save their suggested rating; self-graded ones show rating buttons. A rating other than Again counts as correct for the lesson score.
- End-of-lesson checks now use all question types and pick the least-used type for each concept, so the check mixes types.
- Search: exact > prefix > word prefix > substring > typo match (per whole name or per word) > definition substring; typo allowance 0 under 4 letters, 1 under 8, else 2. Linear scan; tested under 100 ms for 800 concepts.
- Search results show module, status and source; colliding meanings appear as separate rows told apart by their module.
- A to Z index groups by first letter with the same filters as free browse. Keyboard: "/" opens search.
- Learner-added concepts get ids `user-<slug>` (unique suffix if taken), live in the progress store, and are merged into the bundle in the browser and recognized by the server; term auto-linking ignores them so a duplicate never makes a real term ambiguous.
- Each learner-added concept gets two generated flashcards (term to meaning, meaning to term) and a new review item due immediately.
- "Needs authoring" = a learner-added concept missing an analogy, explanation or example (always true for quick adds).
- Adding a term whose name already exists shows a note with a link but does not block.
- Learner-added concepts can be deleted (with their review item); editing is left for later.
- Reset clears review items, attempts, finished lessons and flags, keeps learner-added concepts (re-queued as new) and settings; it needs the typed word RESET, checked by the server too.
- Import validates the whole file first and replaces everything atomically; a bad file changes nothing. Import requests may be up to 200 MB, other requests 1 MB.
- Export format: `{ app: "backprop", formatVersion: 1, exportedAt, settings, reviewItems, attempts, lessons, userConcepts, flags }`.
- Daily backups use SQLite `VACUUM INTO` to `data/backups/progress-YYYY-MM-DD.db` (local date), at startup and hourly, keeping the newest 7; other files in the folder are ignored.
- Flags can target questions, flashcards or concepts; the Flagged page can mark them resolved or reopen them.
- Theme and font size apply via `data-theme` and the root font size; font size 80% to 160%.
- The review queue skips items whose concept is no longer in the content (progress kept untouched), so content changes can't stall a session.
- An automated test checks WCAG AA contrast for every text/background token pair in both themes (4.5:1), and status/focus graphics (3:1).

## Phase 4: Content batch 1 (Part 1: Math toolkit)

- Module 2 order: `chain-rule` moved right after `derivative`. Module 3 order: `logarithm` moved before `maximum-likelihood-estimation`.
- Module 2: all 7 concepts core; hard: `chain-rule` (PRD), `derivative` (first calculus idea, needs a no-math layer), `gradient` (steepest ascent, directional derivative as a second layer).
- Module 3: 16 of 19 core (glossary: `random-variable`, `outlier`, `phi-coefficient`); hard: the PRD's four plus `bayes-rule` and `likelihood` (classic confusions).
- Part 1 runs well above the ~60% core target because every Part 1 idea is a foundation; later Parts should run lower to bring the course average down.
- Module 2 uses one running example (a one-weight model with loss (2w - 8)^2) across derivative, chain rule, partial derivative and gradient; the foggy-hill anchor analogy is used throughout.
- "slope" and "partial" are accepted recall answers, not aliases, so auto-linking doesn't hijack everyday uses of the words.
- `information-entropy` is `source: added`: the only "Entropy" note in the learner's notes describes policy entropy (Module 23) and will be used there.
- One notes correction in Module 3: MLE finds the parameter value that makes the observed data most probable (an estimate), not "the exact parameter".
- Validator fix: duplicate-option detection now ignores only case, spacing and trailing sentence punctuation, so "-4" and "4" are different options (it previously stripped signs).

## Phase 4: Content batch 2 (Part 2: Machine learning foundations)

- Four modules written in parallel by agents sharing one brief; each edited only its own planned list in `curriculum.yaml`.
- Core share: Module 4 67%, Module 5 61%, Module 6 60%, Module 7 71%. Hard share 22-35% per module.
- Module 4 order: `feature-space` into lesson 1; `training` before `hyperparameter`; `classification-vs-regression` right after `supervised-learning`; `generalization` before `train-validation-test-split`.
- Module 5 order: `convergence` right after `learning-rate`. Module 6: spline and GAM next to linear regression; k-NN opens the kernels lesson; `centroid` before `k-means-clustering`. Module 7: TP/FP/TN/FN before the confusion matrix; `baseline` after `accuracy`; `trichotomic` in lesson 1 as a 3x3 confusion matrix.
- "Dimension invariant" note lives on `size-invariance` with the PRD correction; `permutation-invariance` is a separate added concept.
- Terms chosen to avoid auto-link hijacking and clashes: "ML artifacts" (not "Artifacts"), "Baseline model", "Model calibration", "Precision (metric)", "Recall (metric)", "Kernel trick", "Kernel (covariance function)"; everyday words (sensitivity, loss, slope) are accepted recall answers, not aliases.
- "LR" is an alias of learning rate (the learner's notes use it); logistic/linear regression must not use it.
- No "average precision"/"AP" alias on the PR curve, leaving room for mAP (Module 17); the Dice coefficient must not reuse F1's aliases.
- Compare-card ids are alphabetical pair names; later modules must not recreate existing ones (e.g. `compare-numeric-precision-precision-metric`, `compare-kernel-cnn-kernel-trick`).
- Weight decay is equivalent to L2 only for plain SGD (not momentum, not Adam); AdamW is taught in Module 9.
- Module 7 uses one made-up disease screen (1,000 people, 50 sick) across all metrics, including the accuracy paradox and the ROC-AUC vs PR-AUC demonstration.
- Writers proposed extra notes corrections beyond the PRD (BLEU, Gaussian process, relaxation algorithms); the fact-check pass ruled on each under the "wrong vs merely incomplete" rule.
- Fact-check rulings: the extra corrections on `relaxation-algorithms`, `gaussian-process` and `bleu` were removed (loose wording or overclaim, not wrong, per the PRD's "incomplete" rule); their teaching stays in the explanations. Part 2 keeps only the PRD-required corrections (SVM, ROC-AUC, dimension invariant).
- Recall `acceptedAnswers` must not accept a different concept's name (removed "ridge"/"lasso" for regularization, "area under the curve" for ROC-AUC).

## Phase 4: Content batch 3 (Part 3: Deep learning)

- Five modules written in parallel; cross-module collision compare cards were assigned to one writer each to avoid duplicate ids.
- Core share: Module 8 63%, 9 56%, 10 58%, 11 62%, 12 62%. Hard share 25-33% per module.
- Module order changes: M8 activation function/value before MLP, sigmoid-and-tanh before ReLU, logits before softmax; M9 gradient clipping into the optimizer lesson, checkpoint after curves and augmentation; M10 embedding-space and representation-learning right after embedding, latent-dynamics after latent-space; M11 temperature and top-k/top-p sampling right after causal masking; M12 message passing before GNN.
- The PRD's "Batch norm and ResNet" correction sits on `residual-connection`, because that note line lives inside the learner's residual-connection entry.
- The "Sharding" note lives on `data-sharding` with the PRD correction; Module 31's `database-sharding` must be `source: added` (or deliberately share the note).
- Part 3 cannot build on Part 6, so GPU memory, bits, floating point, VRAM and Tensor Cores are explained in plain words where used and linked only via `related`; `numeric-precision` teaches bits from scratch.
- Terms chosen to keep auto-linking precise: "Layer (neural network)", "Graph (nodes and edges)", "Edge (graph)", "Graph node", "Token vocabulary", "Byte-pair encoding (BPE)", "Bottleneck (encoder-decoder)", "Bottleneck layer", "MoE router"; "skip connection", "perceptron", "NODE", "temperature", "router" and similar are accepted recall answers, not aliases.
- No "LN" alias for layer norm ("ln" is the logarithm's alias); "BN" stays for batch norm.
- Module 8's backpropagation page names the app after the algorithm (PRD Overview).
- Module 11's attention follows the PRD's simple layer wording and bridges to dot products (Module 1) and softmax (Module 8).
- Fact-check rulings: the extra correction on `bottleneck-layer` was kept (the note attributes ResNet's 256 -> 64 -> 256 block to U-Net and calls it lossy, which is wrong, not just incomplete); all Module 11 and 12 notes stay correction-free.
- Mixture-of-experts text hedges "1 or 2 experts per token": some recent models route each token to about 8 of hundreds of smaller experts.

## Phase 4: Content batch 4 (Part 4: Computer vision)

- Term auto-linking is now case-sensitive for single-word names with two or more capitals (acronyms and stylized names like CLIP, IoU, LoRA, ResNet), so the verb "clip" never links to CLIP and LoRA/LoRa each link to their own page; all other names still match case-insensitively.
- Seven modules written in parallel; every cross-module collision compare card was assigned to one writer (Module 14 created the convolution, kernel and NMS cards).
- Core share: M14 61%, M15 61%, M16 61%, M17 55%, M18 61%, M19 60%, M20 57%. Hard share 24-30%.
- Terms qualified so auto-linking stays precise: "Stride (convolution)", "Padding (convolution)", "Flatten (layer)", "Backbone (model)", "Segmentation mask", "Keypoint (pose)" vs "Keypoints (corners and blobs)", "FAST corner detector", "Morphological dilation/erosion/opening/closing", "Drift (localization)".
- "mAP" is an alias of mean average precision (safe now that acronym-style names link case-sensitively); "IoU" has the alias "Jaccard index" and Dice must not reuse it.
- No concept owns "CNN"/"convolutional neural network" as an alias (no planned id is a true synonym); "CNN" mentions stay unlinked for now. Revisit if a dedicated concept is added.
- Notes that span several concepts are stored on each concept they describe (e.g. the one-stage detector line on SSD and RetinaNet; sub-bullets on their own concepts), joined with a blank line when a concept has notes in two files.
- Part 4 cannot build on Part 6: GPU, bytes, wavelength, codec hardware and similar terms are explained in plain words where used and linked only via `related`.
- Fact-check rulings: kept `homography` (any two photos of a scene are not related by a homography), `frame-cap` (a cap alone doesn't prevent tearing), the LiDAR "better than radar" correction on `lidar`, `radar` and `time-of-flight` (the same note line is shown on all three), and `isaac-lab`; downgraded `affine-transformation` (common loose use of "linear") and `screen-tearing` (incomplete, not wrong) to the explanations.

## Phase 4: Content batch 5 (Part 5: Language, agents and generative AI)

- Five modules written in parallel; the lead relayed a cross-module card warning (`compare-ai-agent-rl-agent` lives in Module 21) to the Module 23 writer mid-run.
- Core share: M21 61%, M22 58%, M23 60%, M24 56%, M25 67%. Hard share 26-44% (M25's four hard concepts each have a real second layer).
- Terms qualified for precise auto-linking: "AI agent" vs "Agent (reinforcement learning)"; RL basics as "State (RL)", "Action (RL)", "Reward (RL)", "Return (RL)", "Episode (RL)", "Environment (RL)", "Policy (RL)", "Advantage function"; "Prompt and system prompt"; "Search index"; "Faithfulness (groundedness)"; "Dataset bias and fairness"; "Personalized federated learning (PFL)".
- Alias ownership: "SFT"/"supervised fine-tuning"/"instruction fine-tuning" belong to `instruction-tuning`; "ANN" to approximate nearest neighbour search; "tool calling" to `function-calling`; "action space" to `decision-space`; acronym plurals "VAEs"/"GANs" are aliases (case-sensitive linking).
- The PRD's RLHF and GRPO "incomplete" notes are expanded in the explanations without callouts; the GAN-training and diffusion-examples corrections repeat on each concept that displays the same wrong note line (`gan`/`nash-equilibrium`, `diffusion-model`/`ddpm`).
- "Perplexity" auto-links Module 10's t-SNE perplexity setting on purpose (same formula); the page explains the two uses.
- Fact-check rulings: the extra `rlvr` correction was downgraded ("regular RL" in the note is shorthand for RLHF-style training; the learner's chess note shows they know environments give rewards); Modules 21, 22 and 25 notes stay correction-free apart from the PRD's function-calling correction.
- Module 22's faithfulness wording follows Module 21's split of hallucination into factual vs faithfulness kinds, so the two modules agree.

## Phase 4: Content batch 6 (Part 6: Computing foundations)

- Part 6 is an independent track: every prerequisite and bridge stays inside Part 6; Parts 1-5 concepts appear only in `related` (the validator enforces this). Bits, binary, floating point and decibels are taught from zero (no logarithms).
- Module 28 (49 concepts) was written by one agent that split the work across three forked sub-writers sharing one plan, then merged.
- The lead relayed card/alias warnings mid-run (Module 29 owns `compare-api-sdk`; no concept may use the bare alias "log", which belongs to the logarithm).
- Core share: M26 52%, M27 65%, M28 59%, M29 60%. Hard share 26-35%.
- Terms qualified for precise auto-linking: "Processor core", "Register (processor)", "Instruction (processor)", "Bus (computer)", "Device driver", "Kernel (operating system)", "CUDA kernel", "SSD (solid-state drive)", "Call stack", "Heap memory", "Buffer (memory)", "Pointer (programming)", "Process (operating system)", "Bandwidth (network)", "Throughput (network)", "Dependency (software)", "Backlog (product)", "Logging (software)"; "Parallelism" kept unqualified so earlier ML mentions link to it.
- "SSD" is an alias of both `ssd-drive` and `ssd-detector` (declared collision), so a bare "SSD" auto-links to neither; full names link.
- The PRD's dBi correction appears on both `antenna-gain` and `dbi` (both display the same note line); the HBM correction appears on `hbm` and `through-silicon-via` for the same reason.
- Example network addresses use the documentation ranges (192.0.2/24, 198.51.100/24, 203.0.113/24, 2001:db8::/32) and private ranges.
- Fact-check rulings: added a correction for the learner's "5.5 Gb Ethernet" (no such standard) on `bandwidth` and `link-aggregation`; downgraded `flask-vs-fastapi` (oversimplified shorthand) to the explanation; dropped the silicon/silicone spelling remark from `through-silicon-via` (a spelling slip is not a factual error); `register` stays correction-free.
- Corrections shown to Part 6 learners avoid untaught terms (e.g. "a squeezed (logarithmic) scale" instead of assuming logarithms).
- Made-up web domains in examples and questions use the reserved `.example` TLD, never real-looking `.com` names.

## Phase 5: Visuals and polish

- All 26 PRD-required visuals are built as React components in `src/web/components/widgets/` (36 concept ids registered, some components serve several concepts); interactive versions for the PRD's preferred six (gradient descent, convolution, IoU, k-means, LR schedules, cosine similarity) plus attention, thresholds/ROC, NMS, diffusion, CAP, network layers and others.
- Built by four parallel agents, one per theme, each in its own files and its own prefixed stylesheet (`cnn.css`, `det.css`, `ml.css`, `sys.css`) so no shared file was edited concurrently; the lead registers widgets in `Visual.tsx`.
- Widgets load lazily (one small chunk each, 2-6 KB), so the main bundle and concept-page load stay small.
- Widgets use only theme tokens (light/dark automatic), keyboard-operable controls, aria-live readouts, and step buttons instead of autoplay (any play control is hidden or jumps to the end under reduced motion).
- Visual deviations from specs are accepted where the spec was impractical offline (no real image patches for the CNN hierarchy; idealised reverse-diffusion frames, labelled) or would mismatch the teaching data; the decision-tree spec was updated to match the widget's second split (more than 20 capital letters).
- Precision, recall and confusion-matrix pages reuse the interactive threshold widget, which opens on the course's exact 0.5-threshold numbers.
- Wide diagrams (U-Net, FPN) scroll sideways inside their card on phones rather than shrinking text below legibility; some small SVG sub-labels in the systems diagrams render around 9-10 px on phone widths (known limitation).
- Dashboard gains a 90-day activity heatmap: answers per study day, single-hue sequential ramp derived from `--accent`, per-cell tooltip, and a table view for screen readers.
- The browser end-to-end check now opens every registered visual, exercises its first control and fails on any page error.

## Phase 4: Content batch 7 (Part 7: ML systems and MLOps)

- Four modules written in parallel while the Phase 5 widget agents ran (no shared files between the two streams).
- Core share: M30 56%, M31 63%, M32 61%, M33 67%. Hard share 30-33%.
- `database-sharding` is `source: notes` showing the same "Sharding" note as `data-sharding`, with a correction consistent with Module 9's.
- The cold-start collision card lives in Module 32; `compare-inference-inference-vs-serving` already existed in Module 4.
- Terms qualified: "System bottleneck", "Memory bandwidth" (vs "Bandwidth (network)"), "Consistency/Availability (distributed systems)", "Container (software)", "Hotspot (load)", "Cold start (system)/(ML)", "Batching (serving)", "Pruning (neural networks)", "Rollback (deployment)", "Feedback loops (ML)"; no bare "Triton" alias (the OpenAI Triton language shares the name); "covariate shift" is not an alias (it would auto-link "internal covariate shift").
- Fact-check fixes included the Kubernetes default recovery time (about 5-6 minutes, not "within a minute"), a KV-cache scenario whose GPU size didn't match its own numbers (now 48 GB), and memory-vs-network bandwidth gaps hedged to "tens to hundreds of times".
- With every planned concept written, `npm run validate:strict` passes; the fixture test now asserts strict mode passes (final acceptance check) instead of failing.
- Final course: 659 concepts, 1,921 flashcards, 2,557 questions; all 23 PRD corrections present as callouts; all 20 collision groups complete with compare cards.
