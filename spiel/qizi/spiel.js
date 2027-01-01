
"use strict";
const $=id=>document.getElementById(id);
const LSP="qz2_prog", LSS="qz2_start", LST="qz2_task_";
/* 存档读写保护(只加保护,键名和格式不变):
   隐私模式下 localStorage 可能一碰就抛错,存满了写入也会抛错,存档内容也可能被写坏。
   一律兜住:读不到或读到坏数据就回默认值,写不进去就只留在内存里,绝不让页面白屏。 */
const LS={
  get(k){try{return localStorage.getItem(k);}catch(e){return null;}},
  set(k,v){try{localStorage.setItem(k,v);return true;}catch(e){return false;}},
  del(k){try{localStorage.removeItem(k);}catch(e){}},
  /* 读一个 JSON 对象;不是对象(坏数据、数组、数字、字符串)一律当没有 */
  obj(k){try{const v=JSON.parse(localStorage.getItem(k));return v&&typeof v==="object"&&!Array.isArray(v)?v:null;}catch(e){return null;}}
};
let prog=LS.obj(LSP)||{};
/* 存档单一真源:3D 世界(world3d.html 的 dojoCredit)和本引擎各持一份 prog 内存副本、都整体写同一个键。
   写前先把磁盘上已为 true 的键并进来,读入口(openChapter/openLevel)也同步一次,谁也抹不掉谁。 */
function syncProg(){const d=LS.obj(LSP);if(d)Object.keys(d).forEach(k=>{if(d[k])prog[k]=true;});}
function persistProg(){syncProg();return LS.set(LSP,JSON.stringify(prog));}
/* 一次性存档迁移:ch32/33/34 十七关点杀题棋理错误(白棋用对角"连接",围棋里不成立),
   已整章重造 6/5/6 关 → 8/8/8 关。关卡键是"章内序号",章长变了老进度会错位,
   会让重造后的演示课直接显示已通关。所以清掉这三章的旧进度,让孩子重新走一遍(内容是新的)。 */
(function(){
  const MK="qz_mig_w1_2026";
  try{
    if(localStorage.getItem(MK))return;
    let n=0;
    Object.keys(prog).forEach(k=>{ if(/^c3[234]l\d+$/.test(k)||/^c5[1234]l\d+$/.test(k)){ delete prog[k]; n++; } });
    if(n){ localStorage.setItem(LSP,JSON.stringify(prog)); console.log('[迁移] 清理旧点杀章进度',n,'条'); }
    localStorage.setItem(MK,"1");
  }catch(e){}
})();
/* 90 天日历起点:没有、读不到或不是正常时间戳,都按「今天是第 1 天」算 */
const dayIdx=(()=>{
  let st=+LS.get(LSS);
  if(!isFinite(st)||st<=0){st=Date.now();LS.set(LSS,st);}
  const d=Math.min(90, Math.floor((Date.now()-st)/864e5)+1);
  return isFinite(d)&&d>=1?d:1;
})();
let soundOn=true, lastMsg="", koPt=null, passCnt=0, capMe=0, capAI=0;

function nbrs(c,r,N){const a=[];if(c>0)a.push([c-1,r]);if(c<N-1)a.push([c+1,r]);if(r>0)a.push([c,r-1]);if(r<N-1)a.push([c,r+1]);return a;}
function groupLibs(g,c,r){
  const N=g.length,color=g[c][r],seen=new Set([c+","+r]),libs=new Set(),st=[[c,r]],stones=[];
  while(st.length){const[x,y]=st.pop();stones.push([x,y]);
    for(const[nx,ny]of nbrs(x,y,N)){const k=nx+","+ny;
      if(g[nx][ny]===0)libs.add(k);
      else if(g[nx][ny]===color&&!seen.has(k)){seen.add(k);st.push([nx,ny]);}}}
  return{stones,libs};
}
const clone=g=>g.map(c=>c.slice());
function tryPlace(g,c,r,color){
  if(g[c][r]!==0)return{ok:false};
  const N=g.length,g2=clone(g);g2[c][r]=color;const captured=[];
  for(const[nx,ny]of nbrs(c,r,N)){
    if(g2[nx][ny]===3-color){const gr=groupLibs(g2,nx,ny);
      if(gr.libs.size===0)for(const[sx,sy]of gr.stones){if(g2[sx][sy]!==0){g2[sx][sy]=0;captured.push([sx,sy]);}}}}
  if(groupLibs(g2,c,r).libs.size===0)return{ok:false,suicide:true};
  return{ok:true,g2,captured};
}
function groupsOf(g,color){
  const N=g.length,seen=new Set(),out=[];
  for(let c=0;c<N;c++)for(let r=0;r<N;r++)
    if(g[c][r]===color&&!seen.has(c+","+r)){const gr=groupLibs(g,c,r);
      gr.stones.forEach(([x,y])=>seen.add(x+","+y));out.push(gr);}
  return out;
}
const k2p=k=>k.split(",").map(Number);

/* ---------- 课程数据：6 章 × 学玩练考 ---------- */
const CH=[
{id:1,emo:"🎈",name:"气球村 · 什么是气",color:"#56A95C",levels:[
 {t:"demo",ic:"🎬",name:"看一看",size:5,
  script:[["say","看，棋子站在线的十字路口上，像小兔子站在小路口。",2600],["place",2,2,1],
   ["libs",2,2,"它身边的空路口，是它的气，像一个个小气球，帮它呼吸。",3000],
   ["say","有气球，棋子就能大口呼吸，稳稳地活着。",2600],
   ["say","气球全被戳破，棋子就没法呼吸，会被请下棋盘。",2800],
   ["say","站在中间，四个气球围着它，就像朋友多，更安心。",2800],
   ["clear"],["place",0,4,1,400],["libs",0,4,"躲到角落，气球只剩两个，朋友少了，就要多小心哦。",3000],
   ["say","只要还有一个气球，就还有一个办法。",2600]]},
 {t:"lib",ic:"🎮",name:"试一试",size:5,stones:[[2,2,1]],origin:[2,2],guided:true,
  intro:"来帮这颗黑棋数一数，把它的气球一个一个点亮吧！",why:"气都在棋子的上、下、左、右",
  winText:"四个气球都找到了！你数得又慢又仔细，真棒。先看一看，数一数，再动手，不容易错。",hintText:"找不到啦？摸摸它的上、下、左、右，气球就藏在那里。"},
 {t:"lib",ic:"✏️",name:"练一练",size:5,stones:[[0,2,1]],origin:[0,2],
  intro:"这颗棋子站到了边边上，帮它找找，还剩几个气球？",why:"站在边上，有一边是墙，气球只剩三个，比中间少一个。",
  winText:"三个，全找到了！你越找越熟练了呢。站在边上，有一边是墙，气球只剩三个，比中间少一个。"},
 {t:"lib",ic:"✏️",name:"再练练",size:5,stones:[[4,4,1]],origin:[4,4],
  intro:"角落里也有一颗棋子，它的气球躲在哪里？点点看！",why:"角落有两面墙，气球只剩两个，呼吸最少，最要小心。",
  winText:"两个都被你找到了！小眼睛看得真仔细。去哪里之前，先看看那里安不安全。"},
 {t:"pick",ic:"🏅",name:"小考验",size:5,stones:[[0,0,1],[4,2,1],[2,2,1]],answer:[0,0],pickColor:1,
  intro:"三颗黑棋在等你，谁的气球最少、最需要帮忙？点点它。",
  why:"角落的棋子只有两个气球，呼吸最少，所以最需要小心。",
  winText:"找对啦！你把学过的都用上了，越想越会想。先去帮最需要帮忙的那一个。"}]},
];
const FLAT=[]; CH.forEach(ch=>ch.levels.forEach((lv,i)=>{lv.key="c"+ch.id+"l"+(i+1); lv.ch=ch; FLAT.push(lv);}));

