/* 云上棋路 · 素材版地图渲染器(蓝区:纯渲染,逻辑全部来自引擎接口)
   引擎侧钩子:buildMap() 开头 `if(window.QZMAP&&QZMAP.ready())return QZMAP.build();`
   依赖接口(引擎保证):CH[], chapUnlocked(i), chRank(id), prog, freeplay(), mapSel, start(lv) */
(function(){
const UI="bild/";
const V=""; /* 资产版本;脚本自身 ?v=4 */
const T=x=>window.__t2?window.__t2(x):x; /* 引擎的三语函数 */
/* 四段长卷,每段承载的章节 id(从下到上) */
const SEGS=[{img:"weg1.webp",ids:[1]}];
/* 大站建筑(段内 % 坐标,后续调校) */
function anchors(){return {"1":{"seg":0,"x":46.2,"y":70.8}};}
function chapDoneIdx(i){return CH[i].levels.every(l=>prog[l.key]);}
function nodeState(i){
  if(chapDoneIdx(i))return "done";
  if(chapUnlocked(i))return "open";
  return "lock";
}
function curIndex(){
  for(let i=0;i<CH.length;i++)
    if(chapUnlocked(i)&&!chapDoneIdx(i))return i;
  return CH.length-1;
}
function nodeImg(){return UI+"node_current.webp"+V;}
const LV_ICON={demo:"btn_watch.webp",lib:"btn_pencil.webp",point:"btn_pencil.webp",
  connect:"btn_pencil.webp",esc:"btn_pencil.webp",dbl:"btn_pencil.webp",choice:"btn_pencil.webp",
  pick:"btn_medal.webp",noentry:"btn_pencil.webp"};
let _ready=null;
function ready(){
  if(_ready!==null)return _ready;
  // 探测关键素材是否存在(同步近似:交给 build 时 onerror 兜底,首次默认 true 由引擎钩子控制)
  return true;
}
function build(){
  const map=document.getElementById("map");
  let ci;try{ci=(typeof mapSel==="number"&&mapSel>=0)?mapSel:curIndex();}catch(e){ci=curIndex();}
  const A=anchors();
  let html='<div id="qzScroll">';
  for(let si=SEGS.length-1;si>=0;si--){ // 顶(天空城)在上
    html+='<div class="qzSeg" data-seg="'+si+'"><img class="qzBg" src="'+UI+SEGS[si].img+V+'" alt="">';
    if(si<SEGS.length-1)html+='<div class="qzSeam"></div>';
    // 背景已烘焙建筑,不再叠图标

    SEGS[si].ids.forEach(id=>{
      const i=CH.findIndex(c=>c.id===id);
      if(i<0)return;
      const a=A[id];if(!a)return;
      const isCur=i===ci;
      html+='<button class="qzNode'+(isCur?' cur':'')+'" data-x="'+a.x+'" data-y="'+a.y+'" aria-label="'+T(CH[i].name)+'" data-i="'+i+'">'
        +'<img alt="" src="'+nodeImg(i,isCur)+'">'
        +(isCur?'<img alt="" class="qzPin" src="'+UI+'pin_bunny.webp'+V+'">':'')
        +'</button>';
    });
    html+='</div>';
  }
  html+='</div>';
  /* 底部当前章云石卡 */
  const ch=CH[ci];
  const stars=ch.levels.filter(l=>prog[l.key]).length;
  html+='<div id="qzCard"><img alt="" class="qzCardBg" src="'+UI+'frame_card.webp'+V+'">'
    +'<div class="qzCardIn">'
    +'<div class="qzPlank"><img alt="" src="'+UI+'plank_wood.webp'+V+'"><span>'+T(ch.name||"")+'</span></div>'
    +'<div class="qzRank">'+T(typeof chRank!=='undefined'?chRank(ch.id):"")+' · <img alt="" class="qzStarS" src="'+UI+'star_gold.webp'+V+'"> '+stars+'/'+ch.levels.length+'</div>'
    +'<div class="qzLvs">';
  ch.levels.forEach((lv,li)=>{
    const done=!!prog[lv.key];
    const flatIdx=FLAT.indexOf(lv);
    const openIdx=FLAT.findIndex(l=>!prog[l.key]);
    const locked=!freeplay()&&openIdx>=0&&flatIdx>openIdx;
    html+='<button class="qzLv'+(locked?' lock':'')+(done?' done':'')+'" data-k="'+lv.key+'">'
      +'<img alt="" src="'+UI+(LV_ICON[lv.t]||"btn_pencil.webp")+V+'">'
      +(done?'<img alt="" class="qzLvStar" src="'+UI+'star_gold.webp'+V+'">':'')
      +'<span>'+T(lv.name||"")+'</span></button>';
  });
  html+='</div></div></div>';
  map.innerHTML=html;
  map.querySelectorAll(".qzNode").forEach(b=>{b.style.left=b.dataset.x+"%";b.style.top=b.dataset.y+"%";});
  /* 事件 */
  map.querySelectorAll(".qzNode").forEach(b=>{
    b.onclick=()=>{
      const i=+b.dataset.i;
      if(!chapUnlocked(i)){typeof mapToast!=='undefined'&&mapToast("先通过前面的章节哦");typeof say!=='undefined'&&say("先通过前面的章节哦");return;}
      mapSel=i;build();
      document.querySelector("#qzCard").scrollIntoView({behavior:"smooth",block:"end"});
    };
  });
  map.querySelectorAll(".qzLv").forEach(b=>{
    b.onclick=()=>{
      if(b.classList.contains("lock")){mapToast("先通过前面的关卡哦！");say("先通过前面的关卡哦！");return;}
      const lv=FLAT.find(l=>l.key===b.dataset.k);
      if(lv)start(lv);
    };
  });
}
window.QZMAP={build,ready,anchors,SEGS};
})();
