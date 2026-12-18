process.env.DB_FILE = ":memory:";
const test = require("node:test");
const assert = require("node:assert");
const app = require("./server");

let server, base;
test.before(async () => {
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const call = (method, path, body) =>
  fetch(base + path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });

const NAMES = ["Ana", "Ben", "Carla", "Dodong", "Ella", "Migs"];
const good = (extra) => ({
  name: "Office", budget: "₱300", date: "2026-12-23", allowSwap: false,
  players: NAMES.map((n) => ({ name: n, hint: n + " likes tea" })), apart: [[0, 1]], ...extra,
});

async function makeGroup(body = good()) {
  const res = await call("POST", "/api/groups", body);
  assert.equal(res.status, 201);
  const { adminToken } = await res.json();
  const view = await (await call("GET", "/api/groups/" + adminToken)).json();
  return { adminToken, view };
}

test("a draw is valid and every link shows only its owner's match", async () => {
  const { view } = await makeGroup();
  const map = {};
  for (const p of view.players) {
    const r = await (await call("GET", "/api/reveal/" + p.token)).json();
    assert.equal(r.giver, p.name);
    assert.equal(r.group, "Office");
    map[r.giver] = r.receiver;
  }
  assert.equal(new Set(Object.values(map)).size, 6, "each person is drawn once");
  for (const g of NAMES) {
    assert.notEqual(map[g], g, "no self draw");
    assert.notEqual(map[map[g]], g, "no swap");
  }
  assert.notEqual(map.Ana, "Ben");
  assert.notEqual(map.Ben, "Ana");
});

test("the organizer view never contains anyone's match", async () => {
  const { adminToken } = await makeGroup();
  const text = await (await call("GET", "/api/groups/" + adminToken)).text();
  assert.ok(!/receiver|drew|draws|match/i.test(text.replace(/"seen"/g, "")), "no match fields: " + text);
  const keys = Object.keys(JSON.parse(text).players[0]).sort();
  assert.deepEqual(keys, ["name", "seen", "token"]);
});

test("hello does not reveal a match or count as opened; reveal does", async () => {
  const { adminToken, view } = await makeGroup();
  const t = view.players[0].token;
  const hello = await (await call("GET", `/api/reveal/${t}/hello`)).json();
  assert.deepEqual(Object.keys(hello).sort(), ["giver", "group"]);
  let v = await (await call("GET", "/api/groups/" + adminToken)).json();
  assert.equal(v.players[0].seen, false);
  await call("GET", "/api/reveal/" + t);
  v = await (await call("GET", "/api/groups/" + adminToken)).json();
  assert.equal(v.players[0].seen, true);
  assert.equal(v.players[1].seen, false);
});

test("drawing again replaces the links", async () => {
  const { adminToken, view } = await makeGroup();
  const oldToken = view.players[2].token;
  const res = await call("POST", `/api/groups/${adminToken}/redraw`);
  assert.equal(res.status, 200);
  const fresh = await res.json();
  assert.notEqual(fresh.players[2].token, oldToken);
  assert.equal((await call("GET", "/api/reveal/" + oldToken)).status, 404);
  assert.equal((await call("GET", "/api/reveal/" + fresh.players[2].token)).status, 200);
});

test("deleting removes the group and its links", async () => {
  const { adminToken, view } = await makeGroup();
  assert.equal((await call("DELETE", "/api/groups/" + adminToken)).status, 204);
  assert.equal((await call("GET", "/api/groups/" + adminToken)).status, 404);
  assert.equal((await call("GET", "/api/reveal/" + view.players[0].token)).status, 404);
});

test("bad input is rejected", async () => {
  const bad = [
    good({ players: NAMES.slice(0, 2).map((n) => ({ name: n })) }),
    good({ players: ["Ana", "ana", "Ben"].map((n) => ({ name: n })), apart: [] }),
    good({ players: [{ name: "" }, { name: "B" }, { name: "C" }], apart: [] }),
    good({ date: "23/12/2026" }),
    good({ apart: [[0, 99]] }),
    good({ apart: [[1, 1]] }),
    good({ allowSwap: "yes" }),
    "not an object",
  ];
  for (const b of bad) assert.equal((await call("POST", "/api/groups", b)).status, 400, JSON.stringify(b).slice(0, 80));
  const res = await fetch(base + "/api/groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops" });
  assert.equal(res.status, 400);
});

test("rules that make a draw impossible give a clear error and save nothing", async () => {
  const body = { name: "Trio", players: ["A", "B", "C"].map((n) => ({ name: n })), apart: [[0, 1]] };
  const res = await call("POST", "/api/groups", body);
  assert.equal(res.status, 422);
  assert.match((await res.json()).error, /no valid draw/);
});

test("unknown or malformed tokens give 404", async () => {
  for (const path of ["/api/groups/nope", "/api/reveal/nope", "/api/reveal/" + "a".repeat(22), "/api/groups/" + "b".repeat(32)]) {
    assert.equal((await call("GET", path)).status, 404, path);
  }
  assert.equal((await call("GET", "/api/whatever")).status, 404);
});

test("names are stored as text and sent back unchanged", async () => {
  const names = ["<b>Ana</b>", "Ben & Jo", "Carla"];
  const { view } = await makeGroup({ players: names.map((n) => ({ name: n })), apart: [] });
  assert.deepEqual(view.players.map((p) => p.name), names);
});

test("secret pages are not cached, indexed or leaked through Referer", async () => {
  const { adminToken } = await makeGroup();
  for (const path of ["/g/" + adminToken, "/r/" + "x".repeat(22), "/api/groups/" + adminToken]) {
    const res = await call("GET", path);
    assert.match(res.headers.get("cache-control"), /no-store/, path);
    assert.match(res.headers.get("x-robots-tag"), /noindex/, path);
    assert.equal(res.headers.get("referrer-policy"), "no-referrer", path);
  }
});