/* ---------- 画板 ---------- */
const cv=$("bd"),cx=cv.getContext("2d");
let cur=null,B=null,marks=[],lastMove=null,busy=false,over=false,found=[],wrong=0,dblStep=0;
let pvp=false,turn=1,hist=[],rev=null,demoTok=null,demoDone=false;
let cssSize=0,pad=0,cell=0;
function layout(){
  const N=cur.size;
  cssSize=Math.max(260,Math.min(window.innerWidth-36,430));
  const dpr=window.devicePixelRatio||1;
  cv.style.width=cssSize+"px";cv.style.height=cssSize+"px";
  cv.width=cssSize*dpr;cv.height=cssSize*dpr;cx.setTransform(dpr,0,0,dpr,0,0);
  cell=cssSize/(N+0.4); pad=(cssSize-cell*(N-1))/2; draw();
}
const px=i=>pad+i*cell;
function draw(){
  const N=cur.size;
  cx.fillStyle="#E9C37E";cx.fillRect(0,0,cssSize,cssSize);
  cx.strokeStyle="#8a6b3f";cx.lineWidth=1.5;
  for(let i=0;i<N;i++){
    cx.beginPath();cx.moveTo(px(0),px(i));cx.lineTo(px(N-1),px(i));cx.stroke();
    cx.beginPath();cx.moveTo(px(i),px(0));cx.lineTo(px(i),px(N-1));cx.stroke();}
  if(N===7){cx.fillStyle="#8a6b3f";cx.beginPath();cx.arc(px(3),px(3),4,0,7);cx.fill();}
  const R=cell*0.44;
  for(let c=0;c<N;c++)for(let r=0;r<N;r++){
    const v=B[c][r];if(!v)continue;
    const X=px(c),Y=px(r),gr=cx.createRadialGradient(X-R*.35,Y-R*.35,R*.15,X,Y,R);
    if(v===1){gr.addColorStop(0,"#666");gr.addColorStop(1,"#0a0a0a");}
    else{gr.addColorStop(0,"#fff");gr.addColorStop(1,"#cfcfcf");}
    cx.fillStyle=gr;cx.beginPath();cx.arc(X,Y,R,0,7);cx.fill();
    if(v===2){cx.strokeStyle="#aaa";cx.lineWidth=1;cx.stroke();}}
  for(const m of marks){
    const X=px(m.c),Y=px(m.r);
    if(m.t==="lib"){cx.fillStyle="#56A95C";cx.beginPath();cx.arc(X,Y,cell*.22,0,7);cx.fill();
      cx.fillStyle="#fff";cx.font="bold "+(cell*.26)+"px sans-serif";cx.textAlign="center";cx.textBaseline="middle";cx.fillText("气",X,Y);}
    else if(m.t==="hint"){cx.strokeStyle="#E8924A";cx.lineWidth=4;cx.setLineDash([6,5]);
      cx.beginPath();cx.arc(X,Y,cell*.38,0,7);cx.stroke();cx.setLineDash([]);
      cx.font=(cell*.5)+"px sans-serif";cx.textAlign="center";cx.fillText("👆",X+cell*.45,Y-cell*.35);}
    else if(m.t==="cand"){cx.strokeStyle="#5B8DD9";cx.lineWidth=4;cx.setLineDash([2,4]);
      cx.beginPath();cx.arc(X,Y,cell*.38,0,7);cx.stroke();cx.setLineDash([]);}
    else if(m.t==="warn"){cx.font=(cell*.55)+"px sans-serif";cx.textAlign="center";cx.textBaseline="middle";cx.fillText("⚡",X,Y-cell*.55);}
    else if(m.t==="house"){cx.font=(cell*.5)+"px sans-serif";cx.textAlign="center";cx.textBaseline="middle";cx.fillText("🏠",X,Y);}}
  if(lastMove){const[c,r,v]=lastMove;
    cx.strokeStyle=v===1?"#fff":"#333";cx.lineWidth=2.5;
    cx.beginPath();cx.arc(px(c),px(r),R*.45,0,7);cx.stroke();}
}

/* ---------- 声音 ---------- */
/* 配音红线:只播预生成的 mp3。没有 mp3 的句子一律静默(字幕照出、流程照走),
   不再回落浏览器机器朗读;选机器嗓音的函数和家长区的音色下拉也一并去掉。
   下面仅剩的 speechSynthesis.cancel() 只用来掐掉别处可能残留的机器音,不会出声。 */
let VOMAP=null,VOID=null,curAudio=null;
/* 语音语言：zh / en / de（localStorage 键 qz_lang，与 3D 版共用） */
let LANG=LS.get("qz_lang")||"zh";
if(LANG!=="zh"&&LANG!=="en"&&LANG!=="de")LANG="zh";
/* 手机音频解锁：首次触摸前 say() 直接丢弃；首次 pointerdown 播一次静音 */
let audioUnlocked=false;
window.addEventListener("pointerdown",()=>{
  if(audioUnlocked)return;audioUnlocked=true;
},{once:true,capture:true});
function loadVO(j){if(!j||!j.lines)return;VOMAP={};VOID={};
  Object.entries(j.lines).forEach(([id,o])=>{VOID[id]=o;if(o.lang==="zh")VOMAP[o.text]=o;});}
if(window.VOICE_MANIFEST)loadVO(window.VOICE_MANIFEST);
function playVO(f){try{if(!curAudio)curAudio=new Audio();curAudio.pause();curAudio.src="stimme/"+f;
  curAudio.play().catch(()=>{});try{speechSynthesis.cancel();}catch(e){}return true;}catch(e){return false;}}
/* 缺音频时静默:只停掉上一句(免得旧声音配新字幕),不出任何声音 */
function hush(){
  try{if(curAudio)curAudio.pause();}catch(e){}
  try{speechSynthesis.cancel();}catch(e){}}
/* 播放一条 manifest 行：非中文优先 line.tr[LANG].file；该语言有译文却没有 mp3 时静默；没有译文则回落中文 mp3 */
/* 文字三语:优先复用 manifest 里的 tr 译文(声画同源),短语走 QZ_T2 词典;找不到回落中文 */
function t2(x){
  if(LANG==="zh"||!x)return x;
  const l=VOMAP&&VOMAP[x];
  if(l&&l.tr&&l.tr[LANG]&&l.tr[LANG].text)return l.tr[LANG].text;
  const d=window.QZ_T2&&window.QZ_T2[x];
  return (d&&d[LANG])||x;
}
window.__t2=t2; /* qz-map 等外部渲染器共用 */
function playLine(line){
  if(!line)return false;
  if(LANG!=="zh"&&line.tr&&line.tr[LANG]){
    const tr=line.tr[LANG];
    if(tr.file&&playVO(tr.file))return true;
    if(tr.text){hush();return true;}
  }
  return line.file?playVO(line.file):false;
}
/* 合并态双声道互斥:开口前静掉 3D 世界的嘴,自己被打断由 __stop2D 提供 */
window.__stop2D=()=>{try{if(curAudio)curAudio.pause();}catch(e){}try{speechSynthesis.cancel();}catch(e){}};
function sayId(id){if(!soundOn||!audioUnlocked)return;if(VOID&&VOID[id]){window.__stop3D&&__stop3D();playLine(VOID[id]);}}
function say(t){if(!soundOn||!audioUnlocked)return;
  window.__stop3D&&__stop3D();
  if(VOMAP&&VOMAP[t]&&playLine(VOMAP[t]))return;
  hush();}
let actx=null;
function tone(seq){if(!soundOn)return;
  try{actx=actx||new(window.AudioContext||window.webkitAudioContext)();let t=actx.currentTime;
    for(const[f,d]of seq){const o=actx.createOscillator(),g=actx.createGain();
      o.frequency.value=f;o.type="triangle";o.connect(g);g.connect(actx.destination);
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.11,t+.025);
      g.gain.exponentialRampToValueAtTime(.001,t+d);
      o.start(t);o.stop(t+d);t+=d*.9;}}catch(e){}}
const sPlace=()=>tone([[440,.08]]),sCap=()=>tone([[660,.1],[880,.12]]),
      sWin=()=>tone([[523,.12],[659,.12],[784,.12],[1047,.25]]),sNo=()=>tone([[180,.18]]);
function msg(t,speak){lastMsg=t;$("msg").textContent=t2(t);if(speak!==false)say(t);}
function confetti(){
  // 樱花满屏(孩子的胜利礼)
  for(let i=0;i<34;i++){
    const s=document.createElement("span");
    const emoji=i%5===0;
    if(emoji){s.className="confetti";s.textContent="🌸";s.style.fontSize=(16+Math.random()*14)+"px";
      s.style.animation="petalFall "+(2.2+Math.random()*1.6)+"s linear forwards";}
    else{s.className="petal";
      const sc=.7+Math.random()*1.1;s.style.width=(14*sc)+"px";s.style.height=(10*sc)+"px";
      s.style.animationDuration=(2.2+Math.random()*1.8)+"s";}
    s.style.left=(Math.random()*98)+"vw";
    s.style.animationDelay=(Math.random()*.9)+"s";
    document.body.appendChild(s);
    setTimeout(()=>s.remove(),4600);
  }
}
const starCount=()=>Object.values(prog).filter(Boolean).length;
const refreshStars=()=>$("stars").textContent=starCount(); /* 星星图标由 CSS ::before 出(伪3D 物料) */
function saveWin(){prog[cur.key]=true;persistProg();refreshStars();}

