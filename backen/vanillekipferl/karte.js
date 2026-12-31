(() => {
  const root = document.documentElement;
  const buttons = Array.from(document.querySelectorAll('button[data-lang]'));
  const all = Array.from(document.querySelectorAll('input[type="checkbox"]'));
  const readings = {i:document.querySelector('#stock'),s:document.querySelector('#count')};
  const key = 'parenting.vanillekipferl.1';
  const base = new URLSearchParams(location.search).get('from');
  const home = document.querySelector('#home');
  home.href = base === 'de' ? '/' : base === 'en' ? '/en/' : '/zh/';
  function mode(name) {
    root.dataset.mode = name;
    root.lang = name === 'de' ? 'de' : 'zh-Hans';
    buttons.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.lang === name)));
    if (!base) home.href = name === 'de' ? '/' : '/zh/';
  }
  buttons.forEach(btn=>btn.addEventListener('click',()=>mode(btn.dataset.lang)));
  function refresh() {
    const checked = all.filter(x=>x.checked).map(x=>x.name);
    for(const [type,display] of Object.entries(readings)) {
      const n = checked.filter(name=>name.startsWith(type)).length;
      display.value = n + ' / 6';
      if (type === 's') {
        document.querySelector('#progress').value = n;
        document.querySelector('#celebrate').hidden = n !== 6;
      }
    }
    try {
      if(checked.length) localStorage.setItem(key,JSON.stringify(checked));
      else localStorage.removeItem(key);
    } catch { /* The checklist also works without storage. */ }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if(Array.isArray(saved)) all.forEach(box=>{box.checked=saved.includes(box.name)});
  } catch { /* Start with an unmarked recipe. */ }
  all.forEach(box=>box.addEventListener('change',refresh));
  document.querySelector('#reset').addEventListener('click',()=>{
    if(all.some(box=>box.checked) && confirm('清空这张卡上的所有勾选？\nAlle Häkchen auf dieser Karte löschen?')) {
      all.forEach(box=>{box.checked=false});
      refresh();
    }
  });
  refresh();
})();
