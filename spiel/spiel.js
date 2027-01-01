/* /spiel/ 上仅有的一点脚本：吃子棋、“谁先说”转盘、旧链接打开收着的条目、复制一句话、把另一种语言发给另一半、打印纸棋盘、记住选的语言（和站里别的页同一个键）。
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

  // 5×5 吃子棋：两个人轮流点，或者跟小兔下；先拿到对方一颗的赢。规则和页面上那七条一样。
  function spiel(box) {
    var T = JSON.parse(box.getAttribute("data-spiel")), N = 5, DUNKEL = 1, HELL = 2, KOMMA = /^zh/.test(document.documentElement.lang) ? "，" : ", ";
    var feld = box.querySelector(".brett"), stand = box.querySelector(".stand"), gross = stand.querySelector("b"), dazu = stand.querySelector(".dazu");
    var zurueck = box.querySelector(".zurueck"), neu = box.querySelector(".neu");
    var ruhig = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
    var brett, dran, ende, verlauf, uhr = null, gegenHase = false, mut = 0.2, punkte = [];

    // ── 规则 ──
    var NACHBARN = [];
    for (var n = 0; n < N * N; n++) {
      var nx = n % N, ny = Math.floor(n / N), um = [];
      if (nx > 0) um.push(n - 1); if (nx < N - 1) um.push(n + 1);
      if (ny > 0) um.push(n - N); if (ny < N - 1) um.push(n + N);
      NACHBARN.push(um);
    }
    // 一块连着的子和它的气
    function gruppe(b, start) {
      var gesehen = {}, frei = {}, stapel = [start], teile = [];
      gesehen[start] = true;
      while (stapel.length) {
        var i = stapel.pop(); teile.push(i);
        NACHBARN[i].forEach(function (j) {
          if (b[j] === 0) frei[j] = true;
          else if (b[j] === b[start] && !gesehen[j]) { gesehen[j] = true; stapel.push(j); }
        });
      }
      return { teile: teile, frei: Object.keys(frei).length };
    }
    // 在 i 落一颗：不许下就回 null，否则回新的棋盘和被拿走的子
    function zug(b, i, farbe) {
      if (b[i] !== 0) return null;
      var c = b.slice(), weg = []; c[i] = farbe;
      NACHBARN[i].forEach(function (j) {
        if (c[j] !== 3 - farbe) return;
        var g = gruppe(c, j);
        if (g.frei === 0) g.teile.forEach(function (k) { if (weg.indexOf(k) < 0) weg.push(k); });
      });
      if (!weg.length && gruppe(c, i).frei === 0) return null;
      weg.forEach(function (k) { c[k] = 0; });
      return { brett: c, weg: weg };
    }
    function zuege(farbe) { return brett.map(function (v, i) { return i; }).filter(function (i) { return zug(brett, i, farbe); }); }
    function bedroht(b) {
      var out = {};
      b.forEach(function (v, i) { if (v && !(i in out)) { var g = gruppe(b, i); g.teile.forEach(function (k) { out[k] = g.frei === 1; }); } });
      return out;
    }

    // ── 小兔：会下，但常常看漏。孩子赢了它就认真一点，孩子输了它就更马虎 ──
    function eins(liste) { return liste[Math.floor(Math.random() * liste.length)]; }
    function hasenzug() {
      var alle = zuege(HELL), fang = alle.filter(function (i) { return zug(brett, i, HELL).weg.length; });
      if (fang.length && Math.random() < mut) return eins(fang);
      var rest = alle.filter(function (i) { return fang.indexOf(i) < 0; });
      if (rest.length && Math.random() < 0.3 - mut) return eins(rest);        // 走神了，随便放
      var sicher = rest.filter(function (i) { return gruppe(zug(brett, i, HELL).brett, i).frei > 1; });
      var not = bedroht(brett), rettung = sicher.filter(function (i) { return NACHBARN[i].some(function (j) { return brett[j] === HELL && not[j]; }); });
      if (rettung.length && Math.random() < mut + 0.25) return eins(rettung);
      var nah = sicher.filter(function (i) { return NACHBARN[i].some(function (j) { return brett[j] === DUNKEL; }); });
      return eins(nah.length && Math.random() < 0.7 ? nah : sicher.length ? sicher : rest.length ? rest : alle);
    }

    // ── 画出来 ──
    function fuellen(vorlage, werte) { return vorlage.replace(/\{(\w+)\}/g, function (m, k) { return werte[k]; }); }
    function name(f) { return f === DUNKEL ? T.schwarz : T.weiss; }
    function ort(i) { return fuellen(T.ort, { x: (i % N) + 1, y: Math.floor(i / N) + 1 }); }
    function sagen(text, klein, bild, sieg) {
      gross.textContent = text; dazu.textContent = klein;
      stand.setAttribute("data-dran", bild); stand.classList.toggle("sieg", !!sieg);
    }
    function malen(frisch, weg, sieger) {
      var not = ende ? {} : bedroht(brett);
      punkte.forEach(function (p, i) {
        var v = brett[i], alt = p.querySelector(".stein:not(.weg)");
        if (alt && weg && weg.indexOf(i) >= 0) {        // 被拿走的那颗跳出棋盘
          alt.classList.add("weg");
          setTimeout(function () { alt.remove(); }, ruhig.matches ? 0 : 700);
        } else if (alt && (!v || !alt.classList.contains(v === DUNKEL ? "dunkel" : "hell"))) { alt.remove(); alt = null; }
        if (v && !alt) { alt = document.createElement("span"); alt.className = "stein " + (v === DUNKEL ? "dunkel" : "hell") + (i === frisch ? " frisch" : ""); p.appendChild(alt); }
        if (v) { alt.classList.toggle("not", !!not[i]); alt.classList.toggle("froh", !!sieger && v === sieger); }
        p.setAttribute("aria-label", ort(i) + KOMMA + (v ? name(v) : T.leer));
      });
      feld.setAttribute("data-dran", ende ? "" : dran === DUNKEL ? "dunkel" : gegenHase ? "warten" : "hell");
      feld.classList.toggle("leer", !verlauf.length);
      zurueck.setAttribute("aria-disabled", String(!verlauf.length));
      neu.classList.toggle("ruft", !!ende);
      return Object.keys(not).some(function (k) { return not[k]; });
    }
    function anDerReihe(gefahr, i) {
      var klein = gefahr ? T.gefahr : !verlauf.length ? T.start : gegenHase ? T.weiterHase : T.weiter;
      if (gegenHase) {
        if (dran === HELL) sagen(T.haseDenkt, gefahr ? T.gefahr : T.weiterHase, "hase");
        else sagen(T.duDran, klein, "dunkel");
        if (dran === DUNKEL && i !== undefined) { var h = document.createElement("span"); h.className = "sr"; h.textContent = " " + fuellen(T.hasePlatz, { ort: ort(i) }); dazu.appendChild(h); }
      } else sagen(fuellen(T.zug, { wer: name(dran) }), klein, dran === DUNKEL ? "dunkel" : "hell");
    }
    function setzen(i) {
      if (ende) return;
      var z = zug(brett, i, dran);
      if (!z) { if (!brett[i]) { dazu.textContent = T.selbst; wackeln(punkte[i]); } return; }
      verlauf.push({ brett: brett, dran: dran });
      brett = z.brett;
      if (z.weg.length) {
        ende = true; malen(i, z.weg, dran);
        if (gegenHase) { mut = Math.max(0, Math.min(0.9, mut + (dran === DUNKEL ? 0.15 : -0.25))); sagen(dran === DUNKEL ? T.duGewinnst : T.haseGewinnt, T.nochmal, dran === DUNKEL ? "dunkel" : "hase", true); }
        else sagen(fuellen(T.gewonnen, { wer: name(dran) }), T.nochmal, dran === DUNKEL ? "dunkel" : "hell", true);
        if (!gegenHase || dran === DUNKEL) feiern();
        return;
      }
      dran = 3 - dran;
      if (!zuege(dran).length) { ende = true; malen(i); sagen(T.voll, T.nochmal, "", true); return; }
      anDerReihe(malen(i), i);
      if (gegenHase && dran === HELL) uhr = setTimeout(function () { uhr = null; setzen(hasenzug()); }, 850);
    }
    function wackeln(p) { p.classList.remove("nein"); void p.offsetWidth; p.classList.add("nein"); }
    function feiern() {        // 一把小毛毡片
      if (ruhig.matches) return;
      var alt = feld.querySelector(".schnipsel"); if (alt) alt.remove();
      var wolke = document.createElement("span"); wolke.className = "schnipsel"; wolke.setAttribute("aria-hidden", "true");
      for (var k = 0; k < 22; k++) {
        var s = document.createElement("i"), w = Math.random() * 2 * Math.PI, weit = 24 + Math.random() * 34;
        s.className = "f" + (k % 5);
        s.style.setProperty("--x", (Math.cos(w) * weit).toFixed(1) + "cqw"); s.style.setProperty("--y", (Math.sin(w) * weit - 14).toFixed(1) + "cqw");
        s.style.setProperty("--r", Math.round(Math.random() * 540 - 270) + "deg"); s.style.animationDelay = Math.round(Math.random() * 160) + "ms";
        wolke.appendChild(s);
      }
      feld.appendChild(wolke);
      setTimeout(function () { wolke.remove(); }, 2000);
    }
    function start() {
      if (uhr) { clearTimeout(uhr); uhr = null; }
      brett = []; for (var i = 0; i < N * N; i++) brett.push(0);
      dran = DUNKEL; ende = false; verlauf = []; malen(); anDerReihe(false);
    }
    zurueck.addEventListener("click", function () {
      if (!verlauf.length) return;
      if (uhr) { clearTimeout(uhr); uhr = null; }
      var v;
      do { v = verlauf.pop(); } while (gegenHase && v.dran === HELL && verlauf.length);
      brett = v.brett; dran = v.dran; ende = false;
      anDerReihe(malen());
    });
    neu.addEventListener("click", start);
    [].forEach.call(box.querySelectorAll("[name=modus]"), function (r) {
      r.checked = r.value === "zwei";
      r.addEventListener("change", function () { gegenHase = r.value === "hase"; start(); });
    });

    // ── 二十五个交叉点：都是按钮。Tab 只停一次，进来以后用方向键走 ──
    feld.setAttribute("role", "group"); feld.setAttribute("aria-label", T.brett);
    for (var i = 0; i < N * N; i++) (function (i) {
      var p = document.createElement("button");
      p.type = "button"; p.className = "punkt"; p.tabIndex = i === 12 ? 0 : -1;
      p.addEventListener("click", function () { if (!(gegenHase && dran === HELL)) setzen(i); });
      p.addEventListener("focus", function () { punkte.forEach(function (q, k) { q.tabIndex = k === i ? 0 : -1; }); });
      p.addEventListener("keydown", function (e) {
        var x = i % N, y = Math.floor(i / N);
        if (e.key === "ArrowLeft") x--; else if (e.key === "ArrowRight") x++; else if (e.key === "ArrowUp") y--; else if (e.key === "ArrowDown") y++; else return;
        e.preventDefault();
        if (x >= 0 && x < N && y >= 0 && y < N) punkte[y * N + x].focus();
      });
      punkte.push(p); feld.appendChild(p);
    })(i);
    box.classList.add("aktiv");
    start();
  }

  // 旧的 # 链接：指到收着的条目里面，就把那一条打开，再滚过去
  function aufmachen(hash, sanft) {
    var id; try { id = decodeURIComponent(hash.slice(1)); } catch (e) { return false; }
    var ziel = id && document.getElementById(id); if (!ziel) return false;
    for (var e = ziel; e; e = e.parentElement) if (e.tagName === "DETAILS") e.open = true;
    ziel.scrollIntoView({ behavior: sanft && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) ? "smooth" : "instant", block: "start" });
    return true;
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    var hash = a.getAttribute("href"); if (!aufmachen(hash, true)) return;
    e.preventDefault();
    if (location.hash !== hash) history.pushState(null, "", hash);
    var ziel = document.getElementById(hash.slice(1)), halt = ziel.tagName === "DETAILS" ? ziel.querySelector("summary") : ziel;
    if (halt === ziel) halt.tabIndex = -1;
    halt.focus({ preventScroll: true });
  });
  window.addEventListener("hashchange", function () { aufmachen(location.hash); });
  if (location.hash) aufmachen(location.hash);

  [].forEach.call(document.querySelectorAll("[data-rad]"), rad);

  // “谁先说”转盘：名字只放在这台手机的浏览器里（键 spiel-wer-zuerst），不发到任何地方
  function rad(box) {
    var T = JSON.parse(box.getAttribute("data-rad")), KEY = "spiel-wer-zuerst", NS = "http://www.w3.org/2000/svg";
    var FARBEN = ["#1f6f8b", "#b8402f", "#2f7550", "#8d5a10", "#4a5b8c", "#7a4f8e"];
    var namen = null, winkel = 0, dreht = false;
    try { var gespeichert = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(gespeichert)) namen = gespeichert.filter(function (n) { return typeof n === "string"; }).slice(0, 6); } catch (e) { namen = null; }
    if (!namen || !namen.length) namen = T.standard.slice();
    function el(tag, attrs, text) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
    function svg(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
    var bild = svg("svg", { "class": "radbild", viewBox: "-104 -114 208 220", "aria-hidden": "true", focusable: "false" });
    var scheibe = svg("g", {});
    bild.appendChild(svg("circle", { r: "102", fill: "#fffdf8", stroke: "#b98149", "stroke-width": "4" }));
    bild.appendChild(scheibe);
    bild.appendChild(svg("circle", { r: "14", fill: "#fffdf8", stroke: "#22303a", "stroke-width": "2" }));
    bild.appendChild(svg("path", { d: "M-11 -112 L11 -112 L0 -86 Z", fill: "#22303a", stroke: "#fffdf8", "stroke-width": "2" }));
    var knopf = el("button", { type: "button", "class": "knopf" }, T.drehen);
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