/* ---------- 地图 ---------- */
/* 体验模式（家长区开关）：qz2_freeplay=1 时所有章节/关卡视为解锁，但不改 prog、不发星星 */
function freeplay(){return LS.get("qz2_freeplay")==="1"||/[?&]all=1/.test(location.search);}
function chapDone(i){return CH[i].levels.every(l=>prog[l.key]);}
/* 章节知识点对应的常见级位区间徽章 */
function chRank(id){
  if(id>=1&&id<=5)return"25K–22K 启蒙";
  if(id===6)return"22K–20K 实战";
  if(id===7)return"20K–18K";
  if(id>=21&&id<=23)return"18K–15K";
  if(id>=31&&id<=36)return"15K–12K";
  if(id>=41&&id<=43)return"12K–10K";
  if(id>=51&&id<=54)return"10K–8K";
  if(id>=61&&id<=63)return"阶梯·冲5K";
  if(id>=71&&id<=76)return"5K–1K 试炼";
  if(id>=81&&id<=84)return"1D–5D 试炼";
  return"";
}
let mapSel=-1; /* 用户点 chip 选中的章节；-1=自动跟随当前进度 */
function mapToast(t){
  t=t2(t);
  let d=$("mapToast");
  if(!d){d=document.createElement("div");d.id="mapToast";document.body.appendChild(d);}
  d.textContent=t;d.classList.add("on");
  clearTimeout(mapToast._t);mapToast._t=setTimeout(()=>d.classList.remove("on"),2200);
}
function buildMap(){if(window.QZMAP&&$("map").classList.contains("on"))QZMAP.build();}
function show(s){
  ["map","game"].forEach(id=>$(id).classList.toggle("on",s===id));
  $("backBtn").classList.toggle("weg",s!=="game");
  $("mehr").hidden=s!=="map"; $("los").hidden=true;
  if(s==="map"){buildMap();window.scrollTo(0,0);}
}

/* ---------- 按钮区 ---------- */
function buttons(list){
  const b=$("btns");b.innerHTML="";
  for(const[txt,cls,fn]of list){const x=document.createElement("button");
    // 同一窑美学:按钮文字剥离前置 emoji(按钮文字不进语音,安全)
    x.className="big "+cls;x.dataset.zh=txt.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/,"");x.textContent=t2(x.dataset.zh);x.onclick=fn;b.appendChild(x);}
}
function stdButtons(){
  const a=[["💡 提示","alt",doHint],["🔄 重来","gray",()=>start(cur)]];
  if(cur.t==="play"){
    a.splice(1,0,[pvp?"👪 对手：家人":"🐰 对手：糯糯","blue",()=>{pvp=!pvp;start(cur);}]);
    if((cur.play||{}).goal==="score")a.push(["🙅 停一手","alt",doPass]);
    a.push(["📖 复盘","blue",openReview]);
  }
  buttons(a);
}
function winButtons(){
  const a=[["🔄 再玩一次","gray",()=>start(cur)]];
  const i=FLAT.indexOf(cur);
  if(cur.t==="play"&&hist.length)a.unshift(["📖 复盘","blue",openReview]);
  if(i<FLAT.length-1)a.push(["➡ 下一关","",()=>start(FLAT[i+1])]);
  buttons(a);
  if(i===FLAT.length-1){const x=document.createElement("a");x.className="big";x.rel="noopener noreferrer";
    x.href=QZ_VOLL(LANG);x.textContent=t2("完整版接着玩")+" ↗";$("btns").appendChild(x);}
}

/* ---------- 开始关卡 ---------- */
function start(lv){
  if(demoTok)demoTok.dead=true;
  seqNo++;usedHint=false;rompOffer=false;sessSave(sessGet());
  cur=lv;const N=lv.size;
  B=Array.from({length:N},()=>Array(N).fill(0));
  (lv.stones||[]).forEach(([c,r,v])=>B[c][r]=v);
  marks=[];lastMove=null;busy=false;over=false;found=[];wrong=0;dblStep=0;turn=1;hist=[];rev=null;demoDone=false;koPt=null;passCnt=0;capMe=0;capAI=0;
  show("game");layout();
  if(lv.t==="demo"){
    buttons([["🔁 再看一遍","alt",()=>start(lv)],["✅ 我学会啦","",async()=>{
      const i=FLAT.indexOf(cur),mySeq=seqNo;
      $("btns").innerHTML="";
      if(!prog[cur.key]){saveWin();}
      confetti();sWin();sayId("dm_learn1");
      await wait(1400);
      if(seqNo!==mySeq)return;
      start(FLAT[i+1]);}]]);
    demoTok={dead:false};runDemo(lv.script,demoTok);return;
  }
  stdButtons();
  if(lv.guided){
    const g=lv.t==="esc"?lv.best:lv.t==="connect"?lv.best:lv.t==="dbl"?lv.hit:(lv.targets?lv.targets[0]:lv.target);
    if(g)marks=[{c:g[0],r:g[1],t:"hint"}];
  }
  if(lv.t==="choice"||lv.t==="noentry"){
    const cs=lv.t==="choice"?lv.cands.map(x=>x.pt):lv.cands;
    cs.forEach(p=>marks.push({c:p[0],r:p[1],t:"cand"}));
  }
  draw();
  msg(lv.t==="play"&&pvp?"和家里人下吃子棋！黑棋先下，谁先吃掉对方一颗棋子谁就赢！":lv.intro);
}

/* ---------- 演示模式 ---------- */
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let seqNo=0,usedHint=false,rompOffer=false;
function sessGet(){
  let s=LS.obj("qz2_sess")||{};
  if(!s.last||Date.now()-s.last>1800000)s={wins:0,t0:Date.now()};
  if(!s.t0)s.t0=Date.now();
  return s;
}
function sessSave(s){s.last=Date.now();try{localStorage.setItem("qz2_sess",JSON.stringify(s));}catch(e){}}
function sessWin(){
  const s=sessGet();
  s.wins=(s.wins||0)+1;
  sessSave(s);
  return s.wins;
}
function moonDue(){
  const s=sessGet();
  const played=Date.now()-(s.t0||Date.now());
  if(played<20*60000)return false;
  if(s.moonAt&&Date.now()-s.moonAt<8*60000)return false;
  s.moonAt=Date.now();sessSave(s);
  return true;
}
function praiseState(){
  const st=LS.obj("qz2_praise")||{recent:[],streak:0};
  if(!Array.isArray(st.recent))st.recent=[];
  if(typeof st.streak!=="number"||!isFinite(st.streak))st.streak=0;
  return st;}
function savePraise(st){try{localStorage.setItem("qz2_praise",JSON.stringify(st));}catch(e){}}
async function waitSpeech(cap){
  const t0=performance.now();
  while(performance.now()-t0<(cap||9000)){
    let talking=false;
    try{talking=!!(curAudio&&!curAudio.paused&&!curAudio.ended);}catch(e){}
    if(!talking)return;
    await wait(150);
  }
}
async function runDemo(script,tok){
  msg("看好啦！",false);
  for(const st of script){
    if(tok.dead)return;
    const[op,...a]=st;
    if(op==="say"){msg(a[0]);await wait((a[1]||2000)*1.45);await waitSpeech();if(tok.dead)return;}
    else if(op==="place"){B[a[0]][a[1]]=a[2];lastMove=[a[0],a[1],a[2]];sPlace();draw();await wait((a[3]||700)*1.4);}
    else if(op==="libs"){const g=groupLibs(B,a[0],a[1]);
      marks=[...g.libs].map(k=>{const[x,y]=k2p(k);return{c:x,r:y,t:"lib"};});draw();
      if(a[2])msg(a[2]);await wait((a[3]||2000)*1.45);await waitSpeech();if(tok.dead)return;}
    else if(op==="clear"){marks=[];draw();}
    else if(op==="warn"){marks=[{c:a[0],r:a[1],t:"warn"}];draw();await wait((a[2]||400)*1.5);}
    else if(op==="warn2"){marks.push({c:a[0],r:a[1],t:"warn"});draw();await wait(400);}
    else if(op==="house"){marks=[{c:a[0],r:a[1],t:"house"}];draw();await wait((a[2]||400)*1.5);}
    else if(op==="house2"){marks.push({c:a[0],r:a[1],t:"house"});draw();await wait(400);}
    else if(op==="cap"){const g=groupLibs(B,a[0],a[1]);g.stones.forEach(([x,y])=>B[x][y]=0);
      marks=[];sCap();draw();await wait(700);}
  }
  if(!tok.dead){demoDone=true;msg("看明白了吗？点『我学会啦』，自己试试！");}
}

