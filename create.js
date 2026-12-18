(function () {
  "use strict";
  var h = MM.h, $ = MM.$;
  $("#hero").replaceWith(MM.hero([h("em", {}, "Monito Monita"), " Draw"],
    "Draw secret gift partners for your barkada, family or office. Everyone gets a pet pal and a private link that shows only their own match."));

  $(".panel").before(MM.parade());

  var STORE = "monito-monita.draft.v1";
  var uid = 1;
  var SAMPLE = [
    ["Ana", "likes coffee and plants"], ["Ben", "basketball, anything Lakers"], ["Carla", "loves milk tea and stickers"],
    ["Dodong", "gamer, loves snacks"], ["Ella", "K-drama and skincare"], ["Migs", "hot sauce collector"],
  ];
  var S = { group: "Office Monito Monita", budget: "₱300", date: "2026-12-23", allowSwap: false, players: [], apart: [], example: true };

  function newPlayer(name, hint) { return { id: uid++, name: name || "", hint: hint || "" }; }

  // The draft (names and rules, never a draw) is kept in this browser so a refresh does not lose it.
  function load() {
    try {
      var p = JSON.parse(localStorage.getItem(STORE) || "null");
      if (!p || !Array.isArray(p.players) || !p.players.length || p.players.length > 60) return false;
      ["group", "budget", "date"].forEach(function (k) { if (typeof p[k] === "string") S[k] = p[k]; });
      S.allowSwap = !!p.allowSwap; S.example = !!p.example;
      S.players = p.players.filter(function (x) { return x && typeof x.id === "number" && typeof x.name === "string" && typeof x.hint === "string"; });
      S.apart = Array.isArray(p.apart) ? p.apart.filter(function (x) { return Array.isArray(x) && x.length === 2; }) : [];
      return S.players.length > 0;
    } catch (e) { return false; }
  }
  var timer = null;
  function save() {
    clearTimeout(timer);
    timer = setTimeout(function () { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {} }, 150);
  }

  function nameOf(id) {
    var p = S.players.filter(function (x) { return x.id === id; })[0];
    return p ? p.name.trim() : "";
  }
  function updateCount() {
    var n = S.players.filter(function (p) { return p.name.trim(); }).length;
    $("#count").textContent = n + (n === 1 ? " person" : " people");
  }
  function noExample() { S.example = false; $("#example-note").hidden = true; }

  // Each person gets a pet. It follows their name, so Ana is the same cat on every page.
  function petFor(p, i) { return p.name.trim() ? Pets.forName(p.name) : i % Pets.count; }

  function renderPlayers() {
    var ul = $("#players"); ul.replaceChildren();
    S.players.forEach(function (p, i) {
      var av = Pets.el(petFor(p, i), "sm");
      var name = h("input", { type: "text", class: "in-name", id: "pn-" + p.id, placeholder: "Name", "aria-label": "Name of person " + (i + 1),
        maxlength: "30", autocomplete: "off", value: p.name,
        oninput: function (e) { p.name = e.target.value; noExample(); updateCount(); save(); },
        onchange: function () { var nv = Pets.el(petFor(p, i), "sm"); av.replaceWith(nv); av = nv; renderApart(); } });
      var hint = h("input", { type: "text", class: "in-hint", id: "ph-" + p.id, placeholder: "Likes (optional)", "aria-label": "Note about person " + (i + 1),
        maxlength: "60", autocomplete: "off", value: p.hint,
        oninput: function (e) { p.hint = e.target.value; noExample(); save(); },
        onkeydown: function (e) { if (e.key === "Enter" && i === S.players.length - 1) { e.preventDefault(); addPlayer(); } } });
      var rm = h("button", { type: "button", class: "x", "aria-label": "Remove person " + (i + 1), onclick: function () { removePlayer(p.id); } }, "×");
      ul.append(h("li", { class: "player" }, av, name, hint, rm));
    });
    updateCount();
  }
  function addPlayer() {
    var p = newPlayer(); S.players.push(p); renderPlayers(); renderApart(); save();
    var el = $("#pn-" + p.id); if (el) el.focus();
  }
  function removePlayer(id) {
    S.players = S.players.filter(function (p) { return p.id !== id; });
    S.apart = S.apart.filter(function (pr) { return pr[0] !== id && pr[1] !== id; });
    renderPlayers(); renderApart(); save();
  }
  function renderApart() {
    var named = S.players.filter(function (p) { return p.name.trim(); });
    ["#apart-a", "#apart-b"].forEach(function (sel) {
      var el = $(sel), prev = el.value;
      el.replaceChildren(h("option", { value: "" }, "Choose..."));
      named.forEach(function (p) { el.append(h("option", { value: String(p.id) }, p.name.trim())); });
      if (prev && named.some(function (p) { return String(p.id) === prev; })) el.value = prev;
    });
    S.apart = S.apart.filter(function (pr) { return nameOf(pr[0]) && nameOf(pr[1]); });
    var ul = $("#apart-list"); ul.replaceChildren();
    S.apart.forEach(function (pr, i) {
      var label = nameOf(pr[0]) + " and " + nameOf(pr[1]);
      ul.append(h("li", { class: "chip" }, label,
        h("button", { type: "button", "aria-label": "Remove rule: " + label, onclick: function () { S.apart.splice(i, 1); renderApart(); save(); } }, "×")));
    });
  }

  function validate() {
    var named = S.players.map(function (p) { return { id: p.id, name: p.name.trim(), hint: p.hint.trim() }; })
      .filter(function (p) { return p.name; });
    if (named.length < 3) return { error: "Add at least 3 names to draw." };
    var seen = {};
    for (var i = 0; i < named.length; i++) {
      var k = named[i].name.toLowerCase();
      if (seen[k]) return { error: "Two people are named " + named[i].name + ". Give each person a different name, like " + named[i].name + " S. and " + named[i].name + " R." };
      seen[k] = true;
    }
    return { players: named };
  }

  function submit() {
    var err = $("#error"), btn = $("#draw");
    err.textContent = "";
    var v = validate();
    if (v.error) { err.textContent = v.error; return; }
    var idx = {};
    v.players.forEach(function (p, i) { idx[p.id] = i; });
    var apart = S.apart.filter(function (pr) { return idx[pr[0]] != null && idx[pr[1]] != null; })
      .map(function (pr) { return [idx[pr[0]], idx[pr[1]]]; });
    btn.disabled = true;
    MM.api("POST", "/api/groups", {
      name: S.group, budget: S.budget, date: S.date, allowSwap: S.allowSwap,
      players: v.players.map(function (p) { return { name: p.name, hint: p.hint }; }), apart: apart,
    }).then(function (d) {
      location.assign("/g/" + d.adminToken);
    }).catch(function (e) {
      err.textContent = e.status ? e.message : "Could not reach the server. Is it running?";
      btn.disabled = false;
    });
  }

  [["#group", "group"], ["#budget", "budget"], ["#date", "date"]].forEach(function (pair) {
    $(pair[0]).addEventListener("input", function (e) { S[pair[1]] = e.target.value; save(); });
  });
  $("#swap").addEventListener("change", function (e) { S.allowSwap = e.target.checked; save(); });
  $("#add").addEventListener("click", addPlayer);
  $("#clear").addEventListener("click", function () {
    S.players = [newPlayer(), newPlayer(), newPlayer()]; S.apart = []; noExample();
    renderPlayers(); renderApart(); save(); $("#pn-" + S.players[0].id).focus();
  });
  $("#apart-add").addEventListener("click", function () {
    var a = parseInt($("#apart-a").value, 10), b = parseInt($("#apart-b").value, 10);
    if (!a || !b || a === b) return;
    var dup = S.apart.some(function (pr) { return (pr[0] === a && pr[1] === b) || (pr[0] === b && pr[1] === a); });
    if (!dup) { S.apart.push([a, b]); renderApart(); save(); }
  });
  $("#draw").addEventListener("click", submit);

  if (load()) uid = S.players.reduce(function (m, p) { return Math.max(m, p.id); }, 0) + 1;
  else { S.players = SAMPLE.map(function (s) { return newPlayer(s[0], s[1]); }); S.example = true; }
  $("#group").value = S.group; $("#budget").value = S.budget; $("#date").value = S.date; $("#swap").checked = S.allowSwap;
  $("#example-note").hidden = !S.example;
  renderPlayers(); renderApart();
})();
