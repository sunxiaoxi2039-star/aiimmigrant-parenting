/* /spiel/ 上仅有的一点脚本：复制一句话、把另一种语言发给另一半、打印纸棋盘、记住选的语言（和站里别的页同一个键）。
   关掉脚本也能看、能点开游戏和小世界；需要脚本的按钮本来就藏着。 */
(function () {
  "use strict";
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      var t = document.createElement("textarea");
      t.value = text; t.setAttribute("readonly", ""); t.className = "sr";
      document.body.appendChild(t); t.select();
      var done = false;
      try { done = document.execCommand("copy"); } catch (e) { done = false; }
      t.remove(); done ? ok() : no(new Error("copy"));
    });
  }
  function say(button, text) {
    var old = button.textContent;
    button.textContent = text;
    button.disabled = true;
    setTimeout(function () { button.textContent = old; button.disabled = false; }, 1800);
  }
  [].forEach.call(document.querySelectorAll("[data-copy]"), function (b) {
    b.hidden = false;
    b.addEventListener("click", function () {
      copy(b.getAttribute("data-copy")).then(function () { say(b, b.getAttribute("data-done")); }, function () {});
    });
  });
  [].forEach.call(document.querySelectorAll("[data-send]"), function (b) {
    b.hidden = false;
    b.addEventListener("click", function () {
      var url = new URL(b.getAttribute("data-send"), location.href).href;
      var fallback = function () { copy(url).then(function () { say(b, b.getAttribute("data-done")); }, function () {}); };
      if (navigator.share) navigator.share({ url: url, text: b.getAttribute("data-text") }).catch(function (e) { if (!e || e.name !== "AbortError") fallback(); });
      else fallback();
    });
  });
  [].forEach.call(document.querySelectorAll("[data-print]"), function (b) {
    b.hidden = false;
    b.addEventListener("click", function () { window.print(); });
  });
  [].forEach.call(document.querySelectorAll("[data-spiel]"), spiel);

  // 5×5 吃子棋：两个人轮流点；先吃到对方一颗的赢。规则和页面上印的那六条一样。
  function spiel(box) {
    var T = JSON.parse(box.getAttribute("data-spiel"));
    var N = 5, NS = "http://www.w3.org/2000/svg";
    var svg = box.querySelector("svg"), stand = box.querySelector(".stand"), neu = box.querySelector(".neu");
    var steine = document.createElementNS(NS, "g"), punkte = document.createElementNS(NS, "g");
    var brett, dran, ende;
    function at(i) { return 10 + 20 * i; }
    function kreis(x, y, r, attrs) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", r);
      for (var k in attrs) c.setAttribute(k, attrs[k]);
      return c;
    }
    function nachbarn(i) {
      var x = i % N, y = Math.floor(i / N), out = [];
      if (x > 0) out.push(i - 1); if (x < N - 1) out.push(i + 1);
      if (y > 0) out.push(i - N); if (y < N - 1) out.push(i + N);
      return out;
    }
    // 一块连着的子和它的气
    function gruppe(b, start) {
      var farbe = b[start], gesehen = {}, frei = {}, stapel = [start], teile = [];
      gesehen[start] = true;
      while (stapel.length) {
        var i = stapel.pop(); teile.push(i);
        nachbarn(i).forEach(function (j) {
          if (b[j] === 0) frei[j] = true;
          else if (b[j] === farbe && !gesehen[j]) { gesehen[j] = true; stapel.push(j); }
        });
      }
      return { teile: teile, frei: Object.keys(frei).length };
    }
    function name(f) { return f === 1 ? T.schwarz : T.weiss; }
    function fuellen(vorlage, werte) { return vorlage.replace(/\{(\w+)\}/g, function (m, k) { return werte[k]; }); }
    function malen(gefahr) {
      while (steine.firstChild) steine.removeChild(steine.firstChild);
      brett.forEach(function (v, i) {
        if (!v) return;
        var x = at(i % N), y = at(Math.floor(i / N));
        steine.appendChild(kreis(x, y, 8.6, v === 1 ? { fill: "#22303a" } : { fill: "#fff", stroke: "#3f4f5a", "stroke-width": ".8" }));
        if (gefahr && gefahr[i]) steine.appendChild(kreis(x, y, 9.6, { fill: "none", stroke: "#cf3529", "stroke-width": "1.4", "stroke-dasharray": "3 2" }));
      });
      [].forEach.call(punkte.children, function (c, i) {
        var was = brett[i] === 0 ? T.leer : name(brett[i]);
        c.setAttribute("aria-label", fuellen(T.ort, { x: (i % N) + 1, y: Math.floor(i / N) + 1 }) + ", " + was);
      });
    }
    function sagen(text, sieg) { stand.textContent = text; stand.classList.toggle("sieg", !!sieg); }
    function setzen(i) {
      if (ende || brett[i] !== 0) return;
      var b = brett.slice(); b[i] = dran;
      var gefangen = [];
      nachbarn(i).forEach(function (j) {
        if (b[j] === 3 - dran) { var g = gruppe(b, j); if (g.frei === 0) g.teile.forEach(function (k) { if (gefangen.indexOf(k) < 0) gefangen.push(k); }); }
      });
      if (!gefangen.length && gruppe(b, i).frei === 0) { sagen(T.selbst); return; }
      gefangen.forEach(function (k) { b[k] = 0; });
      brett = b;
      if (gefangen.length) { ende = true; malen(); sagen(fuellen(T.gewonnen, { wer: name(dran) }), true); neu.hidden = false; return; }
      var gefahr = {}, schon = {};
      brett.forEach(function (v, k) {
        if (!v || schon[k]) return;
        var g = gruppe(brett, k);
        g.teile.forEach(function (t) { schon[t] = true; if (g.frei === 1) gefahr[t] = true; });
      });
      dran = 3 - dran;
      malen(gefahr);
      if (brett.indexOf(0) < 0) { ende = true; sagen(T.voll, true); neu.hidden = false; return; }
      sagen(fuellen(T.zug, { wer: name(dran) }) + (Object.keys(gefahr).length ? " · " + T.gefahr : ""));
      neu.hidden = false;
    }
    function start() {
      brett = []; for (var i = 0; i < N * N; i++) brett.push(0);
      dran = 1; ende = false; neu.hidden = true; malen(); sagen(fuellen(T.zug, { wer: name(dran) }));
    }
    // 静态示意子去掉，只留线；点的地方放在最上面
    [].forEach.call(svg.querySelectorAll("circle"), function (c) { c.remove(); });
    for (var i = 0; i < N * N; i++) {
      var c = kreis(at(i % N), at(Math.floor(i / N)), 10, { "class": "punkt", role: "button", tabindex: "0" });
      (function (i) {
        c.addEventListener("click", function () { setzen(i); });
        c.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setzen(i); } });
      })(i);
      punkte.appendChild(c);
    }
    svg.appendChild(steine); svg.appendChild(punkte);
    svg.classList.add("aktiv");
    svg.removeAttribute("aria-hidden");
    svg.setAttribute("role", "group"); svg.setAttribute("aria-label", T.brett);
    neu.textContent = T.neu;
    neu.addEventListener("click", start);
    start();
  }

  [].forEach.call(document.querySelectorAll("[data-rad]"), rad);

  // “谁先说”转盘：名字只放在这台手机的浏览器里（键 spiel-wer-zuerst），不发到任何地方
  function rad(box) {
    var T = JSON.parse(box.getAttribute("data-rad")), KEY = "spiel-wer-zuerst", NS = "http://www.w3.org/2000/svg";
    var FARBEN = ["#14566e", "#b3261b", "#2a6b4c", "#8a5200", "#3f4f5a", "#6a3f7a"];
    var namen = null, winkel = 0, dreht = false;
    try { var gespeichert = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(gespeichert)) namen = gespeichert.filter(function (n) { return typeof n === "string"; }).slice(0, 6); } catch (e) { namen = null; }
    if (!namen || !namen.length) namen = T.standard.slice();
    function el(tag, attrs, text) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
    function svg(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
    var bild = svg("svg", { "class": "radbild", viewBox: "-104 -114 208 220", "aria-hidden": "true", focusable: "false" });
    var scheibe = svg("g", {});
    bild.appendChild(svg("circle", { r: "102", fill: "#fffdf8", stroke: "#cbdae1", "stroke-width": "2" }));
    bild.appendChild(scheibe);
    bild.appendChild(svg("circle", { r: "14", fill: "#fffdf8", stroke: "#22303a", "stroke-width": "2" }));
    bild.appendChild(svg("path", { d: "M-11 -112 L11 -112 L0 -86 Z", fill: "#22303a", stroke: "#fffdf8", "stroke-width": "2" }));
    var knopf = el("button", { type: "button", "class": "knopf haupt" }, T.drehen);
    var wer = el("p", { "class": "wer", role: "status", "aria-live": "polite" });
    var form = el("fieldset", { "class": "radnamen" });
    var legende = el("legend", {}, T.namen), felder = el("div", { "class": "felder" }), unten = el("div", { "class": "unten" });
    var dazu = el("button", { type: "button" }, "+ " + T.dazu), leeren = el("button", { type: "button" }, T.leeren);
    unten.appendChild(dazu); unten.appendChild(leeren);
    form.appendChild(legende); form.appendChild(felder); form.appendChild(unten);
    box.appendChild(bild); box.appendChild(knopf); box.appendChild(wer); box.appendChild(form);

    function genannte() { return namen.map(function (n) { return n.trim(); }).filter(Boolean); }
    function merken() { try { localStorage.setItem(KEY, JSON.stringify(namen)); } catch (e) { /* 私密模式 */ } }
    function punkt(grad, r) { var a = (grad - 90) * Math.PI / 180; return [(Math.cos(a) * r).toFixed(2), (Math.sin(a) * r).toFixed(2)]; }
    function zeichnen() {
      while (scheibe.firstChild) scheibe.removeChild(scheibe.firstChild);
      var liste = genannte(), n = Math.max(liste.length, 1), teil = 360 / n;
      for (var i = 0; i < n; i++) {
        var farbe = FARBEN[i % FARBEN.length];
        if (n === 1) scheibe.appendChild(svg("circle", { r: "98", fill: farbe }));
        else {
          var p = punkt(i * teil, 98), q = punkt((i + 1) * teil, 98);
          scheibe.appendChild(svg("path", { d: "M0 0 L" + p[0] + " " + p[1] + " A98 98 0 " + (teil > 180 ? 1 : 0) + " 1 " + q[0] + " " + q[1] + " Z", fill: farbe, stroke: "#fffdf8", "stroke-width": "1.5" }));
        }
        if (liste[i]) {
          var t = svg("text", { x: "0", y: "-60", fill: "#fffdf8", "text-anchor": "middle", "dominant-baseline": "middle", transform: "rotate(" + ((i + 0.5) * teil).toFixed(2) + ")" });
          var name = liste[i];
          t.textContent = name.length > 7 ? name.slice(0, 6) + "…" : name;
          scheibe.appendChild(t);
        }
      }
      scheibe.setAttribute("transform", "rotate(" + winkel + ")");
      knopf.disabled = liste.length < 2;
      if (liste.length < 2) wer.textContent = T.wenig; else if (wer.textContent === T.wenig) wer.textContent = "";
    }
    function felderBauen() {
      while (felder.firstChild) felder.removeChild(felder.firstChild);
      namen.forEach(function (name, i) {
        var f = el("input", { type: "text", maxlength: "14", autocomplete: "off", "aria-label": T.person.replace("{n}", i + 1), placeholder: T.person.replace("{n}", i + 1) });
        f.value = name;
        f.addEventListener("input", function () { namen[i] = f.value; wer.textContent = ""; merken(); zeichnen(); });
        felder.appendChild(f);
      });
      dazu.hidden = namen.length >= 6;
    }
    dazu.addEventListener("click", function () { if (namen.length < 6) { namen.push(""); felderBauen(); felder.lastChild.focus(); zeichnen(); } });
    leeren.addEventListener("click", function () { try { localStorage.removeItem(KEY); } catch (e) { /* 私密模式 */ } namen = ["", ""]; wer.textContent = ""; felderBauen(); zeichnen(); });
    knopf.addEventListener("click", function () {
      var liste = genannte();
      if (dreht || liste.length < 2) return;
      var i = Math.floor(Math.random() * liste.length), teil = 360 / liste.length;
      var ziel = 360 - (i + 0.5) * teil + (Math.random() - 0.5) * teil * 0.7;   // 指针在正上方
      var von = winkel, nach = von + 4 * 360 + ((ziel - von) % 360 + 360) % 360;
      var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var dauer = ruhig ? 0 : 2800, start = null;
      dreht = true; wer.textContent = "";
      function fertig() { winkel = nach % 360; scheibe.setAttribute("transform", "rotate(" + winkel + ")"); wer.textContent = T.satz.replace("{wer}", liste[i]); dreht = false; }
      if (!dauer) { fertig(); return; }
      requestAnimationFrame(function lauf(jetzt) {
        if (start === null) start = jetzt;
        var u = Math.min(1, (jetzt - start) / dauer), e = 1 - Math.pow(1 - u, 3);
        scheibe.setAttribute("transform", "rotate(" + (von + (nach - von) * e).toFixed(2) + ")");
        if (u < 1) requestAnimationFrame(lauf); else fertig();
      });
    });
    felderBauen(); zeichnen();
    box.hidden = false;
  }

  [].forEach.call(document.querySelectorAll("[data-set]"), function (a) {
    a.addEventListener("click", function () { try { localStorage.setItem("parenting-locale", a.getAttribute("data-set")); } catch (e) { /* 私密模式 */ } });
  });
})();