/* ---------- 胜负反馈 ---------- */
const EPMAP={1:"1–5",2:"6–10",3:"11–15",4:"16–20",5:"21–25",6:"26–30"};
const sStar=()=>tone([[660,.09],[880,.09],[1320,.18]]);
const PRAISE={
  persist:["pr_retry1","pr_retry2"],
  hint:["pr_hint1"],
  brave:["pr_brave1","pr_boss1"],
  mixed:["sys_praise1","sys_praise2","sys_praise3","pr_first1","pr_slow1","pr_prog1","pr_calm1"]
};
function pickPraise(firstClear){
  const st=praiseState();
  if(firstClear&&wrong===0&&!usedHint)st.streak=(st.streak||0)+1;else st.streak=0;
  let id=null,pool=null;
  if(st.streak===3)id="pr_streak3";
  else if(wrong>0)pool=PRAISE.persist;
  else if(usedHint)pool=PRAISE.hint;
  else if(firstClear&&(cur.ic==="🏅"||cur.ic==="👑"||cur.t==="play"))pool=PRAISE.brave;
  else if(firstClear&&Math.random()<.35)pool=PRAISE.mixed;
  if(!id&&pool){
    if(LANG!=="zh")pool=pool.filter(x=>VOID[x]&&VOID[x].tr&&VOID[x].tr[LANG]);
    const cand=pool.filter(x=>!(st.recent||[]).includes(x));
    const use=cand.length?cand:pool;
    id=use[Math.floor(Math.random()*use.length)];
  }
  if(id)st.recent=[...(st.recent||[]),id].slice(-3);
  savePraise(st);
  return id;
}
function starFly(){
  try{
    const c=cv.getBoundingClientRect(),t=$("stars").getBoundingClientRect();
    const el=document.createElement("div");el.className="starfly";el.textContent="⭐";
    el.style.left=(c.left+c.width/2-17)+"px";el.style.top=(c.top+c.height/2-17)+"px";
    document.body.appendChild(el);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      el.style.transform="translate("+(t.left+t.width/2-(c.left+c.width/2))+"px,"+(t.top+t.height/2-(c.top+c.height/2))+"px) scale(.45)";
      el.style.opacity=".85";
    }));
    setTimeout(()=>{el.remove();refreshStars();
      const st=$("stars");st.classList.add("starpulse");setTimeout(()=>st.classList.remove("starpulse"),750);},680);
  }catch(e){refreshStars();}
}
function win(text,vo){winSequence(text,vo);}
async function winSequence(text,vo){
  over=true;
  const mySeq=seqNo,myKey=cur.key,t0=performance.now();
  const dead=()=>seqNo!==mySeq||!over||!cur||cur.key!==myKey;
  const firstClear=!prog[cur.key];
  if(firstClear){prog[cur.key]=true;persistProg();}
  let bonus=null;
  if(firstClear&&cur.ch&&EPMAP[cur.ch.id]&&cur.ch.levels.every(l=>prog[l.key]))
    bonus="🎬 整章通关！今晚的奖励：看《小喵小汪学围棋》第 "+EPMAP[cur.ch.id]+" 集！";
  const bb=$("btns");bb.innerHTML="";bb.style.opacity="0";
  sWin();
  cv.classList.add("winpulse");setTimeout(()=>{try{cv.classList.remove("winpulse");}catch(e){}},950);
  await wait(450);if(dead())return;
  confetti();
  await wait(250);if(dead())return;
  msg(text,false);
  const pr=firstClear?pickPraise(firstClear):null;
  if(pr){sayId(pr);await wait(300);await waitSpeech(4500);if(dead())return;await wait(220);}
  say(vo||text);
  await wait(400);await waitSpeech(9000);if(dead())return;
  await wait(200);if(dead())return;
  if(firstClear){sStar();starFly();await wait(700);if(dead())return;}
  else refreshStars();
  if(bonus){
    msg(LANG==="zh"?text+"　"+bonus:bonus,false);
    if(soundOn)say(bonus);
    confetti();
    await wait(300);await waitSpeech(9000);if(dead())return;
  }
  const elapsed=performance.now()-t0;
  if(elapsed<2600)await wait(2600-elapsed);
  if(dead())return;
  const wins=(!pvp&&!freeplay())?sessWin():0;
  const moon=(!pvp&&!freeplay())&&moonDue();
  rompOffer=false;
  winButtons();
  if(moon){
    const a=[...$("btns").querySelectorAll("button")];
    const x=document.createElement("button");
    x.className="big goldbtn";x.textContent=t2("今天到这里");
    x.onclick=async()=>{sayId("mn_bye1");$("btns").innerHTML="";await wait(1500);show("map");};
    $("btns").appendChild(x);
  }
  bb.style.opacity="";
  if(moon){
    await wait(350);
    if(!dead()){
      msg(LANG==="zh"?"今天下了好多棋，眼睛想休息啦。今天拿到 "+starCount()+" 颗星！":t2("今天下了好多棋，眼睛想休息啦。")+" ⭐ "+starCount(),false);
      sayId("mn_time1");
    }
  }else if(rompOffer){await wait(350);if(!dead())sayId("rp_go1");}
}
function delayedButtons(ms){
  const mySeq=seqNo,myKey=cur?cur.key:null;
  const bb=$("btns");bb.innerHTML="";bb.style.opacity="0";
  setTimeout(()=>{
    if(seqNo!==mySeq||!cur||cur.key!==myKey)return;
    winButtons();bb.style.opacity="";
  },ms);
}
function fail(text){sNo();msg(text);cv.classList.add("shake");setTimeout(()=>cv.classList.remove("shake"),350);}

