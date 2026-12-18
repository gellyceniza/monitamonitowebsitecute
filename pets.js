// Twelve hand-drawn cats and dogs with Christmas accessories, as inline SVG.
// Everything here is a fixed string, never built from user input.
(function () {
  "use strict";
  var OUT = "#3A2630", PINK = "#FF7C9A", GOLD = "#FFC84A", RED = "#E5384F", GREEN = "#2E8B63";

  function line(w) { return ' stroke="' + OUT + '" stroke-width="' + w + '" stroke-linejoin="round" stroke-linecap="round"'; }

  function eye(cx, cy, rx, ry) {
    return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + OUT + '"/>' +
      '<circle cx="' + (cx + 1.8) + '" cy="' + (cy - 2.4) + '" r="1.9" fill="#fff"/>';
  }

  function cat(o) {
    var s = "";
    s += '<polygon points="16,46 19,12 47,28" fill="' + o.fur + '"' + line(3) + "/>";
    s += '<polygon points="84,46 81,12 53,28" fill="' + o.fur + '"' + line(3) + "/>";
    s += '<polygon points="24,38 25,21 38,30" fill="' + o.inner + '"/>';
    s += '<polygon points="76,38 75,21 62,30" fill="' + o.inner + '"/>';
    s += '<ellipse cx="50" cy="60" rx="37" ry="30" fill="' + o.fur + '"' + line(3) + "/>";
    if (o.stripe) {
      s += '<path d="M50 32 v8 M40 34 l2.5 7 M60 34 l-2.5 7 M16 58 l8 1 M16 65 l8 -1 M84 58 l-8 1 M84 65 l-8 -1" fill="none" stroke="' + o.stripe + '" stroke-width="3.4" stroke-linecap="round"/>';
    }
    s += '<ellipse cx="50" cy="73" rx="15" ry="10" fill="#FFF8EE"/>';
    s += eye(34, 58, 4.6, 6.2) + eye(66, 58, 4.6, 6.2);
    s += '<ellipse cx="23" cy="70" rx="6" ry="4" fill="#FF8FA8" opacity=".5"/><ellipse cx="77" cy="70" rx="6" ry="4" fill="#FF8FA8" opacity=".5"/>';
    s += '<path d="M45.5 66 h9 l-4.5 5 z" fill="' + PINK + '"' + line(1.6) + "/>";
    s += '<path d="M50 71 v2.5 M50 73.5 q-4.5 4 -9 .5 M50 73.5 q4.5 4 9 .5" fill="none" stroke="' + OUT + '" stroke-width="2.4" stroke-linecap="round"/>';
    s += '<path d="M12 64 l-8 -2 M12 70 l-8 2 M88 64 l8 -2 M88 70 l8 2" fill="none" stroke="' + OUT + '" stroke-width="2" stroke-linecap="round"/>';
    return s;
  }

  function dog(o) {
    var s = "";
    s += '<ellipse cx="17" cy="56" rx="12" ry="24" transform="rotate(12 17 56)" fill="' + o.ear + '"' + line(3) + "/>";
    s += '<ellipse cx="83" cy="56" rx="12" ry="24" transform="rotate(-12 83 56)" fill="' + o.ear + '"' + line(3) + "/>";
    s += '<ellipse cx="50" cy="58" rx="33" ry="31" fill="' + o.fur + '"' + line(3) + "/>";
    if (o.patch) s += '<ellipse cx="33" cy="49" rx="9" ry="10" fill="' + o.patch + '"/>';
    if (o.spots) s += '<circle cx="62" cy="38" r="4" fill="' + OUT + '"/><circle cx="72" cy="52" r="3.2" fill="' + OUT + '"/><circle cx="44" cy="35" r="2.6" fill="' + OUT + '"/>';
    s += '<ellipse cx="50" cy="71" rx="17" ry="13" fill="' + o.muzzle + '"/>';
    s += eye(36, 54, 4.8, 5.4) + eye(64, 54, 4.8, 5.4);
    s += '<ellipse cx="26" cy="68" rx="6" ry="4" fill="#FF8FA8" opacity=".5"/><ellipse cx="74" cy="68" rx="6" ry="4" fill="#FF8FA8" opacity=".5"/>';
    s += '<ellipse cx="50" cy="64" rx="7" ry="5" fill="' + OUT + '"/><ellipse cx="47.5" cy="62.4" rx="2.2" ry="1.2" fill="#fff" opacity=".65"/>';
    s += '<path d="M50 69 v4 M50 73 q-6 5 -12 0 M50 73 q6 5 12 0" fill="none" stroke="' + OUT + '" stroke-width="2.4" stroke-linecap="round"/>';
    s += '<path d="M44.5 76 q5.5 13 11 0 z" fill="' + PINK + '"' + line(2) + "/>";
    return s;
  }

  var ACC = {
    santa: function (dy) {
      return '<g transform="translate(0 ' + dy + ') rotate(-8 50 26)">' +
        '<path d="M27 22 Q30 -6 62 -2 Q60 10 73 22 Z" fill="' + RED + '"' + line(3) + "/>" +
        '<rect x="22" y="19" width="56" height="13" rx="6.5" fill="#fff"' + line(3) + "/>" +
        '<circle cx="63" cy="-2" r="7.5" fill="#fff"' + line(3) + "/></g>";
    },
    antlers: function () {
      var l = "M38 31 Q31 17 35 5 M34.5 17 Q25 16 21 7 M36 10 Q41 9 43 3";
      var r = "M62 31 Q69 17 65 5 M65.5 17 Q75 16 79 7 M64 10 Q59 9 57 3";
      return '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="' + l + " " + r + '" stroke="' + OUT + '" stroke-width="9"/>' +
        '<path d="' + l + " " + r + '" stroke="#A5693B" stroke-width="5"/></g>';
    },
    scarfRed: function () { return scarf(RED); },
    scarfGreen: function () { return scarf(GREEN); },
    bow: function (dy) {
      return '<g transform="translate(26 ' + (33 + dy) + ') rotate(-14)">' +
        '<path d="M0 0 l-13 -8 v16 z M0 0 l13 -8 v16 z" fill="' + PINK + '"' + line(2.5) + "/>" +
        '<circle r="4.2" fill="' + GOLD + '"' + line(2.5) + "/></g>";
    },
    bell: function () {
      return '<path d="M27 83 Q50 98 73 83" fill="none" stroke="' + OUT + '" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M27 83 Q50 98 73 83" fill="none" stroke="' + RED + '" stroke-width="5" stroke-linecap="round"/>' +
        '<circle cx="50" cy="95" r="6.5" fill="' + GOLD + '"' + line(2.5) + "/>" +
        '<path d="M46.5 95.5 h7" stroke="' + OUT + '" stroke-width="2" stroke-linecap="round"/>';
    },
  };
  function scarf(c) {
    return '<path d="M24 80 Q50 98 76 80 L78 91 Q50 109 22 91 Z" fill="' + c + '"' + line(3) + "/>" +
      '<path d="M36 89 l-1 8 M50 94 v8 M64 89 l1 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/>' +
      '<path d="M62 97 l13 3 l-4 12 l-13 -3 z" fill="' + c + '"' + line(3) + "/>";
  }

  // [kind, look, accessories, avatar background]
  var PETS = [
    ["cat", { fur: "#F5A65B", inner: "#FFC9D3", stripe: "#D9772B" }, ["santa4"], "#FFE3E8"],
    ["dog", { fur: "#D9A066", ear: "#A5693B", muzzle: "#FFEBD0" }, ["antlers"], "#DDF1E4"],
    ["cat", { fur: "#A9B4C2", inner: "#FFC9D3", stripe: "#7C8797" }, ["scarfGreen"], "#FFF0C8"],
    ["dog", { fur: "#F3D9A4", ear: "#D9A25E", muzzle: "#FFF6E3" }, ["santa0"], "#E0E9FF"],
    ["cat", { fur: "#FFFFFF", inner: "#FFC9D3" }, ["bow4", "bell"], "#F1E0FF"],
    ["dog", { fur: "#FFFFFF", ear: "#3A2630", muzzle: "#F7F1EA", patch: "#3A2630", spots: true }, ["santa0"], "#FFE9D2"],
    ["cat", { fur: "#FFE3B3", inner: "#FFC9D3", stripe: "#E8B66B" }, ["scarfRed"], "#DDF1E4"],
    ["dog", { fur: "#C9B8A6", ear: "#6B5A4D", muzzle: "#EBDFD0" }, ["bow0", "bell"], "#FFE3E8"],
    ["cat", { fur: "#C98E5E", inner: "#FFC9D3", stripe: "#8F5B33" }, ["santa4"], "#FFF0C8"],
    ["dog", { fur: "#C77B4A", ear: "#8D4E2A", muzzle: "#FFE6C9" }, ["scarfRed"], "#E0E9FF"],
    ["cat", { fur: "#BCD4F2", inner: "#FFC9D3", stripe: "#8DB0DB" }, ["santa4"], "#FFE3E8"],
    ["dog", { fur: "#D3D8DE", ear: "#8E98A5", muzzle: "#FFFFFF" }, ["antlers", "bell"], "#F1E0FF"],
  ];

  function svgFor(i) {
    var p = PETS[((i % PETS.length) + PETS.length) % PETS.length];
    var body = p[0] === "cat" ? cat(p[1]) : dog(p[1]);
    var front = p[2].map(function (a) {
      var m = a.match(/^([a-zA-Z]+?)(\d+)?$/), fn = ACC[m[1]], n = m[2] ? parseInt(m[2], 10) : 0;
      return fn(n);
    }).join("");
    return '<svg viewBox="0 -6 100 118" aria-hidden="true" focusable="false">' + body + front + "</svg>";
  }

  function forName(name) {
    var s = String(name || "").trim().toLowerCase(), h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h % PETS.length;
  }

  function el(i, cls) {
    var span = document.createElement("span");
    span.className = "avatar" + (cls ? " " + cls : "");
    span.innerHTML = svgFor(i); // fixed markup from this file only
    span.style.setProperty("--av-bg", PETS[((i % PETS.length) + PETS.length) % PETS.length][3]);
    return span;
  }

  window.Pets = { count: PETS.length, svg: svgFor, forName: forName, el: el };
})();
