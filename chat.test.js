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
  fetch(base + path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (method, path, body) => { const r = await call(method, path, body); return { status: r.status, body: r.status === 204 ? null : await r.json() }; };

const NAMES = ["Ana", "Ben", "Carla", "Dodong", "Ella", "Migs"];
async function makeGroup() {
  const res = await call("POST", "/api/groups", {
    name: "Office", budget: "300", date: "2026-12-23", allowSwap: false,
    players: NAMES.map((n) => ({ name: n })), apart: [],
  });
  assert.equal(res.status, 201);
  const { adminToken } = await res.json();
  const view = await (await call("GET", "/api/groups/" + adminToken)).json();
  return { adminToken, view };
}

// Opens every match (as each person would) and works out who drew whom, so tests can pick a real pair.
async function setup() {
  const { adminToken, view } = await makeGroup();
  const tok = {}, drew = {};
  for (const p of view.players) {
    tok[p.name] = p.token;
    const r = await (await call("GET", "/api/reveal/" + p.token)).json();
    drew[r.giver] = r.receiver;
  }
  const G = NAMES[0], R = drew[G];                 // G is R's secret Monito/Monita
  const X = NAMES.find((n) => n !== G && n !== R); // a bystander
  return { adminToken, tok, drew, G, R, X };
}

const say = (token, who, text) => json("POST", `/api/chat/${token}/${who}`, { text });
const read = (token, who, after) => json("GET", `/api/chat/${token}/${who}` + (after ? "?after=" + after : ""));

test("a Monito must open their match before chatting; the giftee side is open from the start", async () => {
  const { view } = await makeGroup(); // nobody has opened anything yet
  const t = view.players[0].token;
  const sum = await json("GET", "/api/chat/" + t);
  assert.equal(sum.status, 200);
  assert.deepEqual(sum.body, { giftee: { open: false, unread: 0 }, monito: { open: true, unread: 0 } });
  assert.equal((await read(t, "giftee")).status, 403);
  assert.equal((await say(t, "giftee", "hi")).status, 403);
  assert.equal((await read(t, "monito")).status, 200);
  await call("GET", "/api/reveal/" + t); // now they open it
  assert.equal((await read(t, "giftee")).status, 200);
});

test("a conversation works both ways and no response ever contains a name or a token", async () => {
  const { tok, G, R } = await setup();
  const seen = [];
  const note = (r) => { seen.push(JSON.stringify(r.body)); return r; };

  assert.equal(note(await say(tok[G], "giftee", "Hello! What size do you wear?")).status, 201);
  const atR = note(await read(tok[R], "monito"));
  assert.equal(atR.body.messages.length, 1);
  assert.equal(atR.body.messages[0].mine, false);
  assert.equal(atR.body.messages[0].text, "Hello! What size do you wear?");

  assert.equal(note(await say(tok[R], "monito", "Medium, thank you!")).status, 201);
  const atG = note(await read(tok[G], "giftee"));
  assert.deepEqual(atG.body.messages.map((m) => [m.mine, m.text]), [[true, "Hello! What size do you wear?"], [false, "Medium, thank you!"]]);
  assert.deepEqual(note(await json("GET", "/api/chat/" + tok[R])).body.monito, { open: true, unread: 0 });

  for (const m of [...atR.body.messages, ...atG.body.messages]) assert.deepEqual(Object.keys(m).sort(), ["at", "id", "mine", "text"]);
  const all = seen.join("\n");
  for (const n of NAMES) assert.ok(!all.includes(n), "a response contained the name " + n);
  for (const t of Object.values(tok)) assert.ok(!all.includes(t), "a response contained a token");
});

test("other people cannot see a conversation", async () => {
  const { tok, G, R, X } = await setup();
  await say(tok[G], "giftee", "secret question");
  await say(tok[R], "monito", "secret answer");
  for (const who of ["giftee", "monito"]) assert.deepEqual((await read(tok[X], who)).body.messages, [], who);
  assert.deepEqual((await json("GET", "/api/chat/" + tok[X])).body, { giftee: { open: true, unread: 0 }, monito: { open: true, unread: 0 } });
});

test("unread counts go up for the other side and reset when they read; ?after returns only newer messages", async () => {
  const { tok, G, R } = await setup();
  const first = await say(tok[G], "giftee", "one");
  await say(tok[G], "giftee", "two");
  assert.equal((await json("GET", "/api/chat/" + tok[R])).body.monito.unread, 2);
  assert.equal((await json("GET", "/api/chat/" + tok[G])).body.giftee.unread, 0, "your own messages are never unread");
  const newer = await read(tok[R], "monito", first.body.message.id);
  assert.deepEqual(newer.body.messages.map((m) => m.text), ["two"]);
  assert.equal((await json("GET", "/api/chat/" + tok[R])).body.monito.unread, 0);
  assert.equal((await read(tok[R], "monito", "abc")).body.messages.length, 2, "a bad ?after is ignored");
});

test("messages are validated and cleaned", async () => {
  const { tok, G } = await setup();
  for (const bad of ["", "   \n  ", 42, null, { a: 1 }, "x".repeat(501)]) {
    assert.equal((await say(tok[G], "giftee", bad)).status, 400, JSON.stringify(bad).slice(0, 30));
  }
  assert.equal((await json("POST", `/api/chat/${tok[G]}/giftee`)).status, 400, "no body");
  assert.equal((await say(tok[G], "giftee", "y".repeat(500))).status, 201);
  const ok = await say(tok[G], "giftee", "line one\r\n\r\n\r\n\r\nline\u0000 two\u0007");
  assert.equal(ok.body.message.text, "line one\n\nline two");
  assert.equal((await say(tok[G], "nobody", "hi")).status, 404);
  assert.equal((await read(tok[G], "nobody")).status, 404);
  assert.equal((await say("nope", "giftee", "hi")).status, 404);
  assert.equal((await read("a".repeat(22), "monito")).status, 404);
  assert.equal((await json("GET", "/api/chat/nope")).status, 404);
});

test("text is stored and returned as plain text", async () => {
  const { tok, G, R } = await setup();
  const html = '<img src=x onerror="alert(1)"> & <b>hi</b>';
  await say(tok[G], "giftee", html);
  assert.equal((await read(tok[R], "monito")).body.messages[0].text, html);
});

test("drawing again removes every conversation and the old links stop working", async () => {
  const { adminToken, tok, G, R } = await setup();
  await say(tok[G], "giftee", "before the redraw");
  const fresh = await (await call("POST", `/api/groups/${adminToken}/redraw`)).json();
  assert.equal((await read(tok[R], "monito")).status, 404);
  assert.equal((await say(tok[G], "giftee", "late")).status, 404);
  for (const p of fresh.players) {
    await call("GET", "/api/reveal/" + p.token);
    for (const who of ["giftee", "monito"]) assert.deepEqual((await read(p.token, who)).body.messages, [], p.name + " " + who);
  }
});

test("the organizer view has no chat in it, and deleting the group removes the chat", async () => {
  const { adminToken, tok, G, R } = await setup();
  await say(tok[G], "giftee", "private words");
  const text = await (await call("GET", "/api/groups/" + adminToken)).text();
  assert.ok(!text.includes("private words"));
  assert.deepEqual(Object.keys(JSON.parse(text).players[0]).sort(), ["name", "seen", "token"]);
  assert.equal((await call("DELETE", "/api/groups/" + adminToken)).status, 204);
  assert.equal((await read(tok[R], "monito")).status, 404);
});

test("sending is rate limited per person", async () => {
  const { tok, G } = await setup();
  const codes = [];
  for (let i = 0; i < 24; i++) codes.push((await say(tok[G], "giftee", "msg " + i)).status);
  assert.equal(codes.filter((c) => c === 201).length, 20);
  assert.equal(codes[23], 429);
});
