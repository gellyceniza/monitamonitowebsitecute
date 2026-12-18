const path = require("path");
const crypto = require("crypto");
const express = require("express");
const Database = require("better-sqlite3");
const { drawPermutation } = require("./draw");

const PORT = process.env.PORT || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, "data.db");
const KEEP_DAYS = 60;

/* ---------- database ---------- */
const db = new Database(DB_FILE);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
CREATE TABLE IF NOT EXISTS groups (
  id            TEXT PRIMARY KEY,            -- the organizer's secret page token
  name          TEXT NOT NULL,
  budget        TEXT NOT NULL,
  exchange_date TEXT NOT NULL,
  allow_swap    INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  drawn_at      TEXT
);
CREATE TABLE IF NOT EXISTS players (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id    TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  position    INTEGER NOT NULL,
  name        TEXT NOT NULL,
  hint        TEXT NOT NULL DEFAULT '',
  token       TEXT UNIQUE,                   -- this person's secret reveal link
  receiver_id INTEGER,                       -- who they drew
  seen_at     TEXT
);
CREATE TABLE IF NOT EXISTS apart (
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  a INTEGER NOT NULL,
  b INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS players_group ON players(group_id);
-- Anonymous chat. One thread per giver: a giver has exactly one giftee, so giver_id names the pair.
CREATE TABLE IF NOT EXISTS messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id   TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  giver_id   INTEGER NOT NULL,                -- players.id of the Monito/Monita (the thread)
  from_giver INTEGER NOT NULL,                -- 1 = written by the giver, 0 = by the giftee
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at    TEXT
);
CREATE INDEX IF NOT EXISTS messages_thread ON messages(giver_id, id);
`);

function cleanup() {
  db.prepare("DELETE FROM groups WHERE created_at < datetime('now', ?)").run(`-${KEEP_DAYS} days`);
}
cleanup();
setInterval(cleanup, 24 * 3600 * 1000).unref();

const newToken = (bytes) => crypto.randomBytes(bytes).toString("base64url");
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

/* ---------- validation: never trust the client ---------- */
const strip = (s) => String(s).replace(/[\u0000-\u001F\u007F]/g, "").trim();

function cleanGroup(body) {
  if (!body || typeof body !== "object") return { error: "invalid request" };
  const name = strip(body.name ?? "").slice(0, 40) || "Monito Monita";
  const budget = strip(body.budget ?? "").slice(0, 30);
  let date = strip(body.date ?? "");
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date + "T00:00:00Z")))) {
    return { error: "The exchange date is not a valid date." };
  }
  if (typeof body.allowSwap !== "boolean" && body.allowSwap != null) return { error: "invalid request" };
  if (!Array.isArray(body.players)) return { error: "invalid request" };
  if (body.players.length < 3) return { error: "Add at least 3 names to draw." };
  if (body.players.length > 60) return { error: "That is too many people. The limit is 60." };

  const players = [];
  const seen = new Set();
  for (const p of body.players) {
    if (!p || typeof p !== "object" || typeof p.name !== "string") return { error: "invalid request" };
    const n = strip(p.name).slice(0, 30);
    if (!n) return { error: "Every person needs a name." };
    const key = n.toLowerCase();
    if (seen.has(key)) return { error: `Two people are named ${n}. Give each person a different name.` };
    seen.add(key);
    players.push({ name: n, hint: typeof p.hint === "string" ? strip(p.hint).slice(0, 60) : "" });
  }

  const apart = [];
  if (body.apart != null) {
    if (!Array.isArray(body.apart) || body.apart.length > 200) return { error: "invalid request" };
    for (const pr of body.apart) {
      if (!Array.isArray(pr) || pr.length !== 2) return { error: "invalid request" };
      const [a, b] = pr;
      if (!Number.isInteger(a) || !Number.isInteger(b) || a === b || a < 0 || b < 0 || a >= players.length || b >= players.length) {
        return { error: "invalid request" };
      }
      apart.push([a, b]);
    }
  }
  return { value: { name, budget, date, allowSwap: !!body.allowSwap, players, apart } };
}

/* ---------- drawing and storage ---------- */
function runDraw(groupId) {
  const players = db.prepare("SELECT id FROM players WHERE group_id = ? ORDER BY position").all(groupId);
  const group = db.prepare("SELECT allow_swap FROM groups WHERE id = ?").get(groupId);
  const blocked = {};
  for (const r of db.prepare("SELECT a, b FROM apart WHERE group_id = ?").all(groupId)) {
    blocked[`${r.a}|${r.b}`] = true;
    blocked[`${r.b}|${r.a}`] = true;
  }
  const perm = drawPermutation(players.length, blocked, !!group.allow_swap);
  if (!perm) return false;
  const update = db.prepare("UPDATE players SET receiver_id = ?, token = ?, seen_at = NULL WHERE id = ?");
  db.transaction(() => {
    // A new draw means new pairs, so every old conversation is removed with the old links.
    db.prepare("DELETE FROM messages WHERE group_id = ?").run(groupId);
    players.forEach((p, i) => update.run(players[perm[i]].id, newToken(16), p.id));
    db.prepare("UPDATE groups SET drawn_at = CURRENT_TIMESTAMP WHERE id = ?").run(groupId);
  })();
  return true;
}

const NO_DRAW = "These rules leave no valid draw. Remove a keep-apart rule, or allow two people to draw each other.";

function createGroup(v) {
  const id = newToken(24);
  let drawn = false;
  db.transaction(() => {
    db.prepare("INSERT INTO groups (id, name, budget, exchange_date, allow_swap) VALUES (?, ?, ?, ?, ?)")
      .run(id, v.name, v.budget, v.date, v.allowSwap ? 1 : 0);
    const ins = db.prepare("INSERT INTO players (group_id, position, name, hint) VALUES (?, ?, ?, ?)");
    v.players.forEach((p, i) => ins.run(id, i, p.name, p.hint));
    const insA = db.prepare("INSERT INTO apart (group_id, a, b) VALUES (?, ?, ?)");
    v.apart.forEach(([a, b]) => insA.run(id, a, b));
    drawn = runDraw(id);
    if (!drawn) throw new Error("no-draw");
  })();
  return id;
}

// What the organizer may see. Deliberately has no field that says who drew whom.
function groupView(id) {
  const g = db.prepare("SELECT * FROM groups WHERE id = ?").get(id);
  if (!g) return null;
  const players = db.prepare("SELECT name, token, seen_at FROM players WHERE group_id = ? ORDER BY position").all(id);
  return {
    name: g.name, budget: g.budget, date: g.exchange_date, allowSwap: !!g.allow_swap,
    players: players.map((p) => ({ name: p.name, token: p.token, seen: !!p.seen_at })),
  };
}

/* ---------- small rate limiter ---------- */
// keyOf says who is being counted. Default is the visitor's IP address.
function limiter(max, windowMs, keyOf = (req) => req.ip) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  }, windowMs).unref();
  return (req, res, next) => {
    const now = Date.now();
    const key = keyOf(req);
    let h = hits.get(key);
    if (!h || h.reset < now) { h = { n: 0, reset: now + windowMs }; hits.set(key, h); }
    if (++h.n > max) return res.status(429).json({ error: "Too many requests. Try again in a little while." });
    next();
  };
}

/* ---------- app ---------- */
const app = express();
if (process.env.TRUST_PROXY) app.set("trust proxy", 1); // set when running behind Render, Railway, nginx, etc.
app.disable("x-powered-by");
app.use(express.json({ limit: "50kb" }));

// Reveal links hold a secret in the URL, so never leak them in a Referer header or a search index.
app.use((req, res, next) => {
  res.set({
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; " +
      "font-src https://fonts.gstatic.com; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  });
  if (/^\/(api|g|r)(\/|$)/.test(req.path)) res.set({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
  next();
});

const PUB = path.join(__dirname, "public");
app.get("/g/:id", (req, res) => res.sendFile(path.join(PUB, "admin.html")));
app.get("/r/:id", (req, res) => res.sendFile(path.join(PUB, "reveal.html")));

const createLimit = limiter(20, 3600 * 1000);
const lookupLimit = limiter(120, 60 * 1000);

app.post("/api/groups", createLimit, (req, res) => {
  const c = cleanGroup(req.body);
  if (c.error) return res.status(400).json({ error: c.error });
  try {
    res.status(201).json({ adminToken: createGroup(c.value) });
  } catch (e) {
    if (e.message === "no-draw") return res.status(422).json({ error: NO_DRAW });
    throw e;
  }
});

app.get("/api/groups/:id", lookupLimit, (req, res) => {
  const view = TOKEN_RE.test(req.params.id) && groupView(req.params.id);
  if (!view) return res.status(404).json({ error: "not found" });
  res.json(view);
});

app.post("/api/groups/:id/redraw", lookupLimit, (req, res) => {
  const id = req.params.id;
  if (!TOKEN_RE.test(id) || !groupView(id)) return res.status(404).json({ error: "not found" });
  if (!runDraw(id)) return res.status(422).json({ error: NO_DRAW });
  res.json(groupView(id));
});

app.delete("/api/groups/:id", lookupLimit, (req, res) => {
  const id = req.params.id;
  if (!TOKEN_RE.test(id)) return res.status(404).json({ error: "not found" });
  const r = db.prepare("DELETE FROM groups WHERE id = ?").run(id);
  if (!r.changes) return res.status(404).json({ error: "not found" });
  res.status(204).end();
});

// Who is this link for? Safe to call before revealing: it shows no match and is not counted as "opened".
app.get("/api/reveal/:token/hello", lookupLimit, (req, res) => {
  const t = req.params.token;
  const row = TOKEN_RE.test(t) && db.prepare(
    "SELECT p.name AS giver, g.name AS grp FROM players p JOIN groups g ON g.id = p.group_id WHERE p.token = ?").get(t);
  if (!row) return res.status(404).json({ error: "not found" });
  res.json({ giver: row.giver, group: row.grp });
});

app.get("/api/reveal/:token", lookupLimit, (req, res) => {
  const t = req.params.token;
  const row = TOKEN_RE.test(t) && db.prepare(`
    SELECT p.name AS giver, r.name AS receiver, r.hint AS hint, g.name AS grp, g.budget AS budget, g.exchange_date AS date
    FROM players p
    JOIN players r ON r.id = p.receiver_id
    JOIN groups g ON g.id = p.group_id
    WHERE p.token = ?`).get(t);
  if (!row) return res.status(404).json({ error: "not found" });
  db.prepare("UPDATE players SET seen_at = COALESCE(seen_at, CURRENT_TIMESTAMP) WHERE token = ?").run(t);
  res.json({ giver: row.giver, receiver: row.receiver, hint: row.hint, group: row.grp, budget: row.budget, date: row.date });
});

/* ---------- anonymous chat ----------
   Each person's private token opens two threads:
     "giftee": me as Monito/Monita, talking to the person I drew
     "monito": me as the giftee, talking to whoever drew me
   The server routes the messages. It never sends a name, an id or a token for the other side,
   only "mine: true/false", so neither person learns who the other is. */
const MAX_MSG = 500;
const MAX_THREAD = 400;

const chatIp = limiter(600, 60 * 1000);
const tokenKey = (req) => (TOKEN_RE.test(req.params.token) ? "t:" + req.params.token : req.ip);
const chatRead = limiter(90, 60 * 1000, tokenKey);
const chatWrite = limiter(20, 60 * 1000, tokenKey);

// Keeps line breaks, drops other control characters, squeezes blank lines.
function cleanChat(t) {
  if (typeof t !== "string") return "";
  return t.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

// Works out which thread a token may use. Returns null for unknown tokens.
function chatThread(token, who) {
  if (!TOKEN_RE.test(token)) return null;
  const me = db.prepare("SELECT id, seen_at FROM players WHERE token = ?").get(token);
  if (!me) return null;
  if (who === "giftee") return { giverId: me.id, iAmGiver: 1, locked: !me.seen_at };
  if (who === "monito") {
    const giver = db.prepare("SELECT id FROM players WHERE receiver_id = ?").get(me.id);
    return giver ? { giverId: giver.id, iAmGiver: 0, locked: false } : null;
  }
  return null;
}

const unreadCount = (t) => db.prepare(
  "SELECT COUNT(*) AS n FROM messages WHERE giver_id = ? AND from_giver = ? AND read_at IS NULL").get(t.giverId, 1 - t.iAmGiver).n;

// Small summary for the tabs: is each thread open, and how many messages are new.
app.get("/api/chat/:token", chatIp, chatRead, (req, res) => {
  const g = chatThread(req.params.token, "giftee"), m = chatThread(req.params.token, "monito");
  if (!g || !m) return res.status(404).json({ error: "not found" });
  res.json({ giftee: { open: !g.locked, unread: g.locked ? 0 : unreadCount(g) }, monito: { open: true, unread: unreadCount(m) } });
});

// Messages in one thread, oldest first. ?after=<id> returns only newer ones. Reading marks the other side's messages as read.
app.get("/api/chat/:token/:who", chatIp, chatRead, (req, res) => {
  const t = chatThread(req.params.token, req.params.who);
  if (!t) return res.status(404).json({ error: "not found" });
  if (t.locked) return res.status(403).json({ error: "Open your match first." });
  const n = Number.parseInt(req.query.after, 10);
  const after = Number.isSafeInteger(n) && n > 0 ? n : 0;
  const rows = db.prepare(
    "SELECT id, from_giver, body, created_at FROM messages WHERE giver_id = ? AND id > ? ORDER BY id LIMIT 500").all(t.giverId, after);
  db.prepare("UPDATE messages SET read_at = CURRENT_TIMESTAMP WHERE giver_id = ? AND from_giver = ? AND read_at IS NULL")
    .run(t.giverId, 1 - t.iAmGiver);
  res.json({ messages: rows.map((r) => ({ id: r.id, mine: r.from_giver === t.iAmGiver, text: r.body, at: r.created_at.replace(" ", "T") + "Z" })) });
});

app.post("/api/chat/:token/:who", chatIp, chatWrite, (req, res) => {
  const t = chatThread(req.params.token, req.params.who);
  if (!t) return res.status(404).json({ error: "not found" });
  if (t.locked) return res.status(403).json({ error: "Open your match first." });
  const text = cleanChat(req.body && req.body.text);
  if (!text) return res.status(400).json({ error: "Type a message first." });
  if (text.length > MAX_MSG) return res.status(400).json({ error: `Messages can be up to ${MAX_MSG} characters.` });
  const count = db.prepare("SELECT COUNT(*) AS n FROM messages WHERE giver_id = ?").get(t.giverId).n;
  if (count >= MAX_THREAD) return res.status(400).json({ error: "This chat is full." });
  const groupId = db.prepare("SELECT group_id FROM players WHERE id = ?").get(t.giverId).group_id;
  const info = db.prepare("INSERT INTO messages (group_id, giver_id, from_giver, body) VALUES (?, ?, ?, ?)").run(groupId, t.giverId, t.iAmGiver, text);
  const row = db.prepare("SELECT created_at FROM messages WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json({ message: { id: Number(info.lastInsertRowid), mine: true, text, at: row.created_at.replace(" ", "T") + "Z" } });
});

app.use("/api", (req, res) => res.status(404).json({ error: "not found" }));
app.use(express.static(PUB));

app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") return res.status(400).json({ error: "bad JSON" });
  if (err && err.type === "entity.too.large") return res.status(413).json({ error: "request too large" });
  console.error(err);
  res.status(500).json({ error: "server error" });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`Monito Monita Draw running at http://localhost:${PORT}`));
}
module.exports = app;