/* ---------- 提示：位置 + 理由 ---------- */
function doHint(){
  if(!cur||over)return;
  usedHint=true;
  if(cur.t==="lib"){msg(cur.hintText||"气就在棋子的上、下、左、右的空路口！都点一遍！");return;}
  if(cur.t==="pick"){msg(cur.hintText||"数一数每块棋的气，气最少的那块最危险！");return;}
  if(cur.t==="point"||cur.t==="connect"){const p=cur.t==="point"?(cur.targets?cur.targets[0]:cur.target):cur.best;
    marks=[{c:p[0],r:p[1],t:"hint"}];draw();msg("下在橙色圈圈！"+cur.why);return;}
  if(cur.t==="esc"){marks=[{c:cur.best[0],r:cur.best[1],t:"hint"}];draw();msg("往橙色圈圈逃！"+cur.why);return;}
  if(cur.t==="dbl"){const p=dblStep===0?cur.hit:findCapture(B,1);
    if(p){marks=[{c:p[0],r:p[1],t:"hint"}];draw();}
    msg("下在橙色圈圈！"+(dblStep===0?cur.why:cur.why2));return;}
  if(cur.t==="noentry"){msg("找找哪个点四面都被白棋包围——下进去一口气都没有的，就是禁入点！");return;}
  if(cur.t==="choice"){msg(cur.hintText||"先看看自己有没有棋子只剩一口气——记住：先救命，再抢地盘！");return;}
  if(cur.t==="play"){const h=suggest(B);
    if(h){marks=[{c:h.pt[0],r:h.pt[1],t:"hint"}];draw();msg("下在橙色圈圈！"+h.why,false);say(h.why);}
    else msg("挨着自己的棋下，往气多的地方走！");return;}
}
function findCapture(g,color){
  const N=g.length;
  for(let c=0;c<N;c++)for(let r=0;r<N;r++){const t=tryPlace(g,c,r,color);
    if(t.ok&&t.captured.length>0)return[c,r];}
  return null;
}
function suggest(g){
  // 极小极大搜索提示:保证跟着提示走是全局好棋(用户反馈:旧口诀提示会送死)
  const N=g.length,DEPTH=N<=7?4:N<=9?3:2,WIN=100000;
  function candidates(gg,color){
    const opp=3-color,set=new Map();
    const addPt=(c,r,pri)=>{const k=c+","+r;
      if(gg[c][r]!==0)return;
      if(!set.has(k)||set.get(k).pri<pri)set.set(k,{c,r,pri});};
    for(const q of groupsOf(gg,opp)){
      if(q.libs.size<=2)for(const k of q.libs){const[c,r]=k2p(k);addPt(c,r,q.libs.size===1?9:6);}
    }
    for(const q of groupsOf(gg,color)){
      if(q.libs.size<=2)for(const k of q.libs){const[c,r]=k2p(k);addPt(c,r,q.libs.size===1?8:5);}
    }
    for(let c=0;c<N;c++)for(let r=0;r<N;r++)if(gg[c][r]!==0)
      for(const[a,b]of nbrs(c,r,N))addPt(a,b,2);
    const mid=(N-1)/2;
    addPt(Math.floor(mid),Math.floor(mid),1);
    addPt(Math.floor(mid)-1,Math.floor(mid),1);addPt(Math.floor(mid),Math.floor(mid)-1,1);
    return[...set.values()].sort((a,b)=>b.pri-a.pri).slice(0,14);
  }
  function evalBoard(gg,color){
    let sc=0;
    for(const q of groupsOf(gg,color)){
      sc+=Math.min(q.libs.size,4)*2+q.stones.length;
      if(q.libs.size===1)sc-=30;
    }
    for(const q of groupsOf(gg,3-color)){
      sc-=Math.min(q.libs.size,4)*2+q.stones.length;
      if(q.libs.size===1)sc+=26;
    }
    return sc;
  }
  function negamax(gg,color,depth){
    const cands=candidates(gg,color);
    let best=-Infinity,bp=null;
    for(const m of cands){
      const t=tryPlace(gg,m.c,m.r,color);
      if(!t.ok)continue;
      let v;
      if(t.captured.length>0)v=WIN-(DEPTH-depth)*10+t.captured.length;
      else if(groupLibs(t.g2,m.c,m.r).libs.size<2&&cands.length>2)continue;
      else if(depth<=1)v=evalBoard(t.g2,color);
      else{const r=negamax(t.g2,3-color,depth-1);v=-(r?r.v:evalBoard(t.g2,3-color));}
      if(v>best){best=v;bp=[m.c,m.r];}
    }
    return bp?{v:best,pt:bp}:null;
  }
  const r=negamax(g,1,DEPTH);
  if(!r)return null;
  const[c,rr]=r.pt;
  const t=tryPlace(g,c,rr,1);
  let why="第四步诀：占中间，挨着自己的棋，气多的地方最安全";
  if(t.captured&&t.captured.length>0)why="第二步诀：白棋只剩一口气！堵住这里，马上吃掉它！";
  else{
    const wasAtari=groupsOf(g,1).some(q=>q.libs.size===1&&q.libs.has(c+","+rr));
    const dbl=groupsOf(t.g2,2).filter(x=>x.libs.size===1).length;
    if(wasAtari)why="第一步诀：你的棋只剩一口气啦！从这里逃，气就变多了";
    else if(dbl>=2)why="第三步诀：魔法点！下这里同时打吃两块白棋，它救不过来！";
    else if(dbl===1)why="追击！下这里白棋就只剩一口气，它得赶紧逃";
  }
  return{pt:[c,rr],why};
}

/* ---------- AI ---------- */
function aiMove(g,prof){
  const N=g.length,legal=[],scoreMode=cur&&cur.play&&cur.play.goal==="score";
  for(let c=0;c<N;c++)for(let r=0;r<N;r++){
    if(koPt&&c===koPt[0]&&r===koPt[1])continue;
    const t=tryPlace(g,c,r,2);if(!t.ok)continue;
    if(scoreMode&&t.captured.length===0&&nbrs(c,r,N).every(([a,b])=>g[a][b]===2))continue;
    legal.push({c,r,t});
  }
  if(!legal.length)return null;
  const caps=legal.filter(m=>m.t.captured.length>0);
  if(scoreMode&&passCnt>=1&&!caps.length&&!groupsOf(g,2).some(x=>x.libs.size===1))return null;
  if(caps.length&&Math.random()<prof.capP)return[caps[0].c,caps[0].r];
  for(const gr of groupsOf(g,2))if(gr.libs.size===1){
    const[lc,lr]=k2p([...gr.libs][0]);const t=tryPlace(g,lc,lr,2);
    if(t.ok&&groupLibs(t.g2,lc,lr).libs.size>=2)return[lc,lr];}
  if(Math.random()<prof.rand){const m=legal[Math.floor(Math.random()*legal.length)];return[m.c,m.r];}
  const ataris=legal.filter(m=>{
    if(groupLibs(m.t.g2,m.c,m.r).libs.size<2)return false;
    return groupsOf(m.t.g2,1).some(x=>x.libs.size===1);});
  if(ataris.length&&Math.random()<prof.atariP){const m=ataris[Math.floor(Math.random()*ataris.length)];return[m.c,m.r];}
  let best=null,bs=-99;
  for(const m of legal){
    const my=groupLibs(m.t.g2,m.c,m.r).libs.size;
    if(my<2&&legal.length>3)continue;
    let adj=0,adjB=0;
    for(const[nx,ny]of nbrs(m.c,m.r,N)){if(g[nx][ny]!==0)adj++;if(g[nx][ny]===1)adjB++;}
    const ctr=-(Math.abs(m.c-(N-1)/2)+Math.abs(m.r-(N-1)/2))*.3;
    const sc=my*.8+adjB*1.2+adj*.3+ctr+Math.random()*1.5;
    if(sc>bs){bs=sc;best=m;}}
  return best?[best.c,best.r]:[legal[0].c,legal[0].r];
}

/* ---------- 复盘 ---------- */
function note(g,c,r,color,res){
  if(color===2){
    if(res.captured.length>0)return"💔 白棋提子，对局结束。被吃的原因看上一条 ⚠️";
    if(groupsOf(res.g2,1).some(x=>x.libs.size===1))return"❗ 白棋打吃你了！下一手要逃命或反击";
    return"";
  }
  if(res.captured.length>0)return"🎉 吃子！这就是胜负手，干得漂亮！";
  if(groupsOf(res.g2,2).filter(x=>x.libs.size===1).length>=2)return"👍 双叫吃！魔法点，白棋只能救一边";
  const wasAtari=groupsOf(g,1).some(x=>x.libs.size===1);
  const nowAtari=groupsOf(res.g2,1).some(x=>x.libs.size===1);
  if(wasAtari&&!nowAtari)return"💪 及时逃命，好棋（第一步诀）";
  if(wasAtari&&nowAtari)return"⚠️ 你有棋子只剩一口气，这步没去救它！";
  const cap=findCapture(g,1);
  if(cap)return"💡 其实这步可以直接吃白棋（第 "+(cap[0]+1)+" 列第 "+(cap[1]+1)+" 行）";
  if(groupLibs(res.g2,c,r).libs.size===1)return"⚠️ 下完自己只剩一口气，危险！";
  return"";
}
function openReview(){
  if(busy){msg("糯糯正在想棋，等它下完再复盘哦！");return;}
  if(!hist.length){msg("还没下棋呢！先下几手，才有可以复盘的棋谱呀！");return;}
  rev={idx:0};
  drawRev();
  buttons([["◀ 上一手","gray",()=>{if(rev.idx>0){rev.idx--;drawRev();}}],
           ["下一手 ▶","blue",()=>{if(rev.idx<hist.length-1){rev.idx++;drawRev();}}],
           ["↩ 退出复盘","alt",()=>{rev=null;
             if(over)winButtons();else stdButtons();
             B=hist[hist.length-1].board.map(x=>x.slice());lastMove=null;draw();
             msg(over?"复盘结束！每盘棋看一遍自己的⚠️，进步飞快！":"回到对局，该你下啦！");}]]);
  say("复盘时间！我们一手一手看");
}
function drawRev(){
  const h=hist[rev.idx];
  B=h.board.map(x=>x.slice());lastMove=[h.c,h.r,h.col];marks=[];draw();
  const who=h.col===1?"你":"熊猫";
  msg("第 "+(rev.idx+1)+"/"+hist.length+" 手 · "+who+"下在这里　"+(h.note||"平稳的一手"),false);
  if(h.note)say(h.note);
}

