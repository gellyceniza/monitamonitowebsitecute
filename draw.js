// The draw itself. Pure function, no I/O, so it is easy to test.
const crypto = require("crypto");

// Returns an array where perm[i] is the index of the person that person i draws,
// or null when the rules leave no valid draw.
//   n          number of people
//   blocked    object with keys like "2|5" meaning person 2 may not draw person 5
//   allowSwap  whether two people may draw each other
function drawPermutation(n, blocked, allowSwap) {
  const perm = new Array(n);
  for (let attempt = 0; attempt < 50000; attempt++) {
    for (let i = 0; i < n; i++) perm[i] = i;
    // Fisher-Yates shuffle with a cryptographically secure random source.
    for (let j = n - 1; j > 0; j--) {
      const k = crypto.randomInt(j + 1);
      [perm[j], perm[k]] = [perm[k], perm[j]];
    }
    let ok = true;
    for (let x = 0; x < n && ok; x++) {
      const y = perm[x];
      if (y === x || blocked[`${x}|${y}`]) ok = false;
      else if (!allowSwap && perm[y] === x) ok = false;
    }
    if (ok) return perm.slice();
  }
  return null;
}

module.exports = { drawPermutation };
