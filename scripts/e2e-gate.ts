/**
 * End-to-end check of the Phase 2 gate in a real browser:
 *   complete a lesson -> its concepts come due -> review them -> intervals grow.
 *
 *   npm run e2e
 *
 * Needs no extra installs: it drives an existing Chrome or Edge through the
 * DevTools protocol (Node's built-in WebSocket). It starts its own dev server
 * on a spare port with a throwaway progress folder, so real progress is
 * never touched. Screenshots go to the temp folder printed at the end.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const PORT = 5191;
const DEBUG_PORT = 9333;
const BASE = `http://localhost:${PORT}`;
const DAY = 24 * 3600 * 1000;

const BROWSERS = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

const work = mkdtempSync(join(tmpdir(), "backprop-e2e-"));
const shots = join(work, "screenshots");
mkdirSync(shots);
const children: ChildProcess[] = [];

function cleanup() {
  for (const child of children) child.kill();
}
process.on("exit", cleanup);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`CHECK FAILED: ${message}`);
  console.log(`  ✓ ${message}`);
}

async function waitFor<T>(fn: () => Promise<T | undefined | null | false>, what: string, timeoutMs = 15000): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const value = await fn().catch(() => undefined);
    if (value) return value;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

// ---------------------------------------------------------------------------
// Minimal DevTools protocol client
// ---------------------------------------------------------------------------

class Page {
  private nextId = 1;
  private pending = new Map<number, (msg: { result?: unknown; error?: { message: string } }) => void>();
  private readonly ws: WebSocket;
  /** Uncaught exceptions and console errors seen in the page. */
  readonly errors: string[] = [];
  constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        this.pending.get(msg.id)!(msg);
        this.pending.delete(msg.id);
      } else if (msg.method === "Runtime.exceptionThrown") {
        this.errors.push(msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text);
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
        this.errors.push(msg.params.args.map((a: { value?: unknown; description?: string }) => a.value ?? a.description).join(" "));
      }
    });
  }

  static async connect(url: string): Promise<Page> {
    const ws = new WebSocket(url);
    await new Promise((ok, fail) => {
      ws.addEventListener("open", ok, { once: true });
      ws.addEventListener("error", fail, { once: true });
    });
    return new Page(ws);
  }

  send<T = unknown>(method: string, params: object = {}): Promise<T> {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((ok, fail) =>
      this.pending.set(id, (msg) => (msg.error ? fail(new Error(`${method}: ${msg.error.message}`)) : ok(msg.result as T))),
    );
  }

  /** Run an expression in the page and return its (JSON) value. */
  async eval<T = unknown>(expression: string): Promise<T> {
    const result = await this.send<{ result: { value: T }; exceptionDetails?: { text: string; exception?: { description?: string } } }>(
      "Runtime.evaluate",
      { expression, awaitPromise: true, returnByValue: true },
    );
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  }

  async goto(hash: string) {
    await this.eval(`location.hash = ${JSON.stringify(hash)}`);
    await sleep(150);
  }

  async clickButton(text: string) {
    await waitFor(
      () =>
        this.eval<boolean>(`(() => {
          const el = [...document.querySelectorAll("button, a.button")].find(
            (b) => b.textContent.trim().startsWith(${JSON.stringify(text)}) && !b.disabled);
          if (!el) return false;
          el.click();
          return true;
        })()`),
      `button "${text}"`,
    );
    await sleep(120);
  }

  async text(): Promise<string> {
    return this.eval<string>("document.querySelector('main').innerText");
  }

  async screenshot(name: string) {
    const { data } = await this.send<{ data: string }>("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    writeFileSync(join(shots, `${name}.png`), Buffer.from(data, "base64"));
  }
}

// ---------------------------------------------------------------------------
// The test
// ---------------------------------------------------------------------------

