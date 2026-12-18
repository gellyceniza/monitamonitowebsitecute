const test = require("node:test");
const assert = require("node:assert");
const { drawPermutation } = require("./draw");

function checkValid(perm, n, blocked, allowSwap) {
  assert.equal(perm.length, n);
  assert.equal(new Set(perm).size, n, "everyone is drawn exactly once");
  perm.forEach((y, x) => {
    assert.notEqual(y, x, "nobody draws themselves");
    assert.ok(!blocked[`${x}|${y}`], `blocked pair ${x}->${y}`);
    if (!allowSwap) assert.notEqual(perm[y], x, `swap ${x}<->${y}`);
  });
}

test("always returns a valid draw (300 runs, sizes 3 to 12)", () => {
  for (let run = 0; run < 300; run++) {
    const n = 3 + (run % 10);
    checkValid(drawPermutation(n, {}, false), n, {}, false);
  }
});

test("respects keep-apart rules in both directions", () => {
  const blocked = { "0|1": true, "1|0": true, "2|3": true, "3|2": true };
  for (let run = 0; run < 200; run++) checkValid(drawPermutation(6, blocked, false), 6, blocked, false);
});

test("allows swaps only when asked", () => {
  let sawSwap = false;
  for (let run = 0; run < 400 && !sawSwap; run++) {
    const p = drawPermutation(4, {}, true);
    checkValid(p, 4, {}, true);
    sawSwap = p.some((y, x) => p[y] === x);
  }
  assert.ok(sawSwap, "swaps appear when allowed");
});

test("returns null when the rules make a draw impossible", () => {
  const blocked = { "0|1": true, "1|0": true }; // with 3 people, 0 and 1 apart leaves no valid cycle
  assert.equal(drawPermutation(3, blocked, false), null);
});

test("the draw is not stuck on one answer", () => {
  const seen = new Set();
  for (let run = 0; run < 100; run++) seen.add(drawPermutation(6, {}, false).join(","));
  assert.ok(seen.size > 20, "got " + seen.size + " different draws");
});
