(()=>{
 const texts={
  de:['Grimms Märchenbühne','Zwei Märchen zum Anhören','Deutsch · 2 × 30 Minuten · Stadtmusikanten & Aschenputtel'],
  en:['Grimm’s story theatre','Two fairy tales to listen to','German · 2 × 30 minutes · Bremen Town Musicians & Cinderella'],
  zh:['格林童话亲子剧场','两集德语有声童话','每集 30 分钟 · 不来梅的城市乐手与灰姑娘']
 };
 function mount(){
  const target=document.querySelector('main.consensus-main .hero');
  if(!target||document.getElementById('bremen-link'))return;
  const [title,name,detail]=texts[document.documentElement.lang.split('-')[0]]||texts.de;
  const a=document.createElement('a');a.id='bremen-link';a.href='/hoerspiel/';
  a.innerHTML='<img alt="" width="134" height="86" loading="lazy" src="/hoerspiel/cover.webp"><span><small>'+title+'</small><b>'+name+'</b><em>'+detail+'</em></span><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  target.after(a)
 }
 const style=document.createElement('link');style.rel='stylesheet';style.href='/hoerspiel/eingang.css?v=20261228';document.head.append(style);
 const root=document.getElementById('root');if(!root)return;
 const obs=new MutationObserver(mount);obs.observe(root,{childList:true,subtree:true});mount()
})();
