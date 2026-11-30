// gmail: reads the Gmail inbox that Outlook forwards to (no browser, no read-state change).
// Tokens: Keychain service `internships-gmail` (client_id, client_secret, refresh_token),
// copied from autobrowse's vault by `site setup gmail consent --account <address>`.
//
//   node gmail.mjs --days 120    # ingest into mail.db, print counts
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { openStore } from "./mailstore.mjs";

const key = (a) => execFileSync("security", ["find-generic-password", "-s", "internships-gmail", "-a", a, "-w"], { encoding: "utf8" }).trim();
const norm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

async function accessToken() {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", client_id: key("client_id"), client_secret: key("client_secret"), refresh_token: key("refresh_token") }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`gmail token: ${j.error || r.status} ${j.error_description || ""}`.trim());
  return j.access_token;
}

// quota (per-minute units): wait and retry
async function get(url, H) {
  for (let t = 0; ; t++) {
    const j = await (await fetch(url, { headers: H })).json();
    if (!/quota|rate/i.test(j.error?.message || "") || t >= 6) return j;
    await new Promise((r) => setTimeout(r, 20_000));
  }
}

const b64 = (s) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
function text(part) {
  if (!part) return "";
  if (part.mimeType === "text/plain" && part.body?.data) return b64(part.body.data);
  const kids = (part.parts || []).map(text).filter(Boolean);
  if (kids.length) return kids.join("\n");
  if (part.mimeType === "text/html" && part.body?.data) return b64(part.body.data).replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  return "";
}

/** "2026-10-22 5:15 PM", Toronto time: the format Outlook rows use, so one mail hashes the same in both sources. */
export function stamp(ms) {
  const d = new Date(ms), p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase().replace(/\./g, "")}`;
}

/** Original sender: Exchange forwards keep From; a wrapped forward names it in the body. */
function sender(from, body) {
  const addr = (from.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i) || [""])[0].toLowerCase();
  if (addr && addr !== "w3jin@uwaterloo.ca") return { addr, name: from.replace(/<.*>/, "").replace(/"/g, "").trim() };
  const inner = body.match(/From:\s*([^\n]*?)[\s<]*([\w.+-]+@[\w.-]+\.[a-z]{2,})/i);
  return { addr: inner ? inner[2].toLowerCase() : addr, name: inner ? inner[1].trim() : from };
}

export async function ingest({ days = 30, max = 5000, store = openStore() } = {}) {
  const tok = await accessToken(), H = { authorization: `Bearer ${tok}` };
  let page = "", listed = 0, added = 0;
  do {
    const u = new URL("https://gmail.googleapis.com/gmail/v1/users/me/messages");
    u.searchParams.set("q", `newer_than:${days}d -in:spam -in:trash`); u.searchParams.set("maxResults", "100"); if (page) u.searchParams.set("pageToken", page);
    const j = await get(u, H);
    if (j.error) throw new Error(`gmail list: ${j.error.message}`);
    for (const { id } of j.messages || []) {
      listed++;
      if (store.has(`gmail:${id}`)) continue;
      const m = await get(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`, H);
      const h = Object.fromEntries((m.payload?.headers || []).map((x) => [x.name.toLowerCase(), x.value]));
      const body = text(m.payload).slice(0, 20_000), s = sender(h.from || "", body), received = stamp(Number(m.internalDate));
      if (store.add({ id: `gmail:${id}`, source: "gmail", hash: createHash("sha1").update(`${s.addr}|${norm(h.subject)}|${received}`).digest("hex"), received, addr: s.addr, from_name: s.name, subject: h.subject || "", body })) added++;
    }
    page = j.nextPageToken || "";
  } while (page && listed < max);
  return { listed, added };
}

if (process.argv[1]?.endsWith("gmail.mjs")) {
  const d = process.argv.indexOf("--days");
  const r = await ingest({ days: d > 0 ? Number(process.argv[d + 1]) : 30 });
  console.log(`gmail: listed ${r.listed}, new ${r.added}`);
}
