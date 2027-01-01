/* 四个小世界共用的开场（2026-12-31，从四页里各抄一份的内联脚本合成这一份）。各页只说自己用哪张图纸、哪套皮：
     import {start} from start.js，然后 start({layout, welt, haut, film, cams, vorher})
   先搭世界、画出第一眼，兔子的文件同时在下，下好了再跳进来。进度和出错的话都交给 welt.js（window.Welt）去说。
   vendor/three/three-welt.js 和 assets/models/bunny.glb 由 scripts/spiel-welt.mjs 生成；这里或场景脚本里要是用了 THREE 的新名字，重跑它。 */
import {THREE,GLTFLoader,MeshoptDecoder} from './vendor/three/three-welt.js?v=6e58aa23';
const HASE='assets/models/bunny.glb?v=39cf2181';
const Q=new URLSearchParams(location.search),W0=window.Welt;
if(Q.get('ui')==='0')document.body.classList.add('noui');

/* 边下边报走了几成；断了自己再试两次 */
async function ladeHase(){
  for(let n=0;;n++)try{
    const r=await fetch(HASE);if(!r.ok)throw new Error('兔子 '+r.status);
    const ganz=+r.headers.get('content-length')||4e5;
    if(!r.body||!r.body.getReader)return await r.arrayBuffer();
    const teile=[],lese=r.body.getReader();let da=0;
    for(;;){const {done,value}=await lese.read();if(done)break;teile.push(value);da+=value.length;W0.hase(Math.min(1,da/ganz));}
    return await new Blob(teile).arrayBuffer();
  }catch(e){if(n>=2)throw e;await new Promise(r=>setTimeout(r,1500*(n+1)));}
}

