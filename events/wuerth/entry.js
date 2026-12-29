(() => {
  const versions = {
  "de": [
    "/events/wuerth/",
    "Ein Haus für ein Bild",
    "Künzelsau · Anselm Kiefer Pavillon · Eintritt frei"
  ],
  "en": [
    "/en/events/wuerth/",
    "One pavilion, one painting",
    "Künzelsau · Anselm Kiefer Pavilion · Free entry"
  ],
  "zh": [
    "/zh/events/wuerth/",
    "一整座展馆，只为一幅画",
    "Künzelsau · 安塞尔姆·基弗展馆 · 免费参观"
  ]
};
  const root = document.getElementById('root');
  if (!root) return;
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/events/wuerth/entry.css';
  document.head.append(style);
  function mount() {
    const hero = root.querySelector('main.consensus-main .hero');
    if (!hero || document.getElementById('pavilion-entry')) return;
    const [url, title, summary] = versions[document.documentElement.lang.split('-')[0]] || versions.de;
    const a = document.createElement('a');
    a.id = 'pavilion-entry';
    a.href = url;
    a.innerHTML = '<img src="/events/wuerth/poster.jpg" loading="lazy" alt="" width="90" height="102"><span><small lang="en">Parents &amp; Kids · Events &nbsp; 01</small><b></b><em></em></span><i aria-hidden="true">→</i>';
    a.querySelector('b').textContent = title;
    a.querySelector('em').textContent = summary;
    hero.after(a);
  }
  new MutationObserver(mount).observe(root, {childList:true,subtree:true});
  mount();
})();
