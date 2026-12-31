/* w03 天空花园 高光「一树花开」(新路线第四步)。灰模 w03-world.js、皮肤 w03-skin.js 都不改,这里只在它们上面调。
   兔子走上大树草坪(离树 3.2 m 内、脚底高于 3.3)放一次(约 12.4 秒,点屏幕或按键可跳过):
     A  0–4.0 s   低机位在兔子身后仰拍大树:一阵风,风车猛转,树冠摇;树冠从里往外一圈圈开出粉白花;
     B1 4.0–6.6  绕到大树开阔的一侧仰拍:整棵树变成粉白,花瓣从树冠里卷出来;
     B2 6.6–10.8 慢慢拉远到草坪全景:花瓣走 S 形(树 → 栈道 → 藤桥 → 拱门),藤桥一段段开花,花瓣到了拱门,拱门亮起来;
     R  10.8–12.4 接回跟随镜头。之后树一直开着花、藤桥留着花、拱门比之前亮(「开过花」的状态)。
   一切都是时间 t 的纯函数,方便截图:__v2.H.seek(t) 定格在某一秒。?hl=1 或按 H 键、按「看高光」按钮重播。 */
(function(root){
  function hl(THREE,scene,G,W,S,renderer,P,camera){
    const none={tick(){},trigger(){},replay(){},seek(){},state:{active:false}};
    if(!S||!W||!W.parts||!W.parts.tree)return none;
    const L=G.L,MAT=W.MAT;
    const col=h=>new THREE.Color(h);
    const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
    const cl=x=>Math.max(0,Math.min(1,x));
    const back=x=>{x=cl(x);const c=1.9,u=x-1;return 1+(c+1)*u*u*u+c*u*u;};   // 弹一下的出场
    let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
    const T={A:0,B1:4.0,B2:6.6,R:10.8,END:12.4};
    const Z=(L.highlight&&L.highlight.trigger)||{x:8.6,z:-17.3,r:3.2,y_min:3.3};

    /* 大树:树冠中心和顶 */
    scene.updateMatrixWorld(true);
    const tb=new THREE.Box3().setFromObject(W.parts.tree),TC=new THREE.Vector3();tb.getCenter(TC);
    const trunk=new THREE.Vector3(Z.x,tb.min.y,Z.z),cTop=tb.max.y,cMid=new THREE.Vector3(Z.x,tb.max.y-(tb.max.y-tb.min.y)*.3,Z.z);
    const cR=Math.max(tb.max.x-tb.min.x,tb.max.z-tb.min.z)/2;
    /* 兔子的站位:树下偏镜头一侧 */
    const SPOT=[7.35,-15.75];
    const dT=new THREE.Vector3(Z.x-SPOT[0],0,Z.z-SPOT[1]).normalize(),side=new THREE.Vector3(-dT.z,0,dT.x);

    /* ── 原值 ── */
    const base={canC:S.canopyM.color.clone(),canE:S.canopyM.emissive.clone(),canEI:S.canopyM.emissiveIntensity,
      archEI:S.archM?S.archM.emissiveIntensity:0,archL:S.archLight?S.archLight.intensity:0,exp:renderer.toneMappingExposure,
      blade:W.parts.bladeSpeed,wind:W.parts.wind,sunC:S.sun.color.clone(),hemiG:S.hemi?S.hemi.groundColor.clone():null};
    const PINK=col(0xFBC9D0),PINKE=col(0xEFA0B4),CREAM=col(0xF2F4DC),CREAME=col(0x7A7A50),WARM=col(0xFFE6D6),HEMIW=col(0xF4D2D6);

    /* ── 树冠上的花团:每个树冠大球上一圈,挂在球下面跟着晃。由里往外、由下往上一圈圈开 ── */
    const blos=[];
    {const g=new THREE.IcosahedronGeometry(1,1),m=new THREE.MeshStandardMaterial({color:0xFFF1F3,roughness:.8,emissive:0xF7B8CC,emissiveIntensity:.3});
      const tints=[0xFFF1F3,0xFDE2EA,0xFFF6F4,0xF9D3DD],m4=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),w=new THREE.Vector3();
      let rhoMax=.01;const raw=[];
      W.parts.canopy.forEach(c=>{const R=c.geometry.parameters.radius||1,NC=64,PER=4,n=NC*PER,im=new THREE.InstancedMesh(g,m,n);
        im.userData.k='blossom';im.castShadow=false;im.receiveShadow=true;im.frustumCulled=false;
        const list=[];
        const cc=new THREE.Vector3(),jit=new THREE.Vector3();let k=0;
        const FIB=[];for(let i=0,N=Math.round(NC/.8);i<N&&FIB.length<NC;i++){const y=1-2*(i+.5)/N;if(y<-.6)continue;const r=Math.sqrt(1-y*y),a=i*2.39996+rnd()*.3;FIB.push([Math.cos(a)*r,y,Math.sin(a)*r]);}
        for(let j=0;j<FIB.length;j++){cc.set(...FIB[j]);
          const jr=rnd()*.5;   // 一簇里几朵前后差一点开
          for(let e=0;e<PER;e++,k++){jit.set(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(.2);
            v.copy(cc).add(jit).normalize().multiplyScalar(R*(.985+rnd()*.03));const r=R*(.06+rnd()*.02)*[1,.7,.5,.4][e];
            w.copy(v);c.localToWorld(w);const rho=Math.hypot(w.x-Z.x,w.z-Z.z),h=(w.y-tb.min.y)/(cTop-tb.min.y);
            rhoMax=Math.max(rhoMax,rho);list.push({p:v.clone(),r,rho,h,jr:jr+e*.06});im.setColorAt(k,col(tints[(j+e)%4]));}}
        im.instanceColor.needsUpdate=true;c.add(im);raw.push({im,list});});
      raw.forEach(({im,list})=>list.forEach(b=>{b.d=.8+1.5*(.65*(b.rho/rhoMax)+.35*(1-b.h))+b.jr*.6+rnd()*.15;}));
      blos.push(...raw);
      var bloomTrees=t=>{for(const {im,list} of blos){list.forEach((b,k)=>{const s=b.r*back((t-b.d)/.5);
          m4.compose(b.p,q,v.set(Math.max(s,1e-4),Math.max(s*1.25,1e-4),Math.max(s,1e-4)));im.setMatrixAt(k,m4);});
        im.instanceMatrix.needsUpdate=true;}};
    }

    /* ── 花瓣的路:树冠 → 草坪栈桥上空 → 栈道 → 藤桥 → 拱门,走成 S 形 ── */
    const fl=(x,z,d)=>{const h=G.floorAt(x,z);return (h===null?d:h);};
    const archP=S.archLight?S.archLight.position.clone():new THREE.Vector3(-7,2.6,-7.6);
    const ctrl=[[Z.x,cTop-.4,Z.z],[Z.x-1.6,cMid.y+.2,Z.z+1.9],[5.2,fl(5.2,-14.2,3.4)+1.3,-14.2],[3.3,fl(3.3,-10,2.4)+1.4,-10],
      [2.6,2.5,-5.9],[-.3,2.05,-4.5],[-3.2,2.2,-5.4],[-5.3,2.7,-6.5],[archP.x,archP.y,archP.z]].map(a=>new THREE.Vector3(...a));
    const curve=new THREE.CatmullRomCurve3(ctrl,false,'centripetal');
    const L0=4.3,DUR=4.2,SPREAD=3.6;               // 第一片 4.3 秒出发,4.2 秒走完全程,最后一片晚 3.6 秒
    const front=s=>L0+s*DUR;
    const samp=[];for(let i=0;i<=240;i++)samp.push(curve.getPointAt(i/240));
    const sOf=p=>{let b=0,bd=1e9;samp.forEach((q,i)=>{const d=q.distanceToSquared(p);if(d<bd){bd=d;b=i;}});return b/240;};

    const NP=320,petM=new THREE.MeshBasicMaterial({color:0xFFFFFF,side:THREE.DoubleSide,transparent:true,opacity:.95,depthWrite:false});
    const pg=(()=>{const h=new THREE.Shape(),w=.13,l=.33;h.moveTo(0,0);h.bezierCurveTo(w*1.3,l*.25,w*1.1,l*.85,w*.35,l);h.lineTo(0,l*.88);h.lineTo(-w*.35,l);h.bezierCurveTo(-w*1.1,l*.85,-w*1.3,l*.25,0,0);const g=new THREE.ShapeGeometry(h,6);g.translate(0,-l*.5,0);return g;})();
    const pet=new THREE.InstancedMesh(pg,petM,NP);pet.frustumCulled=false;pet.userData.k='petal';scene.add(pet);
    const PT=[];{const tints=[0xF7A8BC,0xF7A8BC,0xF39CB3,0xFFF4F6,0xF7A8BC,0xFBB6C6,0xFFFFFF,0xF7A8BC,0xF4A0B8,0xFFF0F3];
      for(let i=0;i<NP;i++){const a=rnd()*6.283,u=Math.sqrt(rnd());
        PT.push({L:L0+Math.pow(i/NP,.85)*SPREAD,ph:rnd()*6.283,rad:.12+rnd()*.3,w:2+rnd()*3,
          o:new THREE.Vector3(Z.x+Math.cos(a)*cR*.7*u,cMid.y+(rnd()-.3)*1.4,Z.z+Math.sin(a)*cR*.7*u),
          rx:rnd()*6,ry:rnd()*6,sc:.6+rnd()*.8,oy:(rnd()-.5)*1.2,sx:2+rnd()*4,sy:1+rnd()*3,sz:.7+rnd()*.6});
        pet.setColorAt(i,col(tints[i%10]));}
      pet.instanceColor.needsUpdate=true;}
    /* 远处也看得见:跟着花瓣走的一串软光点 */
    const NG=55,gGeo=new THREE.BufferGeometry(),gPos=new Float32Array(NG*3);gGeo.setAttribute('position',new THREE.BufferAttribute(gPos,3));
    const glow=new THREE.Points(gGeo,new THREE.PointsMaterial({map:S.glowTex,color:0xFFB0C8,size:.27,sizeAttenuation:true,transparent:true,opacity:0,
      blending:THREE.AdditiveBlending,depthWrite:false}));glow.frustumCulled=false;glow.userData.k='petalGlow';scene.add(glow);
    const GL=[];for(let i=0;i<NG;i++)GL.push({k:Math.floor(i*NP/NG)});
    const UP=new THREE.Vector3(0,1,0),tg=new THREE.Vector3(),n1=new THREE.Vector3(),n2=new THREE.Vector3(),pp=new THREE.Vector3(),
      eu=new THREE.Euler(),qq=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1),m4=new THREE.Matrix4(),HIDE=new THREE.Matrix4().makeScale(0,0,0);
    function petalPos(p,t,out){const s=(t-p.L)/DUR;if(s<0||s>1.04)return false;const ss=Math.min(s,1);
      curve.getPointAt(ss,out);curve.getTangentAt(ss,tg);n1.crossVectors(tg,UP).normalize();n2.crossVectors(n1,tg).normalize();
      const r=p.rad*(.35+.9*Math.sin(Math.PI*Math.min(1,ss*1.15)))*(1-.7*sm(.86,1,ss)),a=p.ph+t*p.w;
      out.addScaledVector(n1,Math.cos(a)*r).addScaledVector(n2,Math.sin(a)*r*.8);out.y+=p.oy*Math.sin(Math.PI*Math.min(1,ss*1.3))*(1-sm(.8,1,ss));
      const e=sm(0,.14,s);if(e<1)out.lerpVectors(p.o,out,e);
      return true;}
    function petals(t,on){
      for(let i=0;i<NP;i++){const p=PT[i];
        if(!on||!petalPos(p,t,pp)){pet.setMatrixAt(i,HIDE);continue;}
        const s=(t-p.L)/DUR,k=s>1?1-cl((s-1)/.04):1;
        eu.set(p.rx+t*p.sx,p.ry+t*p.sy,t*p.sz);qq.setFromEuler(eu);m4.compose(pp,qq,n1.set(k*p.sc,k*p.sc,k*p.sc));pet.setMatrixAt(i,m4);}
      pet.instanceMatrix.needsUpdate=true;
      let vis=0;for(let i=0;i<NG;i++){const p=PT[GL[i].k];if(on&&petalPos(p,t,pp)){gPos.set([pp.x,pp.y,pp.z],i*3);vis++;}else gPos.set([0,-99,0],i*3);}
      gGeo.attributes.position.needsUpdate=true;glow.material.opacity=on?.35:0;}

    /* ── 藤桥、拱门上的花:花瓣路过时才开(按离 S 线最近的位置排先后) ── */
    const bl=(S.bloom||[]).map(o=>{o.updateMatrixWorld(true);const p=new THREE.Vector3();o.getWorldPosition(p);
      const s=sOf(p);return {o,s0:o.scale.clone(),at:s>.82?front(1)-.02:front(s)+.15};});
    function bloomVines(t){for(const b of bl){const k=back((t-b.at)/.4);b.o.visible=k>.001;
      if(b.o.visible){b.o.material=S.pinkM;b.o.scale.copy(b.s0).multiplyScalar(Math.max(k,.001));}}}

    /* 拱门:花瓣到了就亮起来,一圈光荡开 */
    const ring=new THREE.Sprite(new THREE.SpriteMaterial({map:S.glowTex,color:0xFFC8A0,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
    ring.position.copy(archP);ring.userData.k='archBurst';scene.add(ring);
    const rTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),gr=x.createRadialGradient(64,64,0,64,64,64);
      gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.5,'rgba(255,255,255,0)');gr.addColorStop(.8,'rgba(255,255,255,1)');gr.addColorStop(1,'rgba(255,255,255,0)');
      x.fillStyle=gr;x.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
    const gold=new THREE.Sprite(new THREE.SpriteMaterial({map:rTex,color:0xFFD98A,transparent:true,opacity:0,depthWrite:false,depthTest:false}));
    gold.position.copy(archP);gold.userData.k='archRing';scene.add(gold);
    const NS=14,sPos=new Float32Array(NS*3),sGeo=new THREE.BufferGeometry(),sDir=[];sGeo.setAttribute('position',new THREE.BufferAttribute(sPos,3));
    for(let i=0;i<NS;i++){const a=i/NS*6.283+rnd()*.3,e=(rnd()-.5)*1.2;sDir.push(new THREE.Vector3(Math.cos(a)*Math.cos(e),Math.sin(e)*.6+.25,Math.sin(a)*Math.cos(e)).multiplyScalar(.8+rnd()*.5));}
    const spark=new THREE.Points(sGeo,new THREE.PointsMaterial({map:S.glowTex,color:0xFFD98A,size:.42,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
    spark.frustumCulled=false;spark.userData.k='archSpark';scene.add(spark);
    const tArch=front(1);
    function arch(t,after){const k=after?0:sm(tArch-.5,tArch+.3,t)*(1-sm(tArch+1.2,T.END,t)),a=after?1:sm(tArch-.3,tArch+.8,t);
      if(S.archM)S.archM.emissiveIntensity=base.archEI*(1+.35*a+.8*k);
      if(S.archLight)S.archLight.intensity=base.archL*(1+.3*a+1.4*k);
      const q=cl((t-tArch+.2)/1.4);ring.visible=!after&&q>0&&q<1;
      if(ring.visible){const s=1+5*q;ring.scale.set(s,s,1);ring.material.opacity=.9*(1-q)*(1-q);}
      const g=cl((t-tArch)/.6);gold.visible=!after&&g>0&&g<1;
      if(gold.visible){const s=.2+4.8*Math.sqrt(g);gold.scale.set(s,s,1);gold.material.opacity=.85*(1-g*g);}
      const f=cl((t-tArch)/1.1);spark.visible=!after&&f>0&&f<1;
      if(spark.visible){for(let i=0;i<NS;i++){const d=sDir[i],r=3.2*Math.sqrt(f);sPos.set([archP.x+d.x*r,archP.y+d.y*r-.6*f*f,archP.z+d.z*r],i*3);}
        sGeo.attributes.position.needsUpdate=true;spark.material.opacity=1-f*f;}}

    /* 树:颜色(绿 → 粉白)、风、风车 */
    function tree(k){const a=cl(k*2),b=cl(k*2-1);S.canopyM.color.copy(base.canC).lerp(CREAM,a).lerp(PINK,b);S.canopyM.emissive.copy(base.canE).lerp(CREAME,a).lerp(PINKE,b);
      S.canopyM.emissiveIntensity=base.canEI+(.2-base.canEI)*b;}
    function wind(t,after){
      const g=after?0:sm(.4,1.4,t)*(1-sm(4.2,6.6,t));
      W.parts.wind=base.wind*(1+5*g)+(after?.3:.3*sm(4.2,6.6,t));
      W.parts.bladeSpeed=base.blade*(1+7*g)+(after?.5:.5*sm(4.2,6.6,t));}

    /* ── 画面上的东西:上下黑边、片名、切镜时一闪 ── */
    const css=document.createElement('style');css.textContent=`
      .hlbar{position:fixed;left:0;right:0;height:0;background:#1A1622;z-index:7;pointer-events:none;transition:none}
      #hlTop{top:0}#hlBot{bottom:0}
      #hlTitle{position:fixed;left:0;right:0;top:10.5%;text-align:center;z-index:8;pointer-events:none;opacity:0;
        font-family:"Songti SC","STSong","Noto Serif SC",serif;font-size:clamp(26px,5.2vw,54px);letter-spacing:.5em;padding-left:.5em;
        color:#FFF8FA;text-shadow:0 1px 2px rgba(120,50,80,.75),0 0 14px rgba(170,70,110,.45),0 0 40px rgba(255,150,190,.8)}
      #hlTitle small{display:block;font-size:.32em;letter-spacing:.6em;margin-top:.7em;color:#FFE6EE;opacity:.9}
      #hlFlash{position:fixed;inset:0;z-index:6;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 40%,#FFF8FA 0%,#FFE4EC 60%,#FFD0DE 100%)}
      body.hl #ui,body.hl #joy,body.hl #jump,body.hl #stat{display:none}
      @media (max-aspect-ratio:4/5){#hlTitle{top:18%}}`;
    document.head.appendChild(css);
    const mk=(id,cls,html)=>{const d=document.createElement('div');d.id=id;if(cls)d.className=cls;if(html)d.innerHTML=html;document.body.appendChild(d);return d;};
    const barT=mk('hlTop','hlbar'),barB=mk('hlBot','hlbar'),title=mk('hlTitle','','一树花开<small>ONE TREE IN BLOOM</small>'),flash=mk('hlFlash');

    /* ── 状态 ── */
    const st={active:false,played:false,t:0,paused:false,B0:new THREE.Vector3(),rot:0};
    const KEYS=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
    const tgtPos=new THREE.Vector3(),tgtQ=new THREE.Quaternion(),tgtFov={v:45},cutPos=new THREE.Vector3(),cutQ=new THREE.Quaternion();
    /* 自动触发和重播都把兔子放到同一个站位(开场一闪盖住) */
    function trigger(){if(!P.state.ready)return;
      P.teleport(SPOT[0],SPOT[1]);P.wrap.rotation.y=Math.atan2(dT.x,dT.z);P.state.look&&(P.state.look.t=0);
      st.active=true;st.played=true;st.t=0;st.B0.set(...P.pos());st.rot=P.wrap.rotation.y;
      document.body.classList.add('hl');}
    const replay=trigger;
    function seek(t){st.paused=true;if(!st.active)replay();st.t=t;}
    function skip(){if(st.active&&st.t>.6&&st.t<T.R)st.t=T.R;}
    addEventListener('keydown',e=>{if(e.code==='KeyH'&&!e.repeat){replay();return;}
      if(st.active&&!e.repeat&&!KEYS.includes(e.code)&&e.code!=='Space')skip();});
    addEventListener('pointerdown',()=>{if(st.active)skip();},true);

    /* ── 镜头 ── */
    const portrait=()=>camera.aspect<1;
    function pose(p,look,fov){camera.position.copy(p);camera.lookAt(look);if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}}
    const shot={pos:new THREE.Vector3(),look:new THREE.Vector3(),fov:50};
    /* A:兔子身后、离树 6 m 左右略仰拍,整棵树不切;机位往右偏一点,兔子在左下、树在右。慢慢推近 */
    const dirB=new THREE.Vector3(SPOT[0]-Z.x,0,SPOT[1]-Z.z).normalize(),fA=dirB.clone().negate(),rA=new THREE.Vector3(-fA.z,0,fA.x);
    function shotA(t,o){const e=sm(0,T.B1,t),pr=portrait(),D=(pr?9.5:7.6)-.8*e;
      o.pos.set(Z.x,trunk.y+1.0+.35*e,Z.z).addScaledVector(dirB,D).addScaledVector(rA,pr?.3:1.5);
      o.look.set(Z.x,trunk.y+2.5+.3*e,Z.z).addScaledVector(rA,pr?-.2:-2.0);o.fov=pr?74:60;return o;}
    /* B1:从开阔一侧绕着树仰拍 */
    const az0=Math.atan2(15-Z.x,-2-Z.z);
    function shotB1(t,o){const e=sm(T.B1,T.B2+.6,t),a=az0-.35+.4*e,R=(portrait()?11:8.2)+1.6*e;
      o.pos.set(Z.x+Math.sin(a)*R,trunk.y+1.1+.9*e,Z.z+Math.cos(a)*R);o.look.set(Z.x-.3,cMid.y+.25,Z.z);o.fov=portrait()?66:52;return o;}
    /* B2:从藤桥边上(花瓣从眼前飘过)往后拉到正面低机位:大树在右、花瓣河从树一路流到左边的拱门 */
    const b2s=new THREE.Vector3(3.6,2.9,-2.6),b2l=new THREE.Vector3(-1.4,2.3,-7.6),b2e=new THREE.Vector3(-1,3.2,3),b2le=new THREE.Vector3(-.9,3.0,-10),
      b2p=new THREE.Vector3(-1.2,5.6,9.5),b2pl=new THREE.Vector3(-.2,2.6,-9),b2ps=new THREE.Vector3(.5,5.2,7.5),b2pls=new THREE.Vector3(6,4.6,-14.5);
    function shotB2(t,o){const e=sm(T.B2,T.B2+3.1,t),pr=portrait();
      o.pos.lerpVectors(pr?b2ps:b2s,pr?b2p:b2e,e);o.look.lerpVectors(pr?b2pls:b2l,pr?b2pl:b2le,e);o.fov=pr?76:53-2*e;return o;}

    /* ── 每帧:在 P.tick、S.tick 之后跑,盖掉镜头 ── */
    function apply(t,after){
      tree(after?1:sm(3.1,4.5,t));bloomTrees(after?99:t);wind(t,after);petals(t,!after);bloomVines(after?99:t);arch(t,after);
      const bk=after?.25:sm(2,5,t)*(1-.75*sm(T.R,T.END,t));
      S.sun.color.copy(base.sunC).lerp(WARM,.5*bk);
      if(S.hemi&&base.hemiG){const h=after?.3:.7*sm(3.1,4.5,t)*(1-.5*sm(T.R,T.END,t));S.hemi.groundColor.copy(base.hemiG).lerp(HEMIW,h);}renderer.toneMappingExposure=base.exp*(1+.06*bk);}
    function tick(now,dt){
      if(!st.active){
        if(!st.played&&P.state.ready){const [x,y,z]=P.pos();
          if(y>Z.y_min&&Math.hypot(x-Z.x,z-Z.z)<Z.r)trigger();}
        if(!st.active)return;}
      if(!st.paused)st.t+=dt;const t=st.t;
      tgtPos.copy(camera.position);tgtQ.copy(camera.quaternion);tgtFov.v=camera.fov;
      /* 兔子定住,背对镜头看着树 */
      const B=st.B0,hop=P.wrap.position.y-P.state.y;
      P.state.x=B.x;P.state.y=B.y;P.state.z=B.z;P.wrap.position.set(B.x,B.y+hop,B.z);P.wrap.rotation.y=st.rot;
      if(P.state.look){P.state.look.t=0;P.state.look.q=-1;}
      P.input.x=P.input.z=0;KEYS.forEach(c=>dispatchEvent(new KeyboardEvent('keyup',{code:c})));
      if(t>=T.END){end();return;}
      if(t<T.B1)shotA(t,shot);else if(t<T.B2)shotB1(t,shot);else shotB2(Math.min(t,T.R),shot);
      pose(shot.pos,shot.look,shot.fov);
      if(t>=T.R){cutPos.copy(camera.position);cutQ.copy(camera.quaternion);
        const e=sm(T.R+.25,T.END,t);camera.position.lerpVectors(cutPos,tgtPos,e);camera.quaternion.slerpQuaternions(cutQ,tgtQ,e);
        const f=shot.fov+(tgtFov.v-shot.fov)*e;if(camera.fov!==f){camera.fov=f;camera.updateProjectionMatrix();}}
      apply(t,false);
      const bar=sm(0,.5,t)*(1-sm(T.R+.2,T.END,t))*8;barT.style.height=barB.style.height=bar+'vh';
      title.style.opacity=(sm(T.B1+.3,T.B1+1,t)*(1-sm(T.B2+.6,T.B2+1.2,t))).toFixed(3);
      const f=[0,T.B1,T.B2].reduce((a,c)=>Math.max(a,1-Math.min(1,Math.abs(t-c)/.18)),0);flash.style.opacity=(f*.5).toFixed(3);
    }
    function end(){st.active=false;st.paused=false;st.t=T.END;apply(T.END,true);
      barT.style.height=barB.style.height='0';title.style.opacity=0;flash.style.opacity=0;
      document.body.classList.remove('hl');}
    petals(0,false);bloomTrees(0);

    return {tick,trigger,replay,seek,skip,state:st,T,curve,petals:pet};
  }
  root.V2=root.V2||{};root.V2.w03hl=hl;
})(typeof window!=='undefined'?window:globalThis);