export async function start(o){
  if(W0.aus())return;   // 这台机器画不了，welt.js 已经说清楚了
  const datei=ladeHase();datei.catch(()=>{});   // 出错在下面接
  await W0.schritt('bauen',.1);

  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:Q.has('shot')});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  document.body.appendChild(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.1,400);
  const ground=V2.ground(o.layout);
  const W=o.welt(THREE,scene,ground);
  await W0.schritt('bauen',.35);
  const S=Q.get('skin')==='0'||typeof o.haut!=='function'?null:o.haut(THREE,scene,ground,W,renderer);   // ?skin=0 回到白模对比
  await W0.schritt('bauen',.7);

  /* 兔子只有一份，三个动作（idle、walk、jump）都在它身上 */
  function loadBunny(cb){
    datei.then(b=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b,''))
      .then(g=>{const clips={};g.animations.forEach(c=>clips[c.name]=c);cb(g,clips);})
      .catch(e=>{console.warn('兔子没到：',e);W0.fehler('netz');});
  }
  const P=V2.player({THREE,scene,camera,ground,loadBunny});
  if(o.vorher)o.vorher(P);
  /* 高光:走到地方自动放一次;按 H、按「看高光」或 ?hl=1 重播 */
  const H=S&&typeof o.film==='function'&&Q.get('hl')!=='0'?o.film(THREE,scene,ground,W,S,renderer,P,camera):null;

  /* 按钮 */
  const CAMS=[['follow','跟随'],['concept','原画机位'],['three4','3/4'],['top','俯视'],['low','低角'],['close','特写'],...(o.cams||[])];
  const ui=document.getElementById('ui'),btn={};
  CAMS.forEach(([k,t])=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>setCam(k);ui.appendChild(b);btn[k]=b;});
  const tg=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{b.classList.toggle('on',f());};ui.appendChild(b);return b;};
  function setCam(k){P.setCam(k);for(const c in btn)btn[c].classList.toggle('on',c===k);}
  function labels(on){W.labels.visible=on==null?!W.labels.visible:on;return W.labels.visible;}
  function wire(on){const v=on==null?!W.mats[0].wireframe:on;W.mats.forEach(m=>m.wireframe=v);
    P.wrap.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>m.wireframe=v);});return v;}
  const bL=tg('编号',()=>labels()),bW=tg('线框',()=>wire());
  if(H){const b=document.createElement('button');b.textContent='看高光';b.onclick=()=>H.replay();ui.appendChild(b);}
  let hlAuto=Q.get('hl')==='1';
  setCam(Q.get('cam')||'follow');
  if(Q.get('labels')==='1')bL.classList.toggle('on',labels(true));
  if(Q.get('wire')==='1')bW.classList.toggle('on',wire(true));

  /* 摇杆 */
  const joy=document.getElementById('joy'),knob=document.getElementById('knob');let jid=null;
  function jmove(e){const r=joy.getBoundingClientRect(),x=(e.clientX-r.left-60)/50,y=(e.clientY-r.top-60)/50,l=Math.max(1,Math.hypot(x,y));
    P.input.x=x/l;P.input.z=y/l;knob.style.transform=`translate(${x/l*38}px,${y/l*38}px)`;}
  joy.addEventListener('pointerdown',e=>{jid=e.pointerId;joy.setPointerCapture(jid);jmove(e);});
  joy.addEventListener('pointermove',e=>{if(e.pointerId===jid)jmove(e);});
  const jend=()=>{jid=null;P.input.x=P.input.z=0;knob.style.transform='';};
  joy.addEventListener('pointerup',jend);joy.addEventListener('pointercancel',jend);

  /* 跳(手机没有空格键) */
  document.getElementById('jump').addEventListener('pointerdown',e=>{e.preventDefault();P.jump();});

  function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
  addEventListener('resize',resize);resize();

  /* 手机把画布收走了（内存紧、切出去太久）：等四秒，自己回不来就说一声，给“再试一次” */
  let weg=0;
  renderer.domElement.addEventListener('webglcontextlost',()=>{weg=setTimeout(()=>W0.fehler('weg'),4000);});
  renderer.domElement.addEventListener('webglcontextrestored',()=>clearTimeout(weg));

  /* 主循环＋帧率(每秒更新一次) */
  /* 画得很吃力的手机（十来帧平均每帧超过 110 毫秒）：画面一级一级调小一点，换走得动；画得动的手机永远走不到这里 */
  let zahl=0,summe=0;
  function schone(ms){
    if(ms>3000||!P.state.ready||Q.has('shot'))return;   // 切出去再回来、兔子刚到那一下不算
    summe+=ms;if(++zahl<12)return;
    const r=renderer.getPixelRatio();if(summe/zahl>110&&r>.6){
      renderer.setPixelRatio(Math.max(.6,r/1.5));
      scene.traverse(o=>{const u=o.material&&o.material.uniforms;if(u&&u.pr)u.pr.value=renderer.getPixelRatio();});}   // 星星、闪光的点跟着变小
    zahl=summe=0;
  }
  const stat=document.getElementById('stat');let last=performance.now(),fc=0,ft=0,fps=0,erst=true;
  function frame(now){
    schone(now-last);const dt=Math.min(.05,(now-last)/1000);last=now;
    P.tick(now,dt);W.tick(now);if(S)S.tick(now,camera,P);
    if(H){if(hlAuto&&P.state.ready){hlAuto=false;H.replay();}H.tick(now,dt);}
    renderer.render(scene,camera);
    if(erst){erst=false;W0.gezeigt();}
    fc++;ft+=dt;if(ft>=1){fps=fc/ft;fc=0;ft=0;const p=P.pos(),i=renderer.info.render;
      stat.textContent=`${fps.toFixed(0)} fps · ${i.calls} 次绘制 · ${(i.triangles/1000).toFixed(0)}k 三角\n兔子 x ${p[0].toFixed(1)} z ${p[2].toFixed(1)} 脚底 ${p[1].toFixed(2)} m`;}
    requestAnimationFrame(frame);
  }
  await W0.schritt('bauen',.85);
  requestAnimationFrame(frame);
  /* 自检和截图用的钩子 */
  window.__v2={THREE,scene,camera,renderer,ground,P,W,S,H,setCam,labels,wire,fps:()=>fps,
    ready:()=>!!P.state.ready,clips:()=>Object.keys(P.state.act),
    walk:(x,z,sec)=>new Promise(r=>{P.input.x=x;P.input.z=z;setTimeout(()=>{P.input.x=P.input.z=0;r(P.pos());},sec*1000);}),
    render:()=>renderer.render(scene,camera)};
}
