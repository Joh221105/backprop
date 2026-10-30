/**
 * JSON API over node:http. Small on purpose: a handful of routes that read
 * the content bundle and call the progress service.
 *
 *   GET  /api/content                 the content bundle
 *   GET  /api/progress                progress snapshot
 *   POST /api/answers                 record an answer (and schedule it)
 *   POST /api/lessons/:id/complete    finish a lesson  { score }
 *   POST /api/reviews/:conceptId      "Add to reviews"
 *   PUT  /api/settings                update settings
 *   PUT  /api/dev/clock               dev only: { offsetDays }
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import type { ContentBundle } from "../core/content/bundle.ts";
import { AttemptContext, Rating, Settings } from "../schema/progress.ts";
import { type ProgressService, ServiceError } from "./service.ts";

const AnswerBody = z.strictObject({
  promptId: z.string().min(1),
  conceptId: z.string().min(1),
  itemId: z.string().min(1).optional(),
  context: AttemptContext,
  response: z.unknown(),
  autoResult: z.enum(["correct", "fuzzy", "wrong", "self-graded"]).nullable(),
  rating: Rating,
});
const CompleteBody = z.strictObject({ score: z.number().min(0).max(1) });
const ClockBody = z.strictObject({ offsetDays: z.number().min(0) });

/** Returns true if the request was an API request (handled), false otherwise. */
export async function handleApi(
  req: IncomingMessage,
  res: ServerResponse,
  deps: { content: ContentBundle; service: ProgressService },
): Promise<boolean> {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (!url.pathname.startsWith("/api/")) return false;
  const { content, service } = deps;
  const path = url.pathname;
  const method = req.method ?? "GET";

  try {
    if (method === "GET" && path === "/api/content") return send(res, 200, content);
    if (method === "GET" && path === "/api/progress") return send(res, 200, service.snapshot());

    if (method === "POST" && path === "/api/answers") {
      const body = AnswerBody.parse(await readJson(req));
      const result = service.recordAnswer(body);
      return send(res, 200, { ...result, progress: service.snapshot() });
    }

    const complete = path.match(/^\/api\/lessons\/([a-z0-9-]+)\/complete$/);
    if (method === "POST" && complete) {
      const { score } = CompleteBody.parse(await readJson(req));
      const result = service.completeLesson(complete[1]!, score);
      return send(res, 200, { ...result, progress: service.snapshot() });
    }

    const addReview = path.match(/^\/api\/reviews\/([a-z0-9-]+)$/);
    if (method === "POST" && addReview) {
      const item = service.addToReviews(addReview[1]!);
      return send(res, 200, { item, progress: service.snapshot() });
    }

    if (method === "PUT" && path === "/api/settings") {
      const patch = Settings.partial().parse(await readJson(req));
      await service.updateSettings(patch);
      return send(res, 200, { progress: service.snapshot() });
    }

    if (method === "PUT" && path === "/api/dev/clock") {
      const { offsetDays } = ClockBody.parse(await readJson(req));
      service.setClockOffsetDays(offsetDays);
      return send(res, 200, { progress: service.snapshot() });
    }

    return send(res, 404, { error: `No route for ${method} ${path}` });
  } catch (err) {
    if (err instanceof z.ZodError) return send(res, 400, { error: "Invalid request", issues: err.issues });
    if (err instanceof ServiceError) return send(res, err.status, { error: err.message });
    console.error(err);
    return send(res, 500, { error: "Internal error" });
  }
}

function send(res: ServerResponse, status: number, body: unknown): true {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
  return true;
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}
