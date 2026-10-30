/**
 * Backprop server: one local process that serves the app and its API.
 *
 *   npm start      build the UI, then serve it (offline, no dev tooling)
 *   npm run dev    serve with Vite hot reload and the dev-only time-travel clock
 *
 * It loads and validates content/ at startup (refusing to start if content
 * has errors), opens the progress store in ./data (or BACKPROP_DATA_DIR),
 * and listens on http://localhost:5173 (or PORT).
 */
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { buildContentBundle } from "../core/content/bundle.ts";
import { validateAndIndex } from "../core/validate/index.ts";
import { loadContentDir } from "../content/loader.ts";
import { runDailyBackup } from "../progress/backup.ts";
import { openProgressStore } from "../progress/store.ts";
import { handleApi } from "./api.ts";
import { createClock } from "./clock.ts";
import { createProgressService } from "./service.ts";

const devMode = process.argv.includes("--dev");
const root = resolve(import.meta.dirname, "../..");
const port = Number(process.env.PORT ?? 5173);

// --- Content -----------------------------------------------------------------
const { files, problems } = loadContentDir(join(root, "content"));
const { report, index } = validateAndIndex(files);
if (problems.length > 0 || !report.ok || !index) {
  console.error("Content has errors, so the app will not start. Run `npm run validate` for details.");
  process.exit(1);
}
const content = buildContentBundle(index);

// --- Progress ------------------------------------------------------------------
const dataDir = resolve(process.env.BACKPROP_DATA_DIR ?? join(root, "data"));
mkdirSync(dataDir, { recursive: true });
const store = openProgressStore(join(dataDir, "progress.db"));
const service = await createProgressService({ store, content, clock: createClock(), devMode });

// Daily backup (keep the last 7): at startup and then every hour, using real time.
const backupDir = join(dataDir, "backups");
const backup = () => {
  try {
    const plan = runDailyBackup(store, backupDir, new Date());
    if (plan.create) console.log(`Backed up progress to ${join(backupDir, plan.create)}`);
  } catch (err) {
    console.error("Daily backup failed:", err);
  }
};
backup();
const backupTimer = setInterval(backup, 60 * 60 * 1000);
backupTimer.unref();

// --- HTTP ------------------------------------------------------------------------
const distDir = join(root, "dist", "web");
if (!devMode && !existsSync(join(distDir, "index.html"))) {
  console.error("The UI is not built yet. Run `npm start` (which builds it) or `npm run build`.");
  process.exit(1);
}

const server = createServer(async (req, res) => {
  if (await handleApi(req, res, { content, service })) return;
  if (vite) {
    vite.middlewares(req, res, () => {
      res.statusCode = 404;
      res.end("Not found");
    });
    return;
  }
  serveStatic(req.url ?? "/", res);
});

// In dev, Vite runs as middleware. Its hot reload shares this server's port
// instead of opening a second one.
const vite = devMode
  ? await (await import("vite")).createServer({
      configFile: join(root, "vite.config.ts"),
      server: { middlewareMode: true, hmr: { server } },
      appType: "spa",
    })
  : null;

server.listen(port, "127.0.0.1", () => {
  console.log(`Backprop is running at http://localhost:${port}${devMode ? "  (dev mode)" : ""}`);
  console.log(`Content: ${content.conceptOrder.length} concepts. Progress: ${join(dataDir, "progress.db")}`);
});

const shutdown = () => {
  server.close();
  store.close();
  void vite?.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// --- Static files (production) -----------------------------------------------------
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".json": "application/json",
  ".ico": "image/x-icon",
};

function serveStatic(rawUrl: string, res: import("node:http").ServerResponse) {
  const pathname = decodeURIComponent(new URL(rawUrl, "http://localhost").pathname);
  // Resolve inside dist/web only; anything else falls back to index.html (single-page app).
  let file = normalize(join(distDir, pathname));
  if (!file.startsWith(distDir) || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(distDir, "index.html");
  }
  const type = MIME[extname(file)] ?? "application/octet-stream";
  const immutable = file.includes(`${join(distDir, "assets")}`);
  res.writeHead(200, {
    "Content-Type": type,
    "Cache-Control": immutable ? "public, max-age=31536000, immutable" : "no-cache",
  });
  createReadStream(file).pipe(res);
}
