// Anonymous chat between a Monito/Monita and their giftee, shown on the reveal page.
// The server never sends a name for the other side, so neither person learns who is who.
// Everything is drawn with textContent (through MM.h), so message text can never become markup.
(function () {
  "use strict";
  var h = MM.h;
  var MAX = 500;
  var timer = null;

  var IDEAS = [
    "What is your favorite color?",
    "Any allergies or things you avoid?",
    "What size do you wear?",
    "Which snacks or drinks do you love?",
    "What is on your Christmas wish list?",
    "Is there anything you already have too many of?",
  ];

  function timeLabel(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + t;
  }

  function mount(host, token, opts) {
    if (timer) clearInterval(timer);
    var base = "/api/chat/" + encodeURIComponent(token);
    var giftee = opts.giftee;
    var current = "giftee";
    var state = { giftee: { msgs: [], last: 0, loaded: false }, monito: { msgs: [], last: 0, loaded: false } };
    var stopped = false;

    var EMPTY = {
      giftee: giftee + " will see your messages as coming from their secret Monito/Monita, never with your name. Say hi, or ask something!",
      monito: "Nothing yet. Your secret Monito/Monita may write to you here. You can write first, but you will not know who they are.",
    };

    // The giftee's avatar is fine to show: you already know who you drew.
    // The Monito's avatar must stay a mystery. A pet picked from their name would give them away.
    var TABS = {
      giftee: { title: giftee, sub: "Your giftee", avatar: function () { return Pets.el(Pets.forName(giftee), "sm"); } },
      monito: { title: "Your secret Monito/Monita", sub: "Anonymous", avatar: function () { return h("span", { class: "avatar sm mystery" }, MM.gift()); } },
    };

    var badges = {}, tabBtns = {};
    function tab(who) {
      var badge = h("span", { class: "badge", hidden: true });
      badges[who] = badge;
      var b = h("button", { class: "chat-tab", type: "button", "aria-pressed": who === current ? "true" : "false", onclick: function () { select(who); } },
        TABS[who].avatar(),
        h("span", { class: "tab-text" }, TABS[who].title, h("small", {}, TABS[who].sub)),
        badge);
      tabBtns[who] = b;
      return b;
    }

    var thread = h("div", { class: "thread", role: "log", "aria-live": "polite", "aria-label": "Messages", tabindex: "0" });
    var ideas = h("div", { class: "chat-ideas", "aria-label": "Question ideas" });
    IDEAS.forEach(function (q) {
      ideas.append(h("button", { type: "button", onclick: function () {
        var v = input.value ? input.value.replace(/\s+$/, "") + " " : "";
        if ((v + q).length <= MAX) input.value = v + q;
        input.focus();
      } }, q));
    });
    var input = h("textarea", { id: "chat-text", rows: "2", maxlength: String(MAX), placeholder: "Write a message", "aria-label": "Your message" });
    var sendBtn = h("button", { class: "btn primary", type: "button", id: "chat-send", onclick: send }, "Send");
    var err = h("p", { class: "error", id: "chat-error", role: "alert" });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });

    host.replaceChildren(h("section", { class: "panel chat", "aria-labelledby": "chat-title" },
      h("h2", { id: "chat-title" }, "Secret chat"),
      h("p", { class: "note" }, "Ask questions, drop hints or just say hi. Messages never show names, so nobody finds out who is who. Do not type your own name!"),
      h("div", { class: "chat-tabs" }, tab("giftee"), tab("monito")),
      thread, ideas,
      h("div", { class: "composer" }, input, sendBtn),
      err));

    function paint(forceScroll) {
      var s = state[current];
      var near = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80;
      thread.replaceChildren();
      if (!s.msgs.length) thread.append(h("p", { class: "empty" }, s.loaded ? EMPTY[current] : "Loading"));
      s.msgs.forEach(function (m) {
        thread.append(h("div", { class: "msg " + (m.mine ? "mine" : "theirs") },
          h("p", {}, m.text), h("time", { datetime: m.at }, timeLabel(m.at))));
      });
      if (forceScroll || near) thread.scrollTop = thread.scrollHeight;
    }

    function setBadge(who, n) { badges[who].hidden = !n; badges[who].textContent = n > 99 ? "99+" : String(n || ""); }

    function dead() {
      stopped = true; clearInterval(timer);
      input.disabled = true; sendBtn.disabled = true; ideas.hidden = true;
      err.textContent = "This link stopped working, so the chat is closed. Ask your organizer for your new link.";
    }

    function load(who, forceScroll) {
      var s = state[who];
      return MM.api("GET", base + "/" + who + "?after=" + s.last).then(function (r) {
        var fresh = r.messages.length > 0 || !s.loaded;
        r.messages.forEach(function (m) { s.msgs.push(m); s.last = m.id; });
        s.loaded = true;
        if (who === current && (fresh || forceScroll)) { setBadge(who, 0); paint(forceScroll); }
      }).catch(function (e) { if (e.status === 404) dead(); });
    }

    function summary() {
      return MM.api("GET", base).then(function (r) {
        ["giftee", "monito"].forEach(function (w) { setBadge(w, w === current ? 0 : r[w].unread); });
      }).catch(function (e) { if (e.status === 404) dead(); });
    }

    function select(who) {
      current = who;
      Object.keys(tabBtns).forEach(function (w) { tabBtns[w].setAttribute("aria-pressed", w === who ? "true" : "false"); });
      setBadge(who, 0);
      ideas.hidden = who !== "giftee";
      err.textContent = "";
      paint(true);
      load(who, true);
    }

    function send() {
      if (stopped) return;
      var text = input.value.trim();
      if (!text) { err.textContent = "Type a message first."; return; }
      err.textContent = ""; sendBtn.disabled = true;
      MM.api("POST", base + "/" + current, { text: text })
        .then(function () { input.value = ""; return load(current, true); })
        .catch(function (e) { err.textContent = e.status === 429 ? "You are sending too fast. Wait a moment." : e.message; })
        .then(function () { if (!stopped) { sendBtn.disabled = false; input.focus(); } });
    }

    var n = 0;
    function tick() {
      if (document.hidden || stopped) return;
      load(current, false);
      if (++n % 2 === 0) summary();
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { load(current, false); summary(); } });

    ideas.hidden = false;
    paint(true);
    load("giftee", true).then(summary);
    timer = setInterval(tick, 4000);
  }

  window.Chat = { mount: mount };
})();
