// Reveal page. The page itself holds no match: the match is fetched only when the person taps the button,
// so chat apps that preview links (and anyone who just glances at the URL) learn nothing.
(function () {
  "use strict";
  var h = MM.h, $ = MM.$;
  var stage = $("#stage");
  var token = location.pathname.split("/")[2] || "";

  function bad() {
    stage.replaceChildren(h("div", { class: "reveal-in" },
      h("div", { class: "pair" }, Pets.el(4, "")),
      h("h2", {}, "This link does not work"),
      h("p", { class: "sub" }, "It may be mistyped, or your organizer drew again. Ask them to send your new link.")));
  }

  function cover(hello) {
    var btn = h("button", { class: "btn primary big", type: "button", id: "open" }, "Open my match");
    stage.replaceChildren(h("div", { class: "reveal-in" },
      h("div", { class: "pair" }, Pets.el(Pets.forName(hello.giver), ""), MM.gift()),
      h("p", { class: "group" }, hello.group),
      h("h2", {}, "Hi, " + hello.giver + "!"),
      h("p", { class: "sub" }, "Your secret match is wrapped up and waiting. Make sure nobody else is looking."),
      btn));
    btn.focus();
    btn.addEventListener("click", function () {
      btn.disabled = true;
      MM.api("GET", "/api/reveal/" + encodeURIComponent(token)).then(show).catch(function () {
        btn.disabled = false;
        btn.after(h("p", { class: "error", role: "alert" }, "Could not open your match. Check your connection and try again."));
      });
    });
  }

  function show(o) {
    var facts = [];
    if (o.budget) facts.push(h("li", {}, "Budget " + o.budget));
    if (o.date) facts.push(h("li", {}, MM.fmtDate(o.date)));
    stage.replaceChildren(h("div", { class: "reveal-in" }, MM.burst(),
      h("p", { class: "group" }, o.group),
      h("div", { class: "pair" }, Pets.el(Pets.forName(o.receiver), "xl pop")),
      h("p", { class: "eyebrow" }, o.giver + ", you are the secret Monito/Monita of"),
      h("h2", { class: "target pop", id: "target" }, o.receiver),
      o.hint ? h("p", { class: "likes" }, "Good to know: " + o.hint) : null,
      facts.length ? h("ul", { class: "facts" }, facts) : null,
      h("p", { class: "shh" }, "Keep it secret until the exchange. You can reopen this link any time."),
      h("button", { class: "btn small", type: "button", id: "to-chat", onclick: function () {
        var box = $("#chat"); box.scrollIntoView(); var t = $("#chat-text"); if (t) t.focus({ preventScroll: true });
      } }, "Open the secret chat")));
    // The chat only starts after the match is open: opening it is what unlocks the giftee side.
    Chat.mount($("#chat"), token, { giftee: o.receiver });
  }

  MM.api("GET", "/api/reveal/" + encodeURIComponent(token) + "/hello").then(cover).catch(bad);
})();