/* ---------- 点击处理 ---------- */
function handle(c,r){
  if(busy||over||rev)return;
  if(cur.t==="demo")return;
  const N=cur.size;
  if(c<0||r<0||c>=N||r>=N)return;

  if(cur.t==="lib"){
    const libs=groupLibs(B,cur.origin[0],cur.origin[1]).libs,k=c+","+r;
    if(libs.has(k)){
      if(!found.includes(k)){found.push(k);sCap();
        marks=found.map(x=>{const[a,b]=k2p(x);return{c:a,r:b,t:"lib"};});draw();
        if(found.length===libs.size)win(cur.winText||("太棒了！"+libs.size+" 口气全找到！"+cur.why+"！⭐"));
        else msg("找到一口气！还差 "+(libs.size-found.length)+" 口！");}}
    else if(B[c][r]!==0)fail("这是棋子本身，气在它旁边的空路口！");
    else fail("这里不挨着那颗棋子，看看它的上下左右！");
    return;
  }
  if(cur.t==="pick"){
    if(B[c][r]!==cur.pickColor){fail(B[c][r]===0?"要点棋子哦！":"点错颜色啦，再看看题目！");return;}
    const ans=groupLibs(B,cur.answer[0],cur.answer[1]).stones.map(p=>p.join(","));
    if(ans.includes(c+","+r)){
      marks=[...groupLibs(B,cur.answer[0],cur.answer[1]).libs].map(k=>{const[a,b]=k2p(k);return{c:a,r:b,t:"lib"};});
      draw();win(cur.winText||("答对啦！"+cur.why+"！⭐"));
    }else{
      const g=groupLibs(B,c,r);
      marks=[...g.libs].map(k=>{const[a,b]=k2p(k);return{c:a,r:b,t:"lib"};});draw();
      fail("你点的这块有 "+g.libs.size+" 口气，还不是最危险的，再找找！");
      {const _lv=cur;setTimeout(()=>{if(cur!==_lv)return;marks=[];draw();},1500);}
    }
    return;
  }
  if(cur.t==="point"){
    if(B[c][r]!==0){fail("这里已经有棋子啦！");return;}
    const res=tryPlace(B,c,r,1);
    const tl=cur.targets||[cur.target];
    if(res.ok&&tl.some(pp=>pp[0]===c&&pp[1]===r)){
      B=res.g2;lastMove=[c,r,1];marks=[];sPlace();draw();
      if(res.captured.length>0){const _lv=cur;setTimeout(()=>{if(cur!==_lv)return;sCap();draw();win("吃掉啦！"+cur.why+"！⭐");},220);}
      else win("好棋！"+cur.why+"！⭐");
    }else{
      wrong++;
      if(wrong>=2){const hp=cur.targets?cur.targets[0]:cur.target;marks=[{c:hp[0],r:hp[1],t:"hint"}];draw();
        fail("看橙色圈圈——"+cur.why);}
      else fail("再想想！点『提示』糯糯告诉你位置和原因。");
    }
    return;
  }
  if(cur.t==="esc"||cur.t==="connect"){
    if(B[c][r]!==0){fail("这里已经有棋子啦！");return;}
    const res=tryPlace(B,c,r,1);
    if(!res.ok){fail("这里不能下哦！");return;}
    const hero=cur.t==="esc"?cur.hero:cur.heroes[0];
    const g=groupLibs(res.g2,hero[0],hero[1]);
    let okMove=g.libs.size>=2;
    if(cur.t==="connect"&&okMove)
      okMove=g.stones.some(p=>p[0]===cur.heroes[1][0]&&p[1]===cur.heroes[1][1]);
    if(okMove){B=res.g2;lastMove=[c,r,1];marks=[];sPlace();draw();
      win((cur.t==="connect"?"连上啦！":"得救啦！")+"现在有 "+g.libs.size+" 口气，安全了！"+cur.why+"！⭐");
    }else{
      wrong++;
      if(wrong>=2){marks=[{c:cur.best[0],r:cur.best[1],t:"hint"}];draw();}
      fail("哎呀，小黑还是只剩一口气！"+cur.why);
    }
    return;
  }
  if(cur.t==="choice"){
    const hit=cur.cands.find(x=>x.pt[0]===c&&x.pt[1]===r);
    if(!hit){fail("点闪光的两个点中的一个哦！");return;}
    if(hit.ok){const res=tryPlace(B,c,r,1);B=res.g2;lastMove=[c,r,1];marks=[];sPlace();draw();
      win(hit.why+"！⭐");}
    else fail(hit.why);
    return;
  }
  if(cur.t==="noentry"){
    const isCand=cur.cands.some(p=>p[0]===c&&p[1]===r);
    if(!isCand){fail("点闪光的点哦！");return;}
    if(c===cur.answer[0]&&r===cur.answer[1]){
      marks=[];draw();win("找到了！"+cur.why+"！⭐");
    }else{
      const res=tryPlace(B,c,r,1);
      if(res.ok){const g=groupLibs(res.g2,c,r);
        fail("这里可以下呀——你看它有 "+g.libs.size+" 口气。要找的是一口气都没有的禁入点！");}
      return;
    }
    return;
  }
  if(cur.t==="dbl"){
    if(B[c][r]!==0){fail("这里已经有棋子啦！");return;}
    if(dblStep===0){
      if(c===cur.hit[0]&&r===cur.hit[1]){
        const res=tryPlace(B,c,r,1);B=res.g2;lastMove=[c,r,1];marks=[];sPlace();draw();
        busy=true;msg(cur.m1||"双叫吃！两块白棋同时只剩一口气！白棋慌了……");
        const _lv=cur;
        setTimeout(()=>{
          if(cur!==_lv)return;
          const rr=tryPlace(B,cur.resp[0],cur.resp[1],2);
          if(rr.ok)B=rr.g2;lastMove=[cur.resp[0],cur.resp[1],2];sPlace();draw();
          busy=false;dblStep=1;
          msg((cur.m2||"白棋只救了一块！")+cur.why2);
        },1700);
      }else{
        wrong++;
        if(wrong>=2){marks=[{c:cur.hit[0],r:cur.hit[1],t:"hint"}];draw();}
        fail("再找找——要一颗棋子同时打吃两块白棋！"+(wrong>=2?cur.why:""));
      }
    }else{
      const res=tryPlace(B,c,r,1);
      if(res.ok&&res.captured.length>0){
        B=res.g2;lastMove=[c,r,1];sPlace();draw();
        {const _lv=cur;setTimeout(()=>{if(cur!==_lv)return;sCap();draw();win("提子！双叫吃成功——这就是吃子棋最厉害的魔法！⭐");},220);}
      }else fail("被打吃的那块白棋只剩一口气，堵住它最后的气！");
    }
    return;
  }
  if(cur.t==="play"){
    const P=cur.play||{goal:"cap1"},goal=P.goal||"cap1";
    const color=pvp?turn:1;
    if(koPt&&c===koPt[0]&&r===koPt[1]){fail("打劫！刚提过这里，要先去别处下一手，才能提回来。");return;}
    const res=tryPlace(B,c,r,color);
    if(!res.ok){fail(res.suicide?"这里下了会没有气（禁入点），不能下！":"这里已经有棋子啦！");return;}
    const n=note(B,c,r,color,res);
    koPt=koAfter(res,c,r);passCnt=0;
    B=res.g2;lastMove=[c,r,color];marks=[];sPlace();draw();
    hist.push({c,r,col:color,board:clone(B),note:n});
    if(pvp){
      if(res.captured.length>0){
        if(color===1)capMe+=res.captured.length;else capAI+=res.captured.length;
        if(goal==="cap1"){over=true;sWin();confetti();winButtons();
          msg((color===1?"黑棋":"白棋")+"先吃到子，赢啦！🏆");return;}
        if(goal==="capN"&&(capMe>=P.n||capAI>=P.n)){over=true;sWin();confetti();winButtons();
          msg((capMe>=P.n?"黑棋":"白棋")+"先吃满 "+P.n+" 颗，赢啦！🏆",false);
          say((capMe>=P.n?"黑棋":"白棋")+"先吃满了，赢啦！");return;}
        sCap();
      }
      turn=3-turn;msg(turn===1?"该黑棋啦！":"该白棋啦！",false);
      return;
    }
    if(res.captured.length>0){
      capMe+=res.captured.length;sCap();
      if(goal==="cap1"){win("你吃掉了对手的棋子！你赢啦！🏆 点『复盘』看看你的好棋！");return;}
      if(goal==="capN"&&capMe>=P.n){win("你先吃满 "+P.n+" 颗棋子，赢啦！🏆 点『复盘』看看你的好棋！","你先吃满棋子，赢啦！点复盘看看你的好棋！");return;}
      if(goal==="capN")msg("吃到 "+capMe+"/"+P.n+" 颗！继续追！",false);
    }
    aiTurn();
    return;
  }
}
function koAfter(res,c,r){
  if(res.captured.length!==1)return null;
  const gr=groupLibs(res.g2,c,r);
  return(gr.stones.length===1&&gr.libs.size===1)?res.captured[0]:null;
}
function aiTurn(){
  const P=cur.play||{goal:"cap1"},goal=P.goal||"cap1";
  busy=true;msg("对手想一想…",false);
  const _lv=cur;
  setTimeout(()=>{
    if(cur!==_lv)return;
    const mv=aiMove(B,cur.prof);
    if(!mv){
      busy=false;
      if(goal==="score"){
        passCnt++;
        if(passCnt>=2){scoreGame();return;}
        msg("糯糯停一手。你觉得下完了，就点『停一手』，我们来数子！");return;
      }
      win("对手没地方下啦，你赢了！🏆");return;
    }
    const r2=tryPlace(B,mv[0],mv[1],2);
    const n2=note(B,mv[0],mv[1],2,r2);
    koPt=koAfter(r2,mv[0],mv[1]);passCnt=0;
    B=r2.g2;lastMove=[mv[0],mv[1],2];sPlace();draw();busy=false;
    hist.push({c:mv[0],r:mv[1],col:2,board:clone(B),note:n2});
    if(r2.captured.length>0){
      capAI+=r2.captured.length;sCap();
      if(goal==="cap1"){over=true;sNo();delayedButtons(800);
        msg("啊呀，被吃掉了。点『复盘』，糯糯带你找原因——找到了下盘就能赢！");return;}
      if(goal==="capN"&&capAI>=P.n){over=true;sNo();delayedButtons(800);
        msg("啊呀，糯糯先吃满 "+P.n+" 颗了。点『复盘』找原因——下盘赢回来！",false);
        say("啊呀，糯糯先吃满了。点复盘找原因，下盘赢回来！");return;}
    }
    const danger=groupsOf(B,1).some(x=>x.libs.size===1);
    msg(danger?"⚡警报！你有棋子只剩一口气，先救命！":"该你下啦！",danger);
  },1600);
}
function doPass(){
  if(over||busy||!cur||cur.t!=="play")return;
  passCnt++;
  if(pvp){
    if(passCnt>=2){scoreGame();return;}
    const who=turn===1?"黑棋":"白棋";
    turn=3-turn;msg(who+"停一手。"+(turn===1?"该黑棋啦！":"该白棋啦！"),false);return;
  }
  if(passCnt>=2){scoreGame();return;}
  msg("你停一手，让糯糯再想想…",false);
  aiTurn();
}
function scoreGame(){
  over=true;busy=false;
  const N=B.length;let sb=0,sw=0;const seen=new Set();
  for(let c=0;c<N;c++)for(let r=0;r<N;r++){
    if(B[c][r]===1)sb++;
    else if(B[c][r]===2)sw++;
    else{
      const k=c+","+r;if(seen.has(k))continue;
      const st=[[c,r]],reg=[];const bord=new Set();seen.add(k);
      while(st.length){const[x,y]=st.pop();reg.push([x,y]);
        for(const[nx,ny]of nbrs(x,y,N)){const kk=nx+","+ny;
          if(B[nx][ny]===0){if(!seen.has(kk)){seen.add(kk);st.push([nx,ny]);}}
          else bord.add(B[nx][ny]);}}
      if(bord.size===1){if(bord.has(1))sb+=reg.length;else sw+=reg.length;}
    }
  }
  const komi=(cur.play&&cur.play.komi)||0;
  const w=sw+komi;
  const txt="数子结果：黑 "+sb+" — 白 "+w+(komi?"（含贴目 "+komi+"）":"");
  if(pvp){
    winButtons();
    msg(txt+(sb>w?"　黑棋赢啦！🏆":sb<w?"　白棋赢啦！🏆":"　平局！"),false);
    say(sb>w?"数完啦！黑棋的地盘更大，黑棋赢啦！":sb<w?"数完啦！白棋的地盘更大，白棋赢啦！":"数完啦！两边一样大，平局！");
    if(sb!==w){sWin();confetti();}
    return;
  }
  if(sb>w){win(txt+"　你围的地盘更大，你赢啦！🏆","数完啦！你围的地盘更大，你赢啦！");return;}
  sNo();delayedButtons(800);
  msg(txt+(sb<w?"　这次糯糯的地盘大一点。复盘想想：哪里还能围得更大？":"　平局！再来一盘分出胜负！"),false);
  say(sb<w?"这次糯糯的地盘大一点。复盘想想，哪里还能围得更大？":"平局！再来一盘分出胜负！");
}

