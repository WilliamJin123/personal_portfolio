// One `claude -p` call, kept in the run archive instead of a Claude session.
// --no-session-persistence: the CLI saves no transcript (they filled /resume).
// The archive ($STATE/runs.db, mode 600) holds each prompt and reply for audit;
// nothing in the pipeline reads it back. A failed write never fails the call.
import { execFile } from "node:child_process";
import { chmodSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";

const STATE = process.env.INTERNSHIPS_STATE || `${process.env.HOME}/.local/share/internships`;
export const ARCHIVE = `${STATE}/runs.db`;

let db;
export function archive() {
  if (db) return db;
  db = new DatabaseSync(ARCHIVE);
  chmodSync(ARCHIVE, 0o600);
  // draft and mail are separate processes: WAL plus a busy wait lets both write.
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS runs (ts TEXT NOT NULL, kind TEXT NOT NULL, model TEXT, prompt TEXT, response TEXT, ok INTEGER NOT NULL, source TEXT UNIQUE)`);
  return db;
}

export function record(row) {
  try {
    archive().prepare("INSERT OR IGNORE INTO runs (ts, kind, model, prompt, response, ok, source) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(row.ts || new Date().toISOString(), row.kind, row.model ?? null, row.prompt ?? null, row.response ?? null, row.ok ? 1 : 0, row.source ?? null);
  } catch (e) { console.error(`archive: ${e.message}`); }
}

/** The model's text reply to `prompt`, tools off. kind names the caller (draft, mail). */
export async function claude(kind, model, prompt) {
  const child = promisify(execFile)("claude", ["-p", "--model", model, "--output-format", "text", "--tools", "", "--no-session-persistence"], { maxBuffer: 1 << 24, timeout: 300000 });
  child.child.stdin.end(prompt);
  try {
    const { stdout } = await child;
    record({ kind, model, prompt, response: stdout, ok: true });
    return stdout;
  } catch (e) {
    record({ kind, model, prompt, response: e.stdout || e.message, ok: false });
    throw e;
  }
}
