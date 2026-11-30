// mailstore: local SQLite of every mail the pipeline has read. Ingest only inserts;
// classify and the Sheet write move `stage` forward, so a crash replays, never duplicates.
//   stage: ingested → applied | skipped
import { DatabaseSync } from "node:sqlite";

const STATE = process.env.INTERNSHIPS_STATE || `${process.env.HOME}/.local/share/internships`;

export function openStore(path = `${STATE}/mail.db`) {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS msgs (
    id TEXT PRIMARY KEY, source TEXT NOT NULL, hash TEXT NOT NULL, received TEXT, addr TEXT, from_name TEXT,
    subject TEXT, body TEXT, stage TEXT NOT NULL DEFAULT 'ingested', outcome TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP
  ); CREATE INDEX IF NOT EXISTS msgs_stage ON msgs(stage); CREATE INDEX IF NOT EXISTS msgs_hash ON msgs(hash);`);
  const ins = db.prepare("INSERT OR IGNORE INTO msgs (id, source, hash, received, addr, from_name, subject, body) VALUES (?,?,?,?,?,?,?,?)");
  const byHash = db.prepare("SELECT id FROM msgs WHERE hash = ? AND id != ? LIMIT 1");
  const pending = db.prepare("SELECT * FROM msgs WHERE stage = 'ingested' ORDER BY received DESC LIMIT ?");
  const done = db.prepare("UPDATE msgs SET stage = ?, outcome = ? WHERE id = ?");
  return {
    /** Insert once. A copy of the same mail from another source (same hash) goes in as skipped. */
    add(m) {
      if (ins.run(m.id, m.source, m.hash, m.received, m.addr, m.from_name, m.subject, m.body).changes === 0) return false;
      if (byHash.get(m.hash, m.id)) done.run("skipped", "duplicate of another source", m.id);
      return true;
    },
    has: (id) => Boolean(db.prepare("SELECT 1 FROM msgs WHERE id = ?").get(id)),
    pending: (n = 500) => pending.all(n),
    finish: (id, stage, outcome = "") => done.run(stage, outcome, id),
    count: (stage) => db.prepare("SELECT COUNT(*) n FROM msgs WHERE stage = ?").get(stage).n,
  };
}