cv.addEventListener("pointerdown",e=>{
  const rect=cv.getBoundingClientRect();
  const x=e.clientX-rect.left,y=e.clientY-rect.top;
  const c=Math.round((x-pad)/cell),r=Math.round((y-pad)/cell);
  if(Math.abs(x-px(c))>cell*.45||Math.abs(y-px(r))>cell*.45)return;
  handle(c,r);
});
$("backBtn").onclick=()=>{if(demoTok)demoTok.dead=true;show("map");};
$("sndBtn").onclick=()=>{soundOn=!soundOn;$("sndBtn").classList.toggle("muted",!soundOn);
  if(!soundOn)hush();};
const LANG_LABEL={zh:"中",en:"EN",de:"DE"}; /* 图标由 hud_lang 物料出 */
function refreshLangBtn(){$("langBtn").textContent=LANG_LABEL[LANG]||"🗣 中";}
function applyLang2D(){
  refreshLangBtn();
  /* 顶栏静态文字随语言切(保留前置 emoji) */
  try{
    const setKeep=(id,zh)=>{const el=$(id);if(!el)return;
      const m=el.textContent.match(/^([^\u4e00-\u9fa5A-Za-z0-9]+)/);
      el.textContent=(m?m[1]:"")+t2(zh);};
    setKeep("backBtn","地图");setKeep("ttl","棋子大冒险");
  }catch(e){}
  try{buildMap();refreshStars();}catch(e){}
  if(cur&&$("game").classList.contains("on"))msg(lastMsg,false);
  if(!$("los").hidden)$("los").lastElementChild.textContent=t2("开始");
  $("btns").querySelectorAll("button").forEach(x=>{if(x.dataset.zh)x.textContent=t2(x.dataset.zh);});
}
window.__qzApplyLang=()=>{
  LANG=LS.get("qz_lang")||"zh";
  if(LANG!=="zh"&&LANG!=="en"&&LANG!=="de")LANG="zh";
  applyLang2D();
};
$("langBtn").onclick=()=>{
  LANG=LANG==="zh"?"en":LANG==="en"?"de":"zh";
  LS.set("qz_lang",LANG);
  applyLang2D();
  window.__applyLang&&__applyLang(); /* 同步 3D 世界牌子 */
};
applyLang2D();
window.addEventListener("resize",()=>{if(cur&&$("game").classList.contains("on"))layout();});

/* ---------- 家长区：今日任务 + 名词卡 + 免费宝库 ---------- */
const EP=Math.min(30,Math.ceil(dayIdx/3));
/* 今日三项打卡:读不到或不是数组就当都没打 */
function taskState(){
  let tk=null;try{tk=JSON.parse(LS.get(LST+dayIdx)||"null");}catch(e){}
  return Array.isArray(tk)?tk:[false,false,false];}
