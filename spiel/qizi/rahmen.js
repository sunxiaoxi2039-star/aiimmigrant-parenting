/* 育儿网这份拷贝自己加的一层：语言跟着网址走、三种语言的「回一起玩」、完整版的去处。
   排在 stand.js（存档）后面、spiel.js（引擎）前面。不往外发任何东西，进度只在这台设备的本机存储里。 */
(function () {
  "use strict";
  var VOLL = "https://sunxiaoxi2039-star.github.io/qizi-adventure-v2/";
  var W = {
    zh: { html: "zh-Hans", heim: "← 一起玩", weg: "../../zh/spiel/", zurueck: "回育儿网「一起玩」", titel: "棋子大冒险 · 第一章",
      ton: "声音", sprache: "换语言", eltern: "给家长", wer: "谁在玩",
      mehr: "这里是第一章，五小关。后面的章节和 3D 棋境在完整版里。", kapitel: "完整版 ↗", drei: "3D 棋境 ↗",
      klein: "点了会离开本站（github.io），第一次打开要等一会儿；那边的进度从头记。",
      stimme: "配音是提前合成的 AI 语音。进度只存在这台设备上。",
      app: ["试玩版", "手机 App 还在做，应用商店里还没有。做好了，下载就放在这里。"] },
    de: { html: "de", heim: "← Spielen", weg: "../", zurueck: "Zurück zu „Spielen“ bei Parenting", titel: "Steine-Abenteuer · Kapitel 1",
      ton: "Ton", sprache: "Sprache", eltern: "Für Eltern (chinesisch)", wer: "Wer spielt? (chinesisch)",
      mehr: "Hier ist Kapitel 1 mit fünf kleinen Leveln. Alle weiteren Kapitel und die 3D-Welt gibt es in der Vollversion.", kapitel: "Zur Vollversion ↗", drei: "3D-Welt ↗",
      klein: "Der Link führt von dieser Seite weg (github.io). Das erste Laden dauert etwas, und der Spielstand beginnt dort neu.",
      stimme: "Die Stimmen sind vorab mit KI erzeugt. Der Spielstand bleibt auf diesem Gerät.",
      app: ["Testversion", "Die App ist in Arbeit und noch nicht im App Store. Sobald sie fertig ist, gibt es den Download hier."] },
    en: { html: "en", heim: "← Play", weg: "../../en/spiel/", zurueck: "Back to “Play” on Parenting", titel: "Stone Adventure · Chapter 1",
      ton: "Sound", sprache: "Language", eltern: "For parents (in Chinese)", wer: "Who is playing? (in Chinese)",
      mehr: "This is chapter 1 with five short levels. All later chapters and the 3D world are in the full version.", kapitel: "Full version ↗", drei: "3D world ↗",
      klein: "The link leaves this site (github.io). The first load takes a while, and progress starts from zero there.",
      stimme: "The voices were made in advance with AI. Progress stays on this device.",
      app: ["Trial version", "The app is in the works and not in the App Store yet. Once it’s ready, you can download it here."] }
  };
  function lies() { try { return localStorage.getItem("qz_lang"); } catch (e) { return null; } }
  function merke(l) { try { localStorage.setItem("qz_lang", l); } catch (e) {} }
  var $ = function (id) { return document.getElementById(id); };

  // 网址里的 lang 说了算；没有就用上次的，再没有看浏览器
  var ausUrl = new URLSearchParams(location.search).get("lang"), nav = (navigator.language || "de").slice(0, 2).toLowerCase();
  var lang = W[ausUrl] ? ausUrl : W[lies()] ? lies() : W[nav] ? nav : "en";
  merke(lang);

  window.QZ_VOLL = function (l) { return VOLL + "index.html?stay=1&ch=1&lang=" + l; };
  window.QZ_RAHMEN = function () {
    var l = W[lies()] ? lies() : lang, w = W[l], chip = $("qzpChip");
    document.documentElement.lang = w.html; document.title = w.titel;
    $("heim").textContent = w.heim; $("heim").href = w.weg; $("heim").setAttribute("aria-label", w.zurueck);
    [["sndBtn", w.ton], ["langBtn", w.sprache], ["parentBtn", w.eltern]].forEach(function (x) { $(x[0]).title = x[1]; $(x[0]).setAttribute("aria-label", x[1]); });
    if (chip) { chip.title = w.wer; chip.setAttribute("aria-label", w.wer); $("leiste").appendChild(chip); }
    $("mehrText").textContent = w.mehr; $("mehrKlein").textContent = w.klein; $("stimme").textContent = w.stimme;
    $("appTitel").textContent = w.app[0]; $("appText").textContent = w.app[1];
    $("mehrKapitel").textContent = w.kapitel; $("mehrKapitel").href = window.QZ_VOLL(l);
    $("mehr3d").textContent = w.drei; $("mehr3d").href = VOLL + "world3d.html";
    ["mehrKapitel", "mehr3d"].forEach(function (id) { $(id).rel = "noopener noreferrer"; });
  };
  // 引擎的换语言按钮按完会叫这一声：网址里的 lang 也跟着改，刷新不会跳回去
  window.__applyLang = function () {
    window.QZ_RAHMEN();
    try { var u = new URL(location.href); u.searchParams.set("lang", lies() || lang); history.replaceState(null, "", u); } catch (e) {}
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", window.QZ_RAHMEN);
  window.QZ_RAHMEN();
})();
