(() => {
  const root = document.getElementById('root');
  if (!root) return;
  const titles = {
    de:['Familienbäckerei · 01','Vanille-Kipferl','Ein altes Rezept in sechs Bildern · Deutsch und Chinesisch · Mit Druckvorlage'],
    zh:['亲子烘焙 · 01','香草杏仁月牙酥','一张老剪报，六步做出小月亮 · 中德双语图解 · 可打印'],
    en:['Family baking · 01','Vanillekipferl','Vanilla crescents in six steps · Recipe in Chinese and German · Printable card']
  };
  function mount() {
    const hero = root.querySelector('main.consensus-main .hero');
    if (!hero || document.getElementById('kipferl-entry')) return;
    const lang = document.documentElement.lang.split('-')[0];
    const [label,title,detail] = titles[lang] || titles.de;
    const link = document.createElement('a');
    link.id = 'kipferl-entry';
    link.href = '/backen/vanillekipferl/?from=' + lang;
    link.innerHTML = '<img src="/backen/vanillekipferl/kipferl.webp" loading="lazy" alt="" width="134" height="86"><span><small></small><b></b><em></em></span><i aria-hidden="true">→</i>';
    link.querySelector('small').textContent = label;
    link.querySelector('b').textContent = title;
    link.querySelector('em').textContent = detail;
    hero.after(link);
  }
  new MutationObserver(mount).observe(root,{childList:true,subtree:true});
  mount();
})();
