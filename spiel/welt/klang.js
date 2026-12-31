/* 小世界的声音（玩线，2026-12-26）：全部现场用代码合成，没有任何录音或素材文件。
   默认关。第一次点大喇叭才建声音环境（手机只许在手指点的那一下开）。
   用法：Klang.toggle() → true/false；Klang.step()、Klang.splash(大小 0~1)、Klang.song()、Klang.sea(开/关)。 */
(function () {
  "use strict";
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, out = null, noise = null, sea = null, seaWanted = false, on = false, foot = 0;

  function setup() {
    if (ctx) return;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination);
    var n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < n; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.5 + last * 3; } // 白噪里掺一点低沉的
    noise = buf;
  }
  function source(loop) { var s = ctx.createBufferSource(); s.buffer = noise; s.loop = !!loop; return s; }
  function filter(type, freq, q) { var f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q; return f; }
  function gain(v) { var g = ctx.createGain(); g.gain.value = v; return g; }
  // 一下：很快起来，按指数落下去
  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  function chain() { for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); }

  // 脚踩木板：一小撮带通噪声加一记闷响，左右脚高低略不同
  function step() {
    if (!on) return;
    var t = ctx.currentTime, left = (foot++ % 2) === 0;
    var s = source(), f = filter("bandpass", left ? 720 : 610, 3.2), g = gain(0);
    env(g, t, 0.22, 0.004, 0.07); chain(s, f, g, out); s.start(t, Math.random() * 3); s.stop(t + 0.12);
    var o = ctx.createOscillator(), og = gain(0);
    o.type = "sine"; o.frequency.setValueAtTime(left ? 190 : 165, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.09);
    env(og, t, 0.15, 0.003, 0.09); chain(o, og, out); o.start(t); o.stop(t + 0.12);
  }

  // 出水、砸水：噪声从亮到闷
  function splash(size) {
    if (!on) return;
    var t = ctx.currentTime, big = Math.max(0, Math.min(1, size));
    var s = source(), f = filter("lowpass", 3200, 0.4), g = gain(0);
    f.frequency.setValueAtTime(3600, t); f.frequency.exponentialRampToValueAtTime(320, t + 1.1 + big);
    env(g, t, 0.1 + 0.24 * big, 0.03, 0.7 + 1.1 * big);
    chain(s, f, g, out); s.start(t, Math.random() * 1.5); s.stop(t + 2.6);
    if (big > 0.6) { var o = ctx.createOscillator(), og = gain(0); o.type = "sine"; o.frequency.setValueAtTime(85, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.6); env(og, t, 0.28, 0.01, 0.7); chain(o, og, out); o.start(t); o.stop(t + 0.9); }
  }

  // 一声低低的鲸歌：两个正弦错开一点，慢慢滑上去再滑下来，带点颤，加一层回声
  function song() {
    if (!on) return;
    var t = ctx.currentTime, mix = gain(0), lp = filter("lowpass", 700), echo = ctx.createDelay(1), back = gain(0.32), wet = gain(0.5);
    echo.delayTime.value = 0.38;
    mix.gain.setValueAtTime(0.0001, t); mix.gain.exponentialRampToValueAtTime(0.13, t + 0.7); mix.gain.setValueAtTime(0.13, t + 2.2); mix.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
    chain(mix, lp, out); chain(lp, echo, wet, out); chain(echo, back, echo);
    var vib = ctx.createOscillator(), depth = gain(3.5); vib.frequency.value = 4.6; vib.connect(depth); vib.start(t); vib.stop(t + 4);
    [[1, "sine", 1], [1.5, "sine", 0.28], [2.01, "triangle", 0.12]].forEach(function (p) {
      var o = ctx.createOscillator(), g = gain(p[2]); o.type = p[1];
      o.frequency.setValueAtTime(128 * p[0], t);
      o.frequency.exponentialRampToValueAtTime(214 * p[0], t + 1.3);
      o.frequency.exponentialRampToValueAtTime(152 * p[0], t + 2.4);
      o.frequency.exponentialRampToValueAtTime(98 * p[0], t + 3.7);
      depth.connect(o.frequency); chain(o, g, mix); o.start(t); o.stop(t + 3.9);
    });
    setTimeout(function () { try { back.disconnect(); echo.disconnect(); wet.disconnect(); } catch (e) { /* 已经断开了 */ } }, 7000);
  }

  // 海浪：一直响着的低噪声，音量慢慢一起一落
  function seaStart() {
    if (!on || sea || !seaWanted) return;
    var t = ctx.currentTime, s = source(true), f = filter("lowpass", 520, 0.3), g = gain(0.001);
    var lfo = ctx.createOscillator(), amount = gain(0.07), lfo2 = ctx.createOscillator(), amount2 = gain(170);
    lfo.frequency.value = 0.13; lfo2.frequency.value = 0.09;
    g.gain.setTargetAtTime(0.11, t, 1.2);
    chain(lfo, amount); amount.connect(g.gain); chain(lfo2, amount2); amount2.connect(f.frequency);
    chain(s, f, g, out); s.start(t); lfo.start(t); lfo2.start(t);
    sea = { stop: function () { g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2); [s, lfo, lfo2].forEach(function (n) { n.stop(ctx.currentTime + 1); }); sea = null; } };
  }

  function set(want) {
    if (!AC) return false;
    on = !!want;
    if (on) { setup(); ctx.resume(); seaStart(); }
    else if (ctx) { if (sea) sea.stop(); ctx.suspend(); }
    return on;
  }
  document.addEventListener("visibilitychange", function () {
    if (!ctx || !on) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  window.Klang = {
    can: !!AC,
    toggle: function () { return set(!on); },
    isOn: function () { return on; },
    step: step, splash: splash, song: song,
    sea: function (want) { seaWanted = !!want; if (want) seaStart(); else if (sea) sea.stop(); },
    state: function () { return ctx ? ctx.state : "none"; }
  };
})();
