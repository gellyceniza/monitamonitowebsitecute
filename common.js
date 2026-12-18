// Shared helpers. No inline scripts or styles anywhere: the server sends a strict Content-Security-Policy.
(function () {
  function add(el, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { add(el, k); }); return; }
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  // Build elements with textContent only, so names typed by users can never become markup.
  function h(tag, attrs) {
    var el = document.createElement(tag), a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === false || v == null) return;
      if (k === "class") el.className = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, "");
      else el.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }

  var PAROL =
    '<svg class="parol" viewBox="0 0 200 260" aria-hidden="true" focusable="false">' +
    '<line x1="100" y1="0" x2="100" y2="22" stroke="var(--outline)" stroke-width="2"/>' +
    '<circle class="glow" cx="100" cy="100" r="92" fill="var(--gold)" opacity=".28"/>' +
    '<g class="tail"><polygon points="91,146 109,146 100,246" fill="var(--red)"/>' +
    '<polygon points="66,152 76,156 50,214" fill="var(--gold)"/><polygon points="134,152 124,156 150,214" fill="var(--gold)"/></g>' +
    '<polygon points="100,20 120,72.5 176.1,75.3 132.3,110.5 147,164.7 100,134 53,164.7 67.7,110.5 23.9,75.3 80,72.5" fill="var(--red)" stroke="var(--outline)" stroke-width="4" stroke-linejoin="round"/>' +
    '<polygon transform="translate(100 100) scale(.56) translate(-100 -100)" points="100,20 120,72.5 176.1,75.3 132.3,110.5 147,164.7 100,134 53,164.7 67.7,110.5 23.9,75.3 80,72.5" fill="var(--gold)" stroke="var(--outline)" stroke-width="5" stroke-linejoin="round"/>' +
    '<circle cx="100" cy="100" r="10" fill="#FFFFFF" stroke="var(--outline)" stroke-width="3.5"/></svg>';

  var GIFT =
    '<svg class="gift" viewBox="0 0 120 104" aria-hidden="true" focusable="false">' +
    '<rect x="14" y="46" width="92" height="52" rx="8" fill="#E5384F" stroke="#3A2630" stroke-width="3.5"/>' +
    '<rect x="8" y="32" width="104" height="22" rx="8" fill="#FF6B7E" stroke="#3A2630" stroke-width="3.5"/>' +
    '<rect x="52" y="32" width="16" height="66" fill="#FFC84A" stroke="#3A2630" stroke-width="3.5" stroke-linejoin="round"/>' +
    '<path d="M60 32 C40 6 18 16 34 32 Z" fill="#FFC84A" stroke="#3A2630" stroke-width="3.5" stroke-linejoin="round"/>' +
    '<path d="M60 32 C80 6 102 16 86 32 Z" fill="#FFC84A" stroke="#3A2630" stroke-width="3.5" stroke-linejoin="round"/>' +
    '<circle cx="60" cy="32" r="6" fill="#FFC84A" stroke="#3A2630" stroke-width="3.5"/></svg>';

  var PAW_PATHS =
    '<ellipse cx="12" cy="16" rx="6" ry="5"/><ellipse cx="5" cy="10" rx="2.4" ry="3.2" transform="rotate(-20 5 10)"/>' +
    '<ellipse cx="9.5" cy="5.5" rx="2.4" ry="3.4"/><ellipse cx="14.5" cy="5.5" rx="2.4" ry="3.4"/>' +
    '<ellipse cx="19" cy="10" rx="2.4" ry="3.2" transform="rotate(20 19 10)"/>';
  function pawSvg(color) { return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="' + color + '">' + PAW_PATHS + "</g></svg>"; }
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21 C4 14 2 10 2 7.5 A5 5 0 0 1 12 6 A5 5 0 0 1 22 7.5 C22 10 20 14 12 21 Z" fill="#E5384F"/></svg>';
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2 L14.6 9 L22 9.5 L16.3 14.3 L18.2 21.5 L12 17.5 L5.8 21.5 L7.7 14.3 L2 9.5 L9.4 9 Z" fill="#FFC84A"/></svg>';

  function hero(titleKids, lede) {
    var parol = h("span", { class: "parol-wrap" });
    parol.innerHTML = PAROL; // constant string above, no user data
    var scene = h("div", { class: "scene", "aria-hidden": "true" }, Pets.el(1, ""), parol, Pets.el(0, ""));
    return h("header", { class: "hero" },
      h("div", { class: "hero-text" }, h("h1", {}, titleKids), lede ? h("p", { class: "lede" }, lede) : null), scene);
  }

  // All twelve pets peeking over the top edge of the first panel.
  function parade() {
    var row = h("div", { class: "parade", "aria-hidden": "true" });
    for (var i = 0; i < Pets.count; i++) {
      var a = Pets.el(i, "peek");
      a.style.setProperty("--i", i);
      row.append(a);
    }
    return row;
  }

  function gift() { var s = h("span"); s.innerHTML = GIFT; return s.firstChild; }

  // Hearts, paws and stars that fly out when a match is revealed.
  function burst() {
    var b = h("div", { class: "burst", "aria-hidden": "true" });
    var shapes = [HEART, pawSvg("#FF7C9A"), STAR, pawSvg("#2E8B63")];
    for (var i = 0; i < 20; i++) {
      var ang = (i / 20) * Math.PI * 2, dist = 120 + (i % 3) * 55, el = h("i");
      el.innerHTML = shapes[i % shapes.length];
      el.style.setProperty("--x", Math.round(Math.cos(ang) * dist) + "px");
      el.style.setProperty("--y", Math.round(Math.sin(ang) * dist * 0.8) + "px");
      el.style.setProperty("--r", (i % 2 ? 1 : -1) * (40 + (i % 4) * 25) + "deg");
      el.style.setProperty("--d", (i % 5) * 45 + "ms");
      b.append(el);
    }
    return b;
  }

  function fmtDate(s) {
    if (!s) return "";
    try { return new Date(s + "T00:00:00").toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric" }); }
    catch (e) { return s; }
  }

  function api(method, url, body) {
    return fetch(url, {
      method: method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }).then(function (res) {
      if (res.status === 204) return null;
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) { var e = new Error(data.error || "Something went wrong (" + res.status + ")."); e.status = res.status; throw e; }
        return data;
      });
    });
  }

  // Resolves true if copied, false if the browser refused (then show a box to copy by hand).
  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
      }
    } catch (e) {}
    return Promise.resolve(false);
  }

  // Page dressing: string lights on top, snow behind, a trail of paw prints at the bottom.
  function decorate() {
    var lights = h("div", { class: "lights", "aria-hidden": "true" });
    document.body.prepend(lights);
    var snow = h("div", { class: "snow", "aria-hidden": "true" });
    for (var i = 0; i < 30; i++) {
      var f = h("i");
      f.style.setProperty("--l", ((i * 37) % 100) + "%");
      f.style.setProperty("--s", (4 + (i * 7) % 6) + "px");
      f.style.setProperty("--t", (9 + (i * 5) % 9) + "s");
      f.style.setProperty("--d", "-" + ((i * 3) % 14) + "s");
      f.style.setProperty("--dx", (((i % 5) - 2) * 18) + "px");
      snow.append(f);
    }
    document.body.prepend(snow);
    var shell = document.querySelector(".shell");
    if (shell) shell.append(paws());
  }
  function paws() {
    var trail = h("div", { class: "paws", "aria-hidden": "true" });
    for (var j = 0; j < 9; j++) trail.insertAdjacentHTML("beforeend", pawSvg(j % 2 ? "#FF7C9A" : "#2E8B63"));
    return trail;
  }

  window.MM = { h: h, hero: hero, gift: gift, parade: parade, burst: burst, paws: paws, fmtDate: fmtDate, api: api, copyText: copyText,
    $: function (s, r) { return (r || document).querySelector(s); } };
  decorate();
})();
