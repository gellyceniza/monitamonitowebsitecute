// Organizer page. It lists a private link per person and who has opened theirs.
// The server never sends who drew whom to this page, so the organizer can play too.
(function () {
  "use strict";
  var h = MM.h, $ = MM.$;
  var app = $("#app");
  var id = location.pathname.split("/")[2] || "";
  var data = null, signature = "";

  function linkFor(p) { return location.origin + "/r/" + p.token; }
  function messageFor(p) {
    var lines = [data.name, "Hi " + p.name + "! Your Monito Monita draw is ready. It is a secret, so please do not forward this link.", "",
      "Open your match: " + linkFor(p), ""];
    var facts = [];
    if (data.budget) facts.push("Budget: " + data.budget);
    if (data.date) facts.push("Exchange: " + MM.fmtDate(data.date));
    if (facts.length) lines.push(facts.join(" · "));
    return lines.join("\n");
  }
  function statusText(p) { return p.seen ? "Opened their match" : "Not opened yet"; }

  function showFallback(text, who) {
    var box = $("#fallback"); box.hidden = false;
    $("#fallback-label").textContent = "Select and copy this for " + who;
    var ta = $("#fallback-text"); ta.value = text; ta.focus(); ta.select();
  }
  function copyFor(p, text, kind) {
    MM.copyText(text).then(function (ok) {
      if (!ok) { showFallback(text, p.name); return; }
      $("#fallback").hidden = true;
      var el = $('[data-copied="' + p.token + '"]'); if (el) el.textContent = kind + " copied";
    });
  }

  function confirmArea(label, warning, action, hostId) {
    var host = h("div", { class: "confirm", id: hostId });
    var asking = false;
    function draw() {
      host.replaceChildren();
      if (!asking) host.append(h("button", { class: "btn quiet", type: "button", onclick: function () { asking = true; draw(); } }, label));
      else host.append(h("span", {}, warning),
        h("button", { class: "btn primary", type: "button", onclick: function () { asking = false; draw(); action(); } }, "Yes, " + label.toLowerCase()),
        h("button", { class: "btn", type: "button", onclick: function () { asking = false; draw(); } }, "Cancel"));
    }
    draw();
    return host;
  }

  function notFound() {
    app.replaceChildren(MM.hero([h("em", {}, "Monito Monita"), " Draw"]),
      h("div", { class: "panel" }, h("h2", {}, "We can't find this group"),
        h("p", { class: "note" }, "The link may be mistyped, or the group was deleted. Groups are also removed automatically after 60 days."),
        h("div", { class: "row-actions" }, h("a", { class: "btn primary", href: "/" }, "Start a new draw"))),
      MM.paws());
  }

  function render() {
    signature = data.players.map(function (p) { return p.token; }).join(",");
    var facts = [];
    if (data.budget) facts.push(h("li", {}, "Budget " + data.budget));
    if (data.date) facts.push(h("li", {}, MM.fmtDate(data.date)));
    facts.push(h("li", {}, data.players.length + " people"));

    var list = h("ul", { class: "out" });
    data.players.forEach(function (p) {
      list.append(h("li", {},
        Pets.el(Pets.forName(p.name), "sm"),
        h("div", { class: "who" }, h("b", {}, p.name),
          h("span", { "data-token": p.token, class: p.seen ? "opened" : "" }, statusText(p)),
          " ", h("span", { "data-copied": p.token })),
        h("button", { class: "btn small", type: "button", onclick: function () { copyFor(p, messageFor(p), "Message"); } }, "Copy message"),
        h("button", { class: "btn small", type: "button", onclick: function () { copyFor(p, linkFor(p), "Link"); } }, "Copy link")));
    });

    var fallback = h("div", { class: "fallback", id: "fallback", hidden: true },
      h("label", { for: "fallback-text", id: "fallback-label" }, "Select and copy"),
      h("textarea", { id: "fallback-text", readonly: true }));

    var redrawMsg = h("p", { class: "error", id: "redraw-error", role: "alert" });
    app.replaceChildren(
      MM.hero([h("em", {}, data.name)], "The draw is done. Send each person their own private link."),
      MM.parade(),
      h("div", { class: "panel" },
        h("h2", {}, "Send each person their link"),
        h("ul", { class: "facts" }, facts),
        h("p", { class: "callout" }, "This page never shows who drew whom, so you can play too. Open your own link like everyone else."),
        list, fallback),
      h("div", { class: "panel" },
        h("h2", {}, "Manage"),
        h("p", { class: "note" }, "Keep this page's address. It is your control panel, and anyone who has it can redraw or delete the group (they still cannot see matches)."),
        confirmArea("Draw again", "This replaces every match, clears all secret chats, and the links already sent stop working.", redraw, "redraw-area"),
        redrawMsg,
        confirmArea("Delete this group", "This removes the group and all links for good.", remove, "delete-area")),
      h("p", { class: "foot" }, "Reveal links open a page that shows one match. Link previews in chat apps show no names, and a match only counts as opened after the person taps the button."),
      MM.paws());
  }

  // Update the "opened" labels in place so polling never steals focus from a button.
  function updateStatuses() {
    data.players.forEach(function (p) {
      var el = $('[data-token="' + p.token + '"]');
      if (el) { el.textContent = statusText(p); el.className = p.seen ? "opened" : ""; }
    });
  }

  function apply(d) {
    var newSig = d.players.map(function (p) { return p.token; }).join(",");
    data = d;
    if (newSig !== signature) render(); else updateStatuses();
  }

  function redraw() {
    MM.api("POST", "/api/groups/" + id + "/redraw").then(apply)
      .catch(function (e) { var el = $("#redraw-error"); if (el) el.textContent = e.message; });
  }
  function remove() {
    MM.api("DELETE", "/api/groups/" + id).then(function () { location.assign("/"); })
      .catch(function (e) { var el = $("#redraw-error"); if (el) el.textContent = e.message; });
  }

  function poll() {
    MM.api("GET", "/api/groups/" + id).then(apply).catch(function (e) { if (e.status === 404) { clearInterval(tick); notFound(); } });
  }
  var tick = null;
  MM.api("GET", "/api/groups/" + id).then(function (d) {
    data = d; render();
    tick = setInterval(poll, 15000);
  }).catch(function (e) {
    if (e.status === 404) notFound();
    else app.replaceChildren(h("div", { class: "panel" }, h("h2", {}, "Could not load this group"), h("p", { class: "note" }, e.message)));
  });
})();
