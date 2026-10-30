/**
 * Daily progress backups (PRD: Technical constraints): one snapshot per day,
 * keeping the last 7. The decision of what to create and delete is a pure
 * function; the server performs it with the store's backupTo().
 */
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { ProgressStore } from "./store.ts";

export const BACKUPS_TO_KEEP = 7;
const NAME = /^progress-(\d{4}-\d{2}-\d{2})\.db$/;

/** Local calendar date as YYYY-MM-DD. */
export function localDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function backupFileName(date: string): string {
  return `progress-${date}.db`;
}

export interface BackupPlan {
  /** File to create today, or null if today's backup exists. */
  create: string | null;
  /** Old backups to delete so only the newest `keep` remain. */
  remove: string[];
}

/** Decide what to do given the files in the backup folder (other files are ignored). */
export function planBackups(existing: readonly string[], now: Date, keep = BACKUPS_TO_KEEP): BackupPlan {
  const today = backupFileName(localDate(now));
  const backups = existing.filter((f) => NAME.test(f));
  const create = backups.includes(today) ? null : today;
  // Names sort by date; keep the newest `keep` including the one about to be created.
  const all = [...new Set([...backups, ...(create ? [create] : [])])].sort().reverse();
  return { create, remove: all.slice(keep).filter((f) => f !== create) };
}

/** Create today's backup if missing and prune old ones. Returns what happened. */
export function runDailyBackup(store: ProgressStore, dir: string, now: Date): BackupPlan {
  mkdirSync(dir, { recursive: true });
  const plan = planBackups(readdirSync(dir), now);
  if (plan.create) store.backupTo(join(dir, plan.create));
  for (const file of plan.remove) rmSync(join(dir, file), { force: true });
  return plan;
}
