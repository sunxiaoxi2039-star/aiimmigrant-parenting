/* 四个小世界共用的一层外壳（玩线，2026-12-26）：三种语言的按钮、大一点的返回、边装边说到哪了（进度、兔子来没来）、
   打不开时说清楚、换过角度后一推摇杆就回到跟着兔子。世界本身（场景、兔子、走路）不在这里改。
   用法：<script src="welt.js" data-welt="w04"></script>，放在 #joy、#jump 后面、世界的脚本前面；语言看网址里的 ?lang=zh|de|en。
   window.Welt 是给 start.js 报进度用的：schritt、hase、gezeigt、fehler、aus。 */
(function () {
  "use strict";
  var me = document.currentScript, id = me.getAttribute("data-welt");
  var q = new URLSearchParams(location.search);
  var lang = /^(zh|de|en)$/.test(q.get("lang") || "") ? q.get("lang") : "zh";
  var NAMES = {
    w04: { zh: "月下星海", de: "Meer unter Sternen", en: "Sea of Stars" },
    w02: { zh: "雪地启程", de: "Start im Schnee", en: "Snowy Start" },
    w03: { zh: "天空花园", de: "Himmelsgarten", en: "Sky Garden" },
    w05: { zh: "日光圣殿", de: "Sonnentempel", en: "Sun Temple" }
  };
  var T = {
    zh: { back: "回去", follow: "跟着兔子", view: "换个角度", show: "看动画", whale: "看鲸鱼", jump: "跳", done: "到啦！走到头了。", tip: "左手推圆盘走路，右手按“跳”", laden: "正在铺小路……", bauen: "正在搭小世界……", erst: "第一次要等一会儿", hase: "兔子马上跳过来……", fail: "这台手机打不开这个小世界。先回去，玩别的。", netz: "网断了一下，小世界没装完。", weg: "画面断了一下，再打开一次就好。", nochmal: "再试一次", modell: "兔子模型用 Tripo 生成，我们自己改过", sound: "声音", soundOn: "开声音", soundOff: "关声音", wave: "招招手" },
    de: { back: "Zurück", follow: "Beim Hasen", view: "Ausblick", show: "Film ab", whale: "Wal!", jump: "Hüpf", done: "Angekommen! Hier ist das Ende.", tip: "Links laufen, rechts hüpfen", laden: "Der Weg wird gelegt …", bauen: "Die kleine Welt wird aufgebaut …", erst: "Beim ersten Mal dauert es etwas", hase: "Der Hase hüpft gleich herbei …", fail: "Auf diesem Gerät geht diese Welt leider nicht auf. Geh zurück und spiel etwas anderes.", netz: "Das Netz war kurz weg, die Welt ist nicht ganz angekommen.", weg: "Das Bild ist kurz weggeblieben. Einfach noch mal öffnen.", nochmal: "Noch mal versuchen", modell: "Hasenmodell: mit Tripo erzeugt, von uns bearbeitet", sound: "Ton", soundOn: "Ton einschalten", soundOff: "Ton ausschalten", wave: "Winken" },
    en: { back: "Back", follow: "Bunny", view: "View", show: "Watch", whale: "Whale!", jump: "Jump", done: "You made it to the end!", tip: "Left: walk. Right: jump.", laden: "Laying the path …", bauen: "Building the little world …", erst: "The first time takes a little while", hase: "The bunny is on its way …", fail: "This device can’t open this world. Go back and play something else.", netz: "The connection dropped, so the world didn’t finish loading.", weg: "The picture dropped out. Just open it again.", nochmal: "Try again", modell: "Rabbit model: generated with Tripo, edited by us", sound: "Sound", soundOn: "Turn sound on", soundOff: "Turn sound off", wave: "Wave" }
  }[lang];
  var back = (lang === "de" ? "../../spiel/" : "../../" + lang + "/spiel/") + "#" + id;

  document.documentElement.lang = lang === "zh" ? "zh-Hans" : lang;
  document.title = NAMES[id][lang];
  document.documentElement.classList.add("lang-" + lang);

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  // 这段脚本排在摇杆和跳键后面，马上就能动手：加载提示要在那几 MB 脚本下载之前就出来，不能等网页读完
  function ready(fn) { if (document.getElementById("jump") || document.readyState !== "loading") fn(); else document.addEventListener("DOMContentLoaded", fn); }

  ready(function () {
    var home = el("a", { id: "back", href: back }, "‹ " + T.back);
    var tip = el("div", { id: "tip", hidden: "" }, T.tip);
    var wait = el("div", { id: "wait" });
    var frame = el("span", { "class": "fenster" }), stage = el("p", { role: "status" }, T.laden);
    var bar = el("div", { "class": "balken", role: "progressbar", "aria-label": NAMES[id][lang], "aria-valuemin": "0", "aria-valuemax": "100" }), fill = el("i", {});
    frame.append(el("img", { src: "../bild/" + id + ".webp", alt: "", width: 960, height: 720, fetchpriority: "high" }));
    bar.append(fill);
    wait.append(frame, el("h1", {}, NAMES[id][lang]), stage, bar, el("small", {}, T.erst), el("small", { "class": "modell" }, T.modell));
    var come = el("div", { id: "komm", role: "status", hidden: "" }), comeFill = el("i", {});
    come.append(el("span", {}, T.hase), comeFill);
    document.body.append(home, tip, wait, come);
    var jump = document.getElementById("jump");
    if (jump) jump.textContent = T.jump;

    var hidden = false;
    function hideTip() { if (!hidden) { hidden = true; tip.style.opacity = 0; } }
    function showTip() { tip.hidden = false; document.addEventListener("pointerdown", hideTip, { capture: true }); setTimeout(hideTip, 20000); }

    // 世界里的按钮是脚本后来才画上去的：等它们到了再换名字，调试用的几个藏起来
    var keep = { "跟随": "follow", "原画机位": "view", "看高光": "show" };
    var buttons = {};
    var timer = setInterval(function () {
      var list = [].slice.call(document.querySelectorAll("#ui button"));
      if (list.length < 4) return;
      clearInterval(timer);
      list.forEach(function (b) {
        var key = keep[b.textContent];
        if (key && !(id === "w04" && key === "view")) { b.textContent = T[key]; buttons[key] = b; } else b.style.display = "none";
      });
      if (id === "w04") whaleSetup(document.getElementById("ui"));
    }, 60);

    // 换过角度以后兔子会跑出画面：小朋友一推摇杆或按跳，镜头就回到兔子身后
    function follow() {
      var v = window.__v2;
      if (v && buttons.follow && v.P.cam() !== "follow") buttons.follow.click();
    }
    ["joy", "jump"].forEach(function (n) {
      var e = document.getElementById(n);
      if (e) e.addEventListener("pointerdown", follow);
    });
    addEventListener("keydown", function (e) { if (/^(Arrow|Key[WASD]|Space)/.test(e.code)) follow(); });

    // 月下星海：走出两步，镜头转过去看鲸鱼跳一次（和别的世界走到某处自动放一段一样）；右上也有个按钮再看。
    // 鲸鱼跳起来的时候出现“招招手”：按一下，兔子招手，鲸鱼下一回跳得更高。就这一个动作，不记分。
    var showing = 0, frozenAt = null, wantHigh = false, active = false, waveBtn = null, waveTimer = 0;
    function whaleShow(high) {
      var v = window.__v2;
      if (!v || !v.S || !v.S.freeze) return;
      var turn = ++showing, t0 = performance.now(), whale = v.S.whale;
      wantHigh = false; active = true;
      hideTip();
      // 机位放在兔子身后：招手看得见，鲸鱼也在画面里
      var at = v.P.pos(), cam = window.W04_LAYOUT.cams.whale;
      cam[0][0] = at[0] + 1.5; cam[0][1] = at[1] + 3; cam[0][2] = at[2] + 7.5; cam[1][1] = 2;
      v.P.setCam("whale");
      if (whale && whale.hop) whale.hop.h = high === true ? 4 : 0;
      waveShow(high !== true);
      function stop() {
        active = false; frozenAt = null; v.S.freeze(null);
        if (whale && whale.hop) whale.hop.h = 0;
        if (v.P.cam() === "whale") v.P.setCam("follow");
      }
      (function step() {
        var t = (performance.now() - t0) / 1000;
        if (turn !== showing) return;
        if (v.P.cam() !== "whale") { stop(); return; }
        if (wantHigh && t > 4.2) { whaleShow(true); return; }   // 这一跳落水以后，接着来一个更高的
        if (t > 5) { stop(); return; }
        frozenAt = 2.4 + t; v.S.freeze(frozenAt);
        requestAnimationFrame(step);
      })();
    }
    // 招手的按钮留九秒：小手慢，镜头回去了也还按得到
    function waveShow(want) {
      if (!waveBtn) {
        if (!want) return;
        waveBtn = el("button", { id: "wave", type: "button" }, "👋 " + T.wave);
        waveBtn.addEventListener("click", function () {
          var v = window.__v2;
          v.P.wave();
          waveShow(false);
          if (active) wantHigh = true; else setTimeout(function () { whaleShow(true); }, 1500);
        });
        document.body.append(waveBtn);
      }
      clearTimeout(waveTimer);
      waveBtn.hidden = !want;
      if (want) waveTimer = setTimeout(function () { waveBtn.hidden = true; }, 9000);
    }
    function whaleSetup(ui) {
      var b = el("button", { id: "whale", type: "button" }, T.whale);
      b.addEventListener("click", function () { whaleShow(false); });
      ui.append(b);
      var once = setInterval(function () {
        var v = window.__v2;
        if (!v || !v.ready() || v.P.cam() !== "follow") return;
        var p = v.P.pos();
        if (Math.hypot(p[0], p[2]) > 2.2) { clearInterval(once); whaleShow(false); }
      }, 200);
    }

    // 声音：默认关，左上角一个大喇叭打开。全部现场合成（klang.js），没有录音
    var K = window.Klang;
    function icon(on) {
      return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>' +
        (on ? '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
            : '<path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>') + "</svg>";
    }
    if (K && K.can) {
      var speaker = el("button", { id: "sound", type: "button", "aria-pressed": "false", "aria-label": T.soundOn });
      var draw = function (on) { speaker.innerHTML = icon(on) + "<span>" + T.sound + "</span>"; speaker.setAttribute("aria-pressed", String(on)); speaker.setAttribute("aria-label", on ? T.soundOff : T.soundOn); };
      draw(false);
      speaker.addEventListener("click", function () { draw(K.toggle()); });
      document.body.append(speaker);
      if (id === "w04") K.sea(true);
      // 走路有脚步声；月下星海里鲸鱼出水、砸水、唱歌跟着它的动作
      var lastStep = 0, lastPhase = null;
      setInterval(function () {
        var v = window.__v2;
        if (!v || !v.ready() || !K.isOn()) return;
        var now = performance.now(), st = v.P.state;
        if (st.moving && st.jt < 0 && now - lastStep > 330 && !document.body.classList.contains("hl")) { lastStep = now; K.step(); }
        if (id !== "w04") return;
        var phase = (frozenAt != null ? frozenAt : now / 1000) % 14, was = lastPhase, high = v.S.whale && v.S.whale.hop && v.S.whale.hop.h > 0;
        lastPhase = phase;
        function passed(x) { return was != null && was < x && phase >= x && phase - was < 1.5; }
        if (passed(3.05)) K.splash(high ? 0.55 : 0.35);
        if (passed(3.3)) K.song();
        if (passed(5.55)) K.splash(high ? 1 : 0.8);
      }, 90);
    }

    // 看动画时盖在画面上的片名原来是中英两行：德文、英文页换成那一种语言
    var FILM = { w02: { de: "Die Schneekante bricht", en: "The snow cornice falls" }, w03: { de: "Ein Baum in voller Blüte", en: "One tree in bloom" }, w05: { de: "Sonne durch den Tempel", en: "Sun through the temple" } }[id];
    if (FILM && lang !== "zh") {
      var film = setInterval(function () {
        var t = document.getElementById("hlTitle");
        if (!t) return;
        clearInterval(film);
        t.textContent = FILM[lang];
        t.style.letterSpacing = ".06em";
        t.style.paddingLeft = "0";
      }, 100);
    }

    // 走到路的尽头说一声“到啦”，不然孩子以为是卡住了
    var arrived = setInterval(function () {
      var v = window.__v2;
      if (!v || !v.ready() || document.body.classList.contains("hl")) return;
      var nodes = v.ground.L.path.nodes, end = nodes[nodes.length - 1], p = v.P.pos();
      if (Math.hypot(p[0] - end[0], p[2] - end[1]) > 2) return;
      clearInterval(arrived);
      var box = el("div", { id: "done", role: "status" });
      box.append(el("p", {}, T.done), el("a", { class: "big", href: back }, "‹ " + T.back));
      document.body.append(box);
      // 日光圣殿走到头会先放一段动画：动画放完才开始倒数，孩子看得见这句话
      var left = 30, count = setInterval(function () {
        if (document.body.classList.contains("hl")) return;
        if (--left <= 0) { box.remove(); clearInterval(count); }
      }, 300);
    }, 300);

    // 装到哪了：脚本一个个到（前六成），然后搭世界（后四成），画出第一眼就把这一页收掉；兔子还没到的话，下面留一条小字
    var part = 0, moved = Date.now(), shown = false, failed = false;
    function progress(p) {
      if (p <= part) return;
      part = Math.min(1, p); moved = Date.now();
      fill.style.transform = "scaleX(" + part + ")";
      bar.setAttribute("aria-valuenow", String(Math.round(part * 100)));
    }
    progress(0.04);
    var units = 0;
    document.addEventListener("load", function (e) { // 三维库一个顶六个；全到大约十五份
      var t = e.target, u = t.src || t.href || "";
      if (t.tagName !== "SCRIPT" && t.rel !== "modulepreload") return;
      units += /three-welt/.test(u) ? 6 : 1;
      progress(Math.min(0.58, units / 15 * 0.6));
    }, true);

    // 打不开就说清楚，不让孩子对着一个永远转圈的屏幕。gl：这台机器画不了；netz：没下完；weg：画到一半画布被收走
    function fail(kind) {
      if (failed) return;
      failed = true;
      clearInterval(watch);
      come.hidden = true;
      wait.classList.add("fail");
      stage.textContent = kind === "netz" ? T.netz : kind === "weg" ? T.weg : T.fail;
      if (kind === "netz" || kind === "weg") {
        var again = el("button", { "class": "big", type: "button" }, T.nochmal);
        again.addEventListener("click", function () { location.reload(); });
        wait.append(again);
      }
      wait.append(el("a", { "class": kind === "netz" || kind === "weg" ? "big leise" : "big", href: back }, "‹ " + T.back));
      wait.style.display = "flex";
    }
    window.Welt = {
      aus: function () { return failed; },
      // 先让这一步的字画到屏幕上，再去干会卡住画面的重活
      schritt: function (name, p) {
        stage.textContent = T[name]; progress(0.6 + 0.4 * p);
        return new Promise(function (go) { var t = setTimeout(go, 120); requestAnimationFrame(function () { setTimeout(function () { clearTimeout(t); go(); }, 0); }); });
      },
      hase: function (p) { moved = Date.now(); comeFill.style.transform = "scaleX(" + p + ")"; },
      gezeigt: function () {
        shown = true; moved = Date.now();
        document.documentElement.classList.add("da");
        if (failed) return;
        wait.style.display = "none";
        if (!window.__v2.ready()) come.hidden = false;
      },
      fehler: fail
    };

    var canvas = document.createElement("canvas");
    var gl = canvas.getContext("webgl2"), webgl = !!gl;
    if (gl && gl.getExtension("WEBGL_lose_context")) gl.getExtension("WEBGL_lose_context").loseContext(); // 只是问一声能不能画，问完就放掉
    var watch = setInterval(function () {
      var v = window.__v2;
      if (shown && v && v.ready()) { clearInterval(watch); come.hidden = true; showTip(); return; }
      if (Date.now() - moved > 90000) fail("netz");
    }, 200);
    if (!webgl) fail("gl");
    addEventListener("error", function (e) {
      if (window.__v2) return;
      // 脚本没下载下来（断网、缺文件）不会带文件名，只在那个 script 标签上报；脚本里出错才带文件名
      if (e.target && e.target.tagName === "SCRIPT") fail("netz");
      else if (e.filename && /\.(js|html)/.test(e.filename)) fail("gl");
    }, true);
    addEventListener("unhandledrejection", function () { if (!window.__v2) fail("gl"); }); // 搭世界搭到一半出错
  });
})();
