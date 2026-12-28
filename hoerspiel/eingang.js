(()=>{
 const texts={
  de:['Grimms Märchenbühne','Die Bremer Stadtmusikanten','Deutsch · 30 Minuten · Zum Vorlesen mit Musik und Geräuschen'],
  en:['Grimm’s story theatre','The Bremen Town Musicians','German · 30 minutes · Read along with music and sound effects'],
  zh:['格林童话亲子剧场','不来梅的城市乐手','德语 · 30 分钟 · 跟着配乐和音效一起读']
 };
 function mount(){
  const target=document.querySelector('main.consensus-main .hero');
  if(!target||document.getElementById('bremen-link'))return;
  const [title,name,detail]=texts[document.documentElement.lang.split('-')[0]]||texts.de;
  const a=document.createElement('a');a.id='bremen-link';a.href='/hoerspiel/';
  a.innerHTML='<img alt="" width="134" height="86" loading="lazy" src="/hoerspiel/cover.webp"><span><small>'+title+'</small><b>'+name+'</b><em>'+detail+'</em></span><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  target.after(a)
 }
 const style=document.createElement('style');style.textContent=`
 #bremen-link{margin:0 0 12px;display:flex;align-items:center;gap:22px;border-radius:22px;padding:12px 26px 12px 12px;background:#153e39;color:#fff9e9;text-decoration:none}
 #bremen-link:hover{background:#1e4d44}
 #bremen-link img{border-radius:14px;object-fit:cover}#bremen-link span{display:grid;gap:3px}
 #bremen-link b{font:500 26px/1.1 Newsreader,Georgia,serif;letter-spacing:-.02em}
 #bremen-link small{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#ffe09f;font-weight:700}
 #bremen-link em{font-size:13px;font-style:normal;line-height:1.45;color:#d4e4de}
 #bremen-link svg{margin-left:auto;flex-shrink:0;color:#ffdc94}
 @media(max-width:600px){#bremen-link{gap:12px;padding:12px;border-radius:16px}#bremen-link b{font-size:20px;line-height:1.12}#bremen-link small{font-size:10px;letter-spacing:.6px}#bremen-link em{font-size:11px}#bremen-link img{width:75px;height:93px;object-position:30% 50%;border-radius:10px}#bremen-link svg{width:18px}}
 @media(max-width:375px){#bremen-link img{width:56px}#bremen-link svg{display:none}}
 @media print{#bremen-link{display:none}}
 `;document.head.append(style);
 const root=document.getElementById('root');if(!root)return;
 const obs=new MutationObserver(mount);obs.observe(root,{childList:true,subtree:true});mount()
})();