function parentHTML(){
  const tk=taskState();
  const isWeekend=[0,6].includes(new Date().getDay());
  return `
  <h3>🎯 30 秒了解这个游戏</h3>
  <div class="gloss"><b>学围棋，更学会思考和面对挫折</b><br>• 夸努力不夸聪明，养成长型思维<br>• 把失败变成再试一次的勇气<br>• 棋里藏着团结与保护自己的道理<br><span style="color:#999">白瓷兔子的世界中央，躺着一张大棋盘；每颗棋子都会呼吸，等你来当它的朋友。</span></div>
  <h3>📅 今天是第 ${dayIdx} / 90 天（启蒙期）</h3>
  <div class="gloss">⏱ 本次已玩约 ${Math.max(0,Math.round((Date.now()-(sessGet().t0||Date.now()))/60000))} 分钟 · 满 20 分钟糯糯会温柔提醒休息（不强制锁定）</div>
  <div class="task"><input type="checkbox" id="t0" ${tk[0]?"checked":""}> 看动画《小喵小汪学围棋》第 ${EP} 集（B站搜索，约15分钟）</div>
  <div class="task"><input type="checkbox" id="t1" ${tk[1]?"checked":""}> 棋子大冒险闯关 1–2 关（约15分钟）</div>
  <div class="task"><input type="checkbox" id="t2" ${tk[2]?"checked":""}> ${isWeekend?"COSUMI 5路实战 1盘：<a href='https://playgo.to/cn' target='_blank'>playgo.to/cn</a>":"和孩子下一盘吃子棋（完整版·勇士谷·家人模式）"}</div>
  <h3>🧪 体验模式</h3>
  <div class="task" style="flex-wrap:wrap">
    <button class="big blue" id="freeBtn" style="flex:1;min-width:200px">${freeplay()?"🔒 恢复闯关模式":"🔓 体验模式：打开所有锁"}</button>
  </div>
  <p style="color:#999;font-size:13px">体验模式只是临时打开所有章节的锁，方便家长快速浏览内容；不改变孩子的闯关进度，也不会发星星。</p>
  <h3>🔤 给家长的名词小卡</h3>
  <div class="gloss"><b>级（K）和段（D）</b>：围棋水平从 30级(30K) 开始，数字越小越强：30K→1K，然后业余初段(1D)→7段。<b>25K ≈ 启蒙毕业线</b>：会数气吃子、能正确下完一盘棋——就是这 90 天的目标。</div>
  <div class="gloss"><b>吃子棋</b>：谁先提掉对方一颗棋子谁赢，全世界儿童围棋启蒙的标准第一课。围地和胜负规则等 25K 以后再教。</div>
  <h3>🎁 免费宝库（现在就用）</h3>
  <div class="res">🎬 <b>《小喵小汪学围棋》30集动画</b>：B站搜索「小喵小汪学围棋」——本期主课，零基础到10级<div class="lt">第1–90天 · 每天1集，3天一轮复习</div></div>
  <div class="res">🌐 <b>COSUMI</b>：<a href="https://playgo.to/cn" target="_blank">playgo.to/cn</a> 浏览器免费人机，从5路开始<div class="lt">第36天起 · 周末实战场</div></div>
  <div class="res">📖 <b>互动规则教程（中文）</b>：<a href="http://playgo.to/iwtg/cn_simple/" target="_blank">The Interactive Way To Go</a><div class="lt">家长预习用，讲得最清楚</div></div>
  <h3>🔒 以后再用（启蒙毕业后解锁）</h3>
  <div class="res">📚 <b>101围棋</b>：<a href="https://www.101weiqi.com" target="_blank">101weiqi.com</a> 上万道分级死活题+错题本<div class="lt">约第4个月起（15K题区）</div></div>
  <div class="res">🤖 <b>KaTrain</b>：<a href="https://github.com/sanderland/katrain" target="_blank">github.com/sanderland/katrain</a> 可调段位AI陪练+自动复盘<div class="lt">约第6个月起（9路分级对抗）</div></div>
  <div class="res">🌍 <b>OGS / 野狐</b>：<a href="https://online-go.com" target="_blank">online-go.com</a>（真人对弈，第2年起）</div>
  <p style="color:#999;font-size:13px">付费资源（道场、教练课、赛事）规划在业余2段后再评估——在那之前，以上免费体系足够。</p>
  <div style="text-align:center;margin-top:10px"><button class="big" id="closeModal">知道啦</button></div>`;
}
$("parentBtn").onclick=()=>{
  $("modalBody").innerHTML=parentHTML().replace(/ style="/g,' data-st="').replace(/ target=(['"])_blank\1/g,' target="_blank" rel="noopener noreferrer"');
  $("modalBody").querySelectorAll("[data-st]").forEach(x=>{x.style.cssText=x.dataset.st;});
  $("modal").classList.add("on");
  ["t0","t1","t2"].forEach((id,i)=>{$(id).onchange=()=>{
    const tk=taskState();
    tk[i]=$(id).checked;LS.set(LST+dayIdx,JSON.stringify(tk));};});
  $("freeBtn").onclick=()=>{
    if(freeplay())LS.del("qz2_freeplay");
    else LS.set("qz2_freeplay","1");
    $("freeBtn").textContent=freeplay()?"🔒 恢复闯关模式":"🔓 体验模式：打开所有锁";
    if($("map").classList.contains("on"))buildMap();
  };
  $("closeModal").onclick=()=>$("modal").classList.remove("on");
};

function chapUnlocked(i){if(freeplay())return true;if(i===0)return true;return CH[i-1].levels.every(l=>prog[l.key]);}

window.__qz={
  start:k=>{const lv=FLAT.find(x=>x.key===k);if(lv)start(lv);},
  click:(c,r)=>handle(c,r),
  setPvp:v=>{pvp=!!v;},
  show:s=>show(s),
  screen:()=>["map","game"].find(s=>$(s).classList.contains("on")),
  list:()=>FLAT.map(x=>x.key+":"+x.t+":"+x.name),
  state:()=>({key:cur?cur.key:null,t:cur?cur.t:null,over,dblStep,pvp,turn,
    msg:lastMsg,demoDone,hist:hist.length,stars:starCount(),
    board:B?B.map(x=>x.join("")).join("|"):null,
    notes:hist.map((h,i)=>i+":"+(h.note||"-"))}),
  startLv:lv=>start(lv),
  getLv:k=>FLAT.find(l=>l.key===k),
  hint:()=>{const h=suggest(B);return h?{pt:h.pt,why:h.why}:null;},
  setB:v=>{B=v;draw();},
  pstate:()=>({koPt,passCnt,capMe,capAI,busy,over,msgTxt:$("msg").textContent}),
  geo:()=>({cssSize,pad,cell,N:cur?cur.size:0}),  /* 3D课堂点击换算用(与 pointerdown 同公式) */
  scoreGame:()=>scoreGame(),
  doPass:()=>doPass()
};
/* ?all=1 开发者/评审全解锁:**只在内存里生效,绝不落盘**。
   ⚠️ 旧版本会 localStorage.setItem 把 169 关写死进孩子的存档(不可恢复),已移除。
   正则也收紧到精确 all=1,避免 ?allow=x / #all 之类误触发。 */
if(/[?&]all=1(&|$)/.test(location.search)){
  FLAT.forEach(l=>prog[l.key]=true);      // 仅内存,页面关掉即失效
}
let tapN=0,tapT=0;
$("ttl").onclick=()=>{
  const now=Date.now();tapN=(now-tapT<800)?tapN+1:1;tapT=now;
  if(tapN!==7)return;
  tapN=0;
  if(FLAT.some(l=>!prog[l.key])){
    FLAT.forEach(l=>prog[l.key]=true);
    LS.set(LSP,JSON.stringify(prog));
    refreshStars();buildMap();confetti();say("家长模式：全部关卡已解锁");
  }else{
    /* ⚠️ 绝不能用 localStorage.clear():会连别的孩子的档案、档案列表、语言音量一起抹掉。
       只清「当前这个孩子」的进度键。 */
    const who=(window.QZP&&QZP.active&&QZP.active().name)||"这个孩子";
    if(confirm("将清零【"+who+"】的全部进度，从第一关重新开始。\n（其他孩子的存档不受影响）\n\n确定吗？")){
      [LSP,LSS,"qz2_freeplay","qz2_sess","qz2_praise"].forEach(k=>LS.del(k));
      for(let d=0;d<400;d++)LS.del(LST+d);
      location.reload();
    }
  }
};
refreshStars();
function bereit(lv){
  cur=lv;B=Array.from({length:lv.size},()=>Array(lv.size).fill(0));(lv.stones||[]).forEach(([c,r,v])=>B[c][r]=v);
  show("game");layout();busy=true;$("btns").innerHTML="";
  msg("点绿色圆圈，开始！",false);
  $("los").lastElementChild.textContent=t2("开始");$("los").hidden=false;
  $("los").onclick=()=>{audioUnlocked=true;
    try{actx=actx||new(window.AudioContext||window.webkitAudioContext)();actx.resume();}catch(e){}
    start(lv);};
}
{const lv=FLAT.find(l=>!prog[l.key]);if(lv)bereit(lv);else show("map");}
