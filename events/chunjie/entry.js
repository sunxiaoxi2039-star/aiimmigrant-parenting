(() => {
 const root = document.getElementById('root');
 if (!root) return;
 const t = {
  de:['/events/chunjie/','Chinesisches Neujahr in Deutschland 2027','23 Städte · 38 Termine zum chinesischen Neujahr · Mit Karte'],
  en:['/en/events/chunjie/','Lunar New Year in Germany 2027','23 cities · 38 dates · Explore the map'],
  zh:['/zh/events/chunjie/','2027 德国春节地图','23 城 · 38 场 · 带孩子看舞狮、逛灯会、做手工']
 };
 const style = document.createElement('link');
 style.rel='stylesheet';style.href='/events/chunjie/entry.css';
 document.head.append(style);
 function mount(){
  const target=root.querySelector('main.consensus-main .hero');
  if (!target || document.getElementById('chunjie-entry')) return;
  const [url,title,body]=t[document.documentElement.lang.split('-')[0]]||t.de;
  const a=document.createElement('a');
  a.id='chunjie-entry';a.href=url;
  a.innerHTML='<img alt="" width="134" height="86" loading="lazy" src="/events/chunjie/kirchhausen.jpg"><span><small lang="en">Parents &amp; Kids · Events &nbsp; 02</small><b></b><em></em><em class="credit">Kirchhausen · © Bildtechnik Braendle 2018 · CC BY-SA 4.0</em></span><i aria-hidden="true">→</i>';
  a.querySelector('b').textContent=title;a.querySelector('em').textContent=body;
  target.after(a);
 }
 new MutationObserver(mount).observe(root,{childList:true,subtree:true});mount();
})();
