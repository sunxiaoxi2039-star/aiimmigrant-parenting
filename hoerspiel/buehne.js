"use strict";
(()=>{
const $=id=>document.getElementById(id);
const a=$('sound'), {chapters,lines,names}=story;
const time=n=>[Math.floor(n/60),Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':');
const num=n=>String(n).padStart(2,'0');
let ready=true,want=false,reader=false,at=0,scene=0,visible=-1,until=0,slide=false,waiting=false,choice=null,utter=null,busy=false,spoken=-1,wake=null;
let synth;try{synth=window.speechSynthesis}catch{}
function localVoice(){
 try{return synth?.getVoices().filter(v=>v.localService&&/^de(-|_|$)/i.test(v.lang)).sort((l,r)=>Number(r.default)-Number(l.default))[0]||null}catch{return null}
}
function check(){
 const has=!!localVoice(); $('device').hidden=!has;$('device').style.display=has?'':'none';
 $('family').classList.toggle('primary',!has);
 $('hint').textContent=has?'„Gerät liest vor“ nutzt die deutsche Vorlesefunktion dieses Geräts. Beim Selbstvorlesen hört ihr Musik und Geräusche zum Text.':'Keine deutsche Stimme verfügbar? Öffnet die Seite in Safari oder Chrome mit einer installierten deutschen Stimme. „Selbst vorlesen“ spielt nur die Musik und Geräusche.';
}
check(); synth?.addEventListener?.('voiceschanged',check);setTimeout(check,900);
function el(tag,txt){const x=document.createElement(tag);x.textContent=txt;return x}
const rows=chapters.map(([t,title],i)=>{
 const btn=el('button','');btn.className='row';btn.append(el('span',num(i+1)),el('strong',title),el('time',time(t)));
 btn.querySelector('strong').style.fontWeight='inherit';
 btn.insertAdjacentHTML('beforeend','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 4 13 8-13 8Z"/></svg>');
 btn.setAttribute('aria-label','Szene '+(i+1)+' auswählen. '+title);
 btn.onclick=()=>{if(!$('buehne').hidden){seek(t);$('buehne').scrollIntoView()}else{at=t;paint(t);$('notice').textContent='Szene '+(i+1)+' ausgewählt. Jetzt oben die Vorleseart wählen.';$('notice').scrollIntoView({block:'center'})}};
 $('list').append(btn);return btn
});
const paras=[];let last=0;
lines.forEach(([t,k,x,n],i)=>{
 if(n!==last){last=n;const h=el('h2',num(n)+'  ·  '+chapters[n-1][1]);h.id='sz'+n;$('script').append(h)}
 const p=el('p','');if(k==='@')p.className='sound';else p.append(el('b',names[k]));p.append(el('span',x));paras.push(p);$('script').append(p)
});
function book(here){
 $('book').showModal(); const cur=paras[Math.max(0,visible)];
 if(here){cur.style.background='#f4ddac';cur.scrollIntoView({block:'center'});$('book').onclose=()=>cur.style.background=''}else $('book').scrollTop=0
}
$('read').onclick=()=>book(false);$('openbook').onclick=()=>book(true);$('close').onclick=()=>$('book').close();
function paint(t){
 if(!slide)$('pos').value=t;
 $('at').textContent=time(t);$('pos').setAttribute('aria-valuetext',time(t)+' von 30 Minuten');
 let j=0;while(j+1<lines.length&&lines[j+1][0]<=t+.0001)j++;
 if(visible!==j){visible=j;const [,k,words,n]=lines[j];scene=n-1;
  $('now').textContent=chapters[scene][1];$('kicker').textContent='Szene '+num(n)+' von 10';
  $('speaker').textContent=names[k];$('words').textContent=words;
  const next=lines[j+1];$('next').textContent=next?'Danach · '+names[next[1]]+'  —  '+next[2].slice(0,48).trim()+(next[2].length>48?'…':''):'Gute Nacht.';
  rows.forEach((b,i)=>i===scene?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
 }
 return j;
}
function state(){
 $('play').classList.toggle('active',want);
 $('play').setAttribute('aria-label',want?'Pause':'Abspielen');
 $('mode').textContent=reader?'Gerät liest vor':'Selbst vorlesen';
}
const parts=a.getAttribute('data-parts')==='1';
let part=0,base=0,offset=null,playId=0;
function locate(t){
 let j=0;while(j+1<chapters.length&&chapters[j+1][0]<=t+.0001)j++;
 return parts?j:0;
}
function position(t){
 const j=locate(t), change=part!==j||a.error;
 part=j;base=chapters[j][0];offset=Math.max(0,t-base);
 const url=parts?'audio/bremen-'+num(part+1)+'.mp3':'../bremen.m4a';
 if(change){++playId;a.src=url;}
 $('direct').href=url;
 if(a.readyState>=1){try{a.currentTime=offset;offset=null}catch{}}
 else if(offset<.001)offset=null;
}
a.addEventListener('loadedmetadata',()=>{
 if(offset!==null){try{a.currentTime=offset;offset=null}catch{}}
});
a.addEventListener('error',()=>{if(want){stop('Musik konnte nicht geladen werden. Noch einmal auf Wiedergabe tippen oder die Tonspur direkt öffnen.');$('direct').hidden=false}});
a.addEventListener('waiting',()=>{if(want&&!waiting)$('msg').textContent='Musik lädt …'});
a.addEventListener('playing',()=>{if($('msg').textContent==='Musik lädt …')$('msg').textContent=''});
function cancelRead(){
 if(utter){utter.onend=utter.onerror=null;utter=null;try{synth.cancel()}catch{}}
 waiting=busy=false;spoken=-1;
}
function stop(message=''){
 want=false;playId++;a.pause();cancelRead();state();$('msg').textContent=message;
 if(wake){wake.release().catch(()=>{});wake=null}
}
async function keepAwake(){
 if(wake||!navigator.wakeLock||document.hidden)return;
 try{const lock=await navigator.wakeLock.request('screen');if(!want){await lock.release();return}wake=lock;lock.addEventListener('release',()=>{if(wake===lock)wake=null})}catch{}
}
function failure(){stop('Die Vorlesefunktion ist nicht verfügbar. Über „Modus wechseln“ könnt ihr selbst weiterlesen.')}
function nextRead(i){
 if(!reader||busy||spoken===i||!want||!choice)return;
 spoken=i;const [t,k,text]=lines[i];if(k==='@')return;
 if(!synth||!choice.localService||typeof SpeechSynthesisUtterance==='undefined'){failure();return}
 const u=new SpeechSynthesisUtterance(text);u.lang=choice.lang;u.voice=choice;
 u.pitch=({N:1,E:.87,H:1.04,K:.98,G:1.14})[k];
 const slot=(lines[i+1]?.[0]??1800)-t;
 const estimate=(text.split(/\s+/).length*.34+text.length*.011+.23)/Math.max(.5,slot-.26);
 u.rate=Math.max(.87,Math.min(1.09,estimate));
 busy=true;utter=u;
 u.onend=()=>{if(u!==utter)return;busy=false;utter=null;
  if(waiting&&want){waiting=false;a.play().catch(()=>stop('Zum Fortsetzen auf Wiedergabe tippen.'))}
 };
 u.onerror=()=>{if(u===utter)failure()};
 try{synth.speak(u)}catch{failure()}
 setTimeout(()=>{if(u===utter&&want)failure()},Math.max(8000,slot*1700+3500))
}
function frame(){
 if(!want||slide||waiting||offset!==null||a.readyState<1||a.seeking)return;
 const t=Math.min((parts && part<9)?chapters[part+1][0]-.002:1800,base+a.currentTime);
 if(until>0&&t>=until){until=0;$('timer').value='0';stop('Schlummerzeit. Ihr könnt hier weiterhören.');paint(t);return}
 if(busy&&spoken>=0&&t+.012>=(lines[spoken+1]?.[0]??1800)){waiting=true;a.pause();return}
 at=t;nextRead(paint(t));
}
setInterval(frame,80);a.addEventListener('timeupdate',frame);
a.addEventListener('ended',()=>{
 if(parts&&part<9){
  const next=chapters[part+1][0];
  const halt=until>0&&next+.1>=until;
  const run=want;want=false;cancelRead();at=next;position(at);paint(at);
  if(halt){until=0;$('timer').value='0';stop('Schlummerzeit. Ihr könnt hier weiterhören.');return}
  if(run)start();else state();return
 }
 at=1800;stop('Ende der Geschichte. Gute Nacht!');paint(at)});
a.addEventListener('pause',()=>{if(want&&!waiting&&!a.ended&&a.paused&&!slide&&a.readyState>0)stop('Wiedergabe pausiert.')});
function seek(to){
 const run=want;cancelRead();at=Math.min(1799.8,Math.max(0,to));const i=paint(at);
 if(reader&&lines[i][1]!=='@')at=lines[i][0];
 if(ready)position(at);paint(at);$('msg').textContent='';
 if($('timer').value!=='0')setTimer(); if(run)start();
}
function start(){
 if(!ready)return;
 if(at>=1799.9){at=0;position(0);paint(0)}
 if(reader&&!busy&&visible>=0&&lines[visible][1]!=='@'&&Math.abs(at-lines[visible][0])>.4){at=lines[visible][0];position(at)}
 if(a.error)position(at);want=true;$('direct').hidden=true;$('msg').textContent='';state();keepAwake();const thisPlay=++playId;
 const attempt=a.play();if(reader)nextRead(paint(at));
 if(attempt)attempt.catch(()=>{if(thisPlay===playId&&want&&!waiting){stop('Zum Fortsetzen erneut auf Wiedergabe tippen.');$('direct').hidden=false}});
}
function enter(useDevice){
 if('mediaSession' in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:'Die Bremer Stadtmusikanten · Vorlesen',artist:'Grimms Märchenbühne',artwork:[{src:new URL('../cover.webp',location.href).href,type:'image/webp'}]});for(const [k,f] of Object.entries({pause:()=>stop(),play:start,previoustrack:()=>$('back').click(),nexttrack:()=>$('forward').click()}))navigator.mediaSession.setActionHandler(k,f)}catch{}}


 choice=useDevice?localVoice():null;
 if(useDevice&&!choice){check();$('notice').textContent='Keine lokale deutsche Vorlesestimme verfügbar.';return}
 reader=useDevice;$('family').disabled=$('device').disabled=true;
 $('family').disabled=$('device').disabled=false;
 if(!ready)return;
 $('notice').textContent='';$('buehne').hidden=false;document.body.classList.add('live');
 seek(at);state();$('buehne').scrollIntoView();start()
}
$('device').onclick=()=>enter(true);$('family').onclick=()=>enter(false);
$('play').onclick=()=>want?stop():start();
$('switch').onclick=()=>{stop();$('buehne').hidden=true;document.body.classList.remove('live');$('notice').textContent='Weiter ab '+time(at);window.scrollTo(0,0)};
$('back').onclick=()=>seek(chapters[Math.max(scene-1,0)][0]);$('forward').onclick=()=>seek(chapters[Math.min(scene+1,9)][0]);
$('minus').onclick=()=>seek(at-10);$('plus').onclick=()=>seek(at+10);$('restart').onclick=()=>seek(0);
$('pos').oninput=e=>{slide=true;paint(+e.target.value)};
$('pos').onchange=e=>{slide=false;seek(+e.target.value)};
$('pos').onpointercancel=()=>{slide=false;paint(at)};
function setTimer(){const m=+$('timer').value;until=m===-1?(chapters[scene+1]?.[0]??1800):m?Math.min(1800,at+m*60):0;
 $('msg').textContent=until?'Pause bei '+time(until):''}
$('timer').onchange=setTimer;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&want&&reader){stop('Zum Vorlesen die Seite geöffnet lassen.')}else if(!document.hidden&&want)keepAwake()});
window.addEventListener('pagehide',()=>stop());
if('mediaSession' in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:'Die Bremer Stadtmusikanten',artist:'Grimms Märchenbühne',artwork:[{src:new URL('../cover.webp',location.href).href,type:'image/webp'}]});for(const [k,f] of Object.entries({pause:()=>stop(),play:start,previoustrack:()=>$('back').click(),nexttrack:()=>$('forward').click()}))navigator.mediaSession.setActionHandler(k,f)}catch{}}
})();
