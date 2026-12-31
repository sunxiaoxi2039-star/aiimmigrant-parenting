// 广播剧的播放：点哪一场就从哪一场响，听完这一场自己停；听到哪儿只记在这个浏览器里（钥匙和公开版一样，旧位置接得上）。
(() => {
  "use strict";
  const T = JSON.parse(document.body.dataset.worte), alle = [];
  const uhr = (n) => [Math.floor(n / 60), Math.floor(n % 60)].map((v) => String(v).padStart(2, "0")).join(":");
  const lesen = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const merken = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 不让存就不存 */ } };
  document.querySelectorAll(".folge").forEach((el, j) => {
    const ton = el.querySelector("audio"), $ = (s) => el.querySelector(s), links = [...el.querySelectorAll(".szenen a")], ab = links.map((a) => Number(a.dataset.ab)), KEY = `grimms-position-v1-${j}`;
    const play = $(".play"), stelle = $(".stelle"), meldung = $(".meldung"), name = el.querySelector("h2").firstChild.textContent.trim();
    let at = Math.min(1795, Math.max(0, Number(lesen(KEY)) || 0)), will = false, bis = Infinity, warum = "", zieht = false, gemerkt = 0, warte = 0, springt = null;
    if (at < 5) at = 0;
    const szene = (t) => { let n = 0; while (n + 1 < ab.length && ab[n + 1] <= t + 0.25) n++; return n; };
    const dauer = () => el.querySelector(".dauer input:checked").value;
    const grenze = () => { const d = dauer(); bis = d === "szene" ? ab[szene(at) + 1] ?? Infinity : d === "viertel" ? at + 900 : Infinity; warum = d === "szene" ? T.fertig : T.zeit; };
    const sag = (text) => { meldung.textContent = text; };
    function malen() {
      const n = szene(at);
      $(".an").textContent = uhr(at); if (!zieht) stelle.value = String(Math.round(at));
      stelle.setAttribute("aria-valuetext", `${T.szene.replace("{n}", n + 1)}, ${uhr(at)}`);
      $(".jetzt").textContent = `${n + 1}. ${links[n].querySelector("span").textContent}`;
      links.forEach((a, i) => (i === n ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current")));
      play.classList.toggle("an", will); play.setAttribute("aria-label", will ? T.pause : at > 5 ? T.weiter : T.los); el.classList.toggle("laeuft", will);
    }
    // iPhone：还没拿到长度以前改位置不算数。先记着，拿到了再跳；跳过去之前别把旧位置写回来
    function hin() { if (springt === null || ton.readyState < 1) return; try { if (Math.abs(ton.currentTime - springt) > 0.3) ton.currentTime = springt; } catch { /* 下一次事件再试 */ } }
    const da = () => springt !== null && Math.abs(ton.currentTime - springt) < 2 && !ton.seeking;
    function halt(text = "") { will = false; clearTimeout(warte); ton.pause(); merken(KEY, String(at >= 1795 ? 0 : at)); sag(text); malen(); }
    function los() {
      for (const one of alle) if (one.ton !== ton) one.halt();
      will = true; springt = at; grenze(); sag(""); if (ton.error) ton.load(); hin(); malen();
      clearTimeout(warte); warte = setTimeout(() => { if (will && ton.readyState < 3) sag(T.laedt); }, 900);
      const lauf = ton.play(); lauf?.catch((e) => { if (will && e?.name !== "AbortError") halt(ton.error ? T.fehler : T.tippen); });
      if ("mediaSession" in navigator) try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: name, artist: "Grimms Märchenbühne", artwork: [{ src: el.querySelector("img").src, type: "image/webp" }] });
        for (const [k, f] of Object.entries({ play: los, pause: () => halt(), previoustrack: () => zu(ab[Math.max(0, szene(at) - 1)]), nexttrack: () => zu(ab[Math.min(9, szene(at) + 1)]), seekbackward: () => zu(at - 10), seekforward: () => zu(at + 10) })) navigator.mediaSession.setActionHandler(k, f);
      } catch { /* 老浏览器没有 */ }
    }
    function zu(t, spielen = will) { at = Math.min(1798, Math.max(0, t)); springt = at; hin(); if (spielen) los(); else { merken(KEY, String(at)); sag(""); malen(); } }
    ["loadedmetadata", "canplay", "seeked", "durationchange"].forEach((e) => ton.addEventListener(e, () => { hin(); }));
    ton.addEventListener("playing", () => { clearTimeout(warte); if (meldung.textContent === T.laedt) sag(""); });
    ton.addEventListener("waiting", () => { if (will) { clearTimeout(warte); warte = setTimeout(() => { if (will) sag(T.laedt); }, 900); } });
    ton.addEventListener("timeupdate", () => {
      if (springt !== null) { if (!da()) { hin(); return; } springt = null; }
      if (!will || zieht) return;
      at = ton.currentTime;
      if (at >= bis - 0.15) { at = Math.min(bis, 1798); const text = warum; ton.pause(); springt = at; halt(text); return; }
      if (Math.abs(at - gemerkt) > 3) { gemerkt = at; merken(KEY, String(at)); }
      malen();
    });
    ton.addEventListener("ended", () => { at = 0; springt = 0; will = false; merken(KEY, "0"); sag(T.ende); malen(); });
    ton.addEventListener("pause", () => { if (will && !ton.ended && springt === null) halt(); }); // 锁屏、耳机、来电话按停的
    ton.addEventListener("error", () => { if (will) halt(T.fehler); });
    play.addEventListener("click", () => (will ? halt() : los()));
    $(".minus").addEventListener("click", () => zu(at - 10)); $(".plus").addEventListener("click", () => zu(at + 10));
    stelle.addEventListener("input", () => { zieht = true; at = Number(stelle.value); malen(); }); stelle.addEventListener("change", () => { zieht = false; zu(Number(stelle.value)); });
    el.querySelector(".dauer").addEventListener("change", () => { if (will) grenze(); });
    links.forEach((a, n) => a.addEventListener("click", (event) => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); zu(ab[n], true); }));
    ton.controls = false; ton.removeAttribute("controls"); $(".pult").hidden = false; el.classList.add("bereit"); springt = at || null; malen();
    if (at) sag(T.gemerkt.replace("{n}", szene(at) + 1));
    alle.push({ id: el.id, ton, halt, zu, ab, el });
  });
  // #musikanten-3：停在那一场上，等人点（浏览器不许自己响）
  function anker() {
    const [, id, n] = /^#(musikanten|aschenputtel)-(\d+)$/.exec(location.hash) ?? [], one = alle.find((x) => x.id === id);
    if (!one || !one.ab[n - 1] && n !== "1") return;
    one.zu(one.ab[n - 1], false); one.el.querySelector(".pult").scrollIntoView({ block: "center" });
  }
  addEventListener("hashchange", anker); anker();
  addEventListener("pagehide", () => alle.forEach((one) => { if (!one.ton.paused) one.halt(); }));
})();