async function main() {
  const browser = BROWSERS.find((p) => existsSync(p));
  if (!browser) {
    console.log("No Chrome or Edge found; skipping the browser end-to-end check.");
    return;
  }

  console.log("Starting the dev server with a throwaway progress folder...");
  const server = spawn(process.execPath, ["src/server/main.ts", "--dev"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), BACKPROP_DATA_DIR: join(work, "data") },
    stdio: ["ignore", "pipe", "inherit"],
  });
  children.push(server);
  await waitFor(() => fetch(`${BASE}/api/progress`).then((r) => r.ok), "the server", 30000);

  console.log("Starting the browser...");
  children.push(
    spawn(browser, [
      "--headless=new",
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${join(work, "browser")}`,
      "--no-first-run",
      "--window-size=1280,1000",
      "about:blank",
    ], { stdio: "ignore" }),
  );
  const target = await waitFor(
    () => fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?${BASE}/`, { method: "PUT" }).then((r) => r.json() as Promise<{ webSocketDebuggerUrl: string }>),
    "the browser",
    30000,
  );
  const page = await Page.connect(target.webSocketDebuggerUrl);
  await page.send("Page.enable");
  await page.send("Runtime.enable");

  const content = await (await fetch(`${BASE}/api/content`)).json();
  const correctIndexOf = (id: string): number => content.questions.find((q: { id: string }) => q.id === id).correctIndex;
  const lesson = content.lessons[0];

  const questionById = (id: string) => content.questions.find((q: { id: string }) => q.id === id);

  /** Type into a React-controlled field (set the value natively, then fire an input event). */
  const typeInto = (selector: string, text: string) =>
    page.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ${JSON.stringify(text)});
      el.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);

  /**
   * Answer whatever question is on screen, correctly. Returns true when the
   * question is self-graded, so the caller must then pick a rating.
   */
  const answerCorrectly = async (): Promise<boolean> => {
    const kind = await waitFor(
      () =>
        page.eval<string>(`(() => {
          const radio = document.querySelector('.options input[type=radio]');
          if (radio) return "choice:" + radio.name.replace(/^q-/, "");
          const recall = document.querySelector('input[id^=recall-]');
          if (recall) return "recall:" + recall.id.replace(/^recall-/, "");
          const written = document.querySelector('textarea[id^=written-]');
          if (written) return "written:" + written.id.replace(/^written-/, "");
          return "";
        })()`),
      "a question",
    );
    const [type, id] = kind.split(/:(.*)/s) as [string, string];
    const q = questionById(id);
    if (type === "choice") {
      await page.eval(`document.querySelectorAll('.options input[type=radio]')[${q.correctIndex}].click()`);
      await page.clickButton("Check answer");
      await waitFor(() => page.eval<boolean>(`!!document.querySelector('.verdict.good')`), "a correct verdict");
      return false;
    }
    if (type === "recall") {
      await typeInto(`#recall-${id}`, content.concepts[q.conceptIds[0]].term);
      await page.clickButton("Check answer");
      await waitFor(() => page.eval<boolean>(`!!document.querySelector('.verdict.good')`), "a correct recall verdict");
      return false;
    }
    // Written answers: type the model answer, reveal, tick every rubric point.
    await typeInto(`#written-${id}`, q.modelAnswer);
    await page.clickButton(q.type === "explain" ? "Compare with the model answer" : "Show the model answer");
    if (q.type === "explain") {
      await page.eval(`document.querySelectorAll('.rubric input[type=checkbox]').forEach((b) => b.click())`);
      await page.clickButton("Done:");
    }
    return true;
  };

  await waitFor(() => page.eval<boolean>(`!!document.querySelector('.dashboard')`), "the dashboard");
  check((await page.text()).includes("Start reviews (0 due)"), "a fresh start has nothing due");
  await page.screenshot("1-dashboard-start");

  // --- 1. Complete the first lesson ------------------------------------------
  console.log(`Lesson: ${lesson.title}`);
  await page.goto(`#/lesson/${lesson.id}/0`);
  for (let i = 0; i < lesson.conceptIds.length; i++) {
    await waitFor(() => page.eval<boolean>(`!!document.querySelector('.concept h1')`), "a concept page");
    const nextDisabled = await page.eval<boolean>(
      `[...document.querySelectorAll('.lesson-nav button')].find(b => /Next|lesson check/.test(b.textContent))?.disabled`,
    );
    check(nextDisabled, `concept ${i + 1}: Next waits for the quick check`);
    await answerCorrectly();
    if (i === 0) await page.screenshot("2-concept-quick-check");
    await page.clickButton(i === lesson.conceptIds.length - 1 ? "Go to lesson check" : "Next");
  }

  let questions = 0;
  const typesSeen = new Set<string>();
  for (;;) {
    const name = await page.eval<string>(
      `(document.querySelector('.options input[type=radio]')?.name ?? document.querySelector('[id^=recall-],[id^=written-]')?.id ?? "")`,
    );
    typesSeen.add(questionById(name.replace(/^(q|recall|written)-/, ""))?.type ?? "?");
    const selfGraded = await answerCorrectly();
    if (selfGraded) await page.clickButton("Good");
    questions++;
    const finished = await page.eval<boolean>(`[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Finish lesson')`);
    await page.clickButton(finished ? "Finish lesson" : "Next question");
    if (finished) break;
  }
  check(questions >= 5 && questions <= 8, `the lesson check had ${questions} questions (5 to 8)`);
  check(typesSeen.size >= 3, `the lesson check mixed question types: ${[...typesSeen].join(", ")}`);
  await waitFor(() => page.eval<boolean>(`document.body.innerText.includes('Lesson complete')`), "the lesson result");
  const result = await page.text();
  check(result.includes("100%"), "the lesson check scored 100%");
  check(/added to your reviews/.test(result), "the lesson's concepts were added to reviews");
  await page.screenshot("3-lesson-complete");

  const progressAfterLesson = await (await fetch(`${BASE}/api/progress`)).json();
  const lessonItems = progressAfterLesson.reviewItems.filter((i: { itemId: string }) => lesson.conceptIds.includes(i.itemId));
  check(lessonItems.length === lesson.conceptIds.length, "every concept in the lesson is now scheduled");
  const firstIntervals = new Map<string, number>(lessonItems.map((i: { itemId: string; fsrsState: { scheduledDays: number } }) => [i.itemId, i.fsrsState.scheduledDays]));

  // --- 2. Time travel until they are due -------------------------------------
  await page.goto("#/");
  await waitFor(() => page.eval<boolean>(`!!document.querySelector('.dev-panel')`), "the time-travel panel");
  const latestDue = Math.max(...lessonItems.map((i: { due: string }) => Date.parse(i.due)));
  const days = Math.ceil((latestDue - Date.now()) / DAY);
  for (let d = 0; d < days; d++) await page.clickButton("+1 day");
  await sleep(300);
  const dash = await page.text();
  const due = Number(/Start reviews \((\d+) due\)/.exec(dash)?.[1]);
  check(due >= lesson.conceptIds.length, `after ${days} simulated days, ${due} items are due`);
  await page.screenshot("4-dashboard-due");

  // --- 3. Review everything as Good ------------------------------------------
  await page.goto("#/review");
  let reviewed = 0;
  for (; reviewed < 50; reviewed++) {
    await sleep(200);
    const body = await page.text();
    if (body.includes("Session complete") || body.includes("Nothing is due")) break;
    const isCard = await page.eval<boolean>(`!!document.querySelector('.review-card .flashcard')`);
    if (isCard) {
      await page.eval(`document.querySelector('.review-card .flashcard').click()`);
    } else {
      await answerCorrectly();
    }
    if (reviewed === 0) await page.screenshot("5-review-prompt");
    await page.clickButton("Good");
  }
  check(reviewed >= lesson.conceptIds.length, `reviewed ${reviewed} items`);
  check((await page.text()).includes("Session complete"), "the session ends with a summary");
  await page.screenshot("6-review-done");

  // --- 4. Intervals grew -------------------------------------------------------
  const progressAfterReview = await (await fetch(`${BASE}/api/progress`)).json();
  for (const id of lesson.conceptIds) {
    const after = progressAfterReview.reviewItems.find((i: { itemId: string }) => i.itemId === id).fsrsState.scheduledDays;
    check(after > firstIntervals.get(id)!, `${id}: interval grew from ${firstIntervals.get(id)!.toFixed(1)} to ${after.toFixed(1)} days`);
  }

  console.log("Phase 2 gate passed.\n");

  // --- 5. Phase 3 features -----------------------------------------------------
  console.log("Phase 3 features:");

  // Add a term: only two fields, then it is due right away.
  await page.goto("#/add");
  await waitFor(() => page.eval<boolean>(`!!document.querySelector('.add-term input')`), "the add-term form");
  const started = Date.now();
  await page.eval(`(() => {
    const [term, def] = document.querySelectorAll('.add-term .form > label input');
    for (const [el, v] of [[term, "Mixup augmentation"], [def, "Blend two training images and their labels into one example."]]) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  })()`);
  await page.clickButton("Add term");
  await waitFor(() => page.eval<boolean>(`document.body.innerText.includes("It's in your review queue now")`), "the added confirmation");
  check(Date.now() - started < 5000, "adding a term takes two fields and one click");
  const afterAdd = await (await fetch(`${BASE}/api/progress`)).json();
  const added = afterAdd.userConcepts.find((c: { term: string }) => c.term === "Mixup augmentation");
  check(!!added && afterAdd.reviewItems.some((i: { itemId: string }) => i.itemId === added.id), "the new term is in the review queue");
  await page.screenshot("7-add-term");

  // Search tolerates typos and finds learner-added terms too.
  await page.goto("#/search?q=mixpu%20augmentaton");
  await waitFor(() => page.eval<boolean>(`!!document.querySelector('.results .result-term')`), "search results");
  check((await page.text()).includes("Mixup augmentation"), "a typo search finds the learner's term");
  await page.goto("#/search?q=dot%20prodct");
  await waitFor(() => page.eval<boolean>(`document.querySelector('.results')?.innerText.includes('Dot product')`), "typo search for a content term");
  check(true, "a typo search finds 'Dot product'");
  await page.screenshot("8-search");

  // Flag a question during review of the new term.
  await page.goto("#/review");
  await waitFor(() => page.eval<boolean>(`!!document.querySelector('.review-card')`), "the review card");
  const isCard = await page.eval<boolean>(`!!document.querySelector('.review-card .flashcard')`);
  if (isCard) await page.eval(`document.querySelector('.review-card .flashcard').click()`);
  else await answerCorrectly();
  await page.clickButton("Flag as wrong or confusing");
  await typeInto(".flag-form textarea", "Testing the flag button");
  await page.clickButton("Save flag");
  await waitFor(() => page.eval<boolean>(`document.body.innerText.includes('Flagged.')`), "the flag confirmation");
  await page.goto("#/flagged");
  await waitFor(() => page.eval<boolean>(`document.body.innerText.includes('Testing the flag button')`), "the flagged list");
  check(true, "a flagged prompt appears on the Flagged content page");

  // Settings: theme applies to the page.
  await page.goto("#/settings");
  await waitFor(() => page.eval<boolean>(`!!document.querySelector('input[name=theme]')`), "the settings page");
  await page.eval(`[...document.querySelectorAll('input[name=theme]')][1].click()`); // Light
  await waitFor(() => page.eval<boolean>(`document.documentElement.dataset.theme === 'light'`), "the light theme");
  check(true, "choosing the light theme applies it");
  await page.screenshot("9-settings-light");

  // Export contains everything, including the new term.
  const exported = await (await fetch(`${BASE}/api/export`)).json();
  check(exported.app === "backprop" && exported.userConcepts.length === 1 && exported.flags.length === 1, "the export includes terms and flags");

  // --- 6. Every registered visual renders and responds -------------------------
  console.log("\nVisuals:");
  const visualIds = [...readFileSync(join(ROOT, "src/web/components/Visual.tsx"), "utf8").matchAll(/^\s+"?([a-z0-9-]+)"?: [A-Z]\w*,$/gm)].map((m) => m[1]!);
  const errorsBefore = page.errors.length;
  let rendered = 0;
  for (const id of visualIds) {
    if (!content.concepts[id]) {
      console.log(`  - ${id}: concept not written yet, skipped`);
      continue;
    }
    await page.goto(`#/concept/${id}`);
    const ok = await waitFor(
      () => page.eval<boolean>(`!!document.querySelector('.concept .widget:not(.widget-loading)')`),
      `the visual on ${id}`,
    ).catch(() => false);
    if (!ok) throw new Error(`CHECK FAILED: visual for ${id} did not render`);
    // Exercise the first control, if the widget has one.
    await page.eval(`(() => {
      const w = document.querySelector('.concept .widget');
      const control = w && [...w.querySelectorAll('button, input[type=range], input[type=checkbox], input[type=radio]')].find((c) => !c.disabled);
      if (!control) return;
      if (control.type === 'range') {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(control, control.max);
        control.dispatchEvent(new Event('input', { bubbles: true }));
        control.dispatchEvent(new Event('change', { bubbles: true }));
      } else control.click();
    })()`);
    await sleep(150);
    rendered++;
    if (["cnn-convolution", "iou", "attention", "gradient-descent", "memory-hierarchy", "unet"].includes(id)) {
      await page.screenshot(`visual-${id}`);
    }
  }
  const newErrors = page.errors.slice(errorsBefore);
  check(newErrors.length === 0, `${rendered} visuals rendered and responded with no page errors${newErrors.length ? `: ${newErrors.join(" | ")}` : ""}`);

  console.log(`\nEnd-to-end checks passed in the browser. Screenshots: ${shots}`);
}

main()
  .then(() => {
    cleanup();
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\n${err instanceof Error ? err.message : err}\nScreenshots so far: ${shots}`);
    cleanup();
    process.exit(1);
  });
