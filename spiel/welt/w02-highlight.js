/* w02 雪地启程 高光「雪檐崩落」(新路线第四步)。灰模 w02-world.js、皮肤 w02-skin.js 都不改,这里只在它们上面调。
   兔子走上拱桥高处(离桥心 1 m 内、脚底高过 1.25)放一次(约 12.5 秒,点屏幕或按键可跳过):
     A  0–2 s     拱桥边低机位慢慢上仰:兔子停在桥心、面向雪崖抬头;顶层雪檐落下一团雪粉,一声闷响(没有音频,用镜头轻震代替);
     B1 2–5.5     拱桥全景、轻震:自上而下崩 K3 2.2 s、K2 3.2 s、K1 4.2 s,每层从瀑布口往两边一块块断开,雪块顺着瀑布滑下去;
                  竖屏从星门往下摇过三层,摇到哪层哪层崩;
     B2 5.5–8     推向冰湖、俯角加大:冰面反光条先淡出,最下面那条瀑布的落点放出放射裂纹,0.8 s 伸到桥下,发 #8FE0FF 冰蓝光;
     C  8–10      镜头定住(兔子身后望星门):雪雾朝镜头卷来,白到约 85%,只剩兔子剪影和星门暖光;
     R  10–12.5   雪雾散开、钻石尘闪光;崖顶换成一道干净新雪线,瀑布变宽变亮;片名;慢慢拉回全景再接回跟随镜头。
   之后一直是「崩过」的状态:雪檐没了、新雪线、冰面留着细白裂纹、瀑布更宽更亮。冰只裂不碎。
   一切都是时间 t 的纯函数,方便截图:__v2.H.seek(t) 定格在某一秒。?hl=1 或按 H 键、按「看高光」按钮重播。 */
(function(root){
  function hl(THREE,scene,G,W,S,renderer,P,camera){
    const none={tick(){},trigger(){},replay(){},seek(){},skip(){},state:{active:false},T:{}};
    if(!S||!W||!S.corniceGroups||!S.falls||!S.falls.length)return none;
    const L=G.L;
    const col=h=>new THREE.Color(h);
    const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
    const cl=x=>Math.max(0,Math.min(1,x));
    const V=(x,y,z)=>new THREE.Vector3(x,y,z);
    let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
    /* r2 新加的随机都走 rnd2,rnd 的取用次数和 r1 一样,裂纹走向、雾团位置不变 */
    let seed2=29;const rnd2=()=>{seed2=(seed2*16807)%2147483647;return (seed2-1)/2147483646;};
    const T={A:0,B1:2,B2:5.5,C:8,R:10,END:12.5};
    const TL={K3:2.2,K2:3.2,K1:4.2};          // 每层开始崩的时间
    const TC=6.0,TCD=.8,PK=7.2;                // 裂纹开始、伸到桥下用的时间;峰值停到 PK
    const Z=(L.highlight&&L.highlight.trigger)||{x:1.68,z:-2.5,r:1,y_min:1.25};
    const LM={};(L.landmarks||[]).forEach(m=>LM[m.id]=m);
    const CL={};(L.cliffs||[]).forEach(c=>CL[c.id]=c);
    const LAKE=LM.L9,LP=LAKE&&LAKE.poly,WATER=LAKE?LAKE.water:.5;
    scene.updateMatrixWorld(true);
    const ICEY=W.iceLake?new THREE.Box3().setFromObject(W.iceLake).max.y:WATER+.01;
    const fallOf=id=>S.falls.find(f=>f.userData.id===id);
    const gateP=S.gateHalo?S.gateHalo.position.clone():V(13,8.3,-28.4);
    const cliffFront=c=>c.z+c.d/2;
    const floor=(x,z,d)=>{const h=G.floorAt(x,z);return h===null?d:h;};

    /* 雪粉、水花用的软雪团贴图 */
    const puffTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
      for(let k=0;k<10;k++){const a=rnd()*6.28,r=rnd()*22,cx=64+Math.cos(a)*r,cy=64+Math.sin(a)*r,R=26+rnd()*20,g=x.createRadialGradient(cx,cy,0,cx,cy,R);
        g.addColorStop(0,'rgba(255,255,255,.42)');g.addColorStop(.6,'rgba(255,255,255,.16)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
    /* 钻石尘:四角小星 */
    const starTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.18,'rgba(255,255,255,.55)');g.addColorStop(.5,'rgba(255,255,255,.08)');g.addColorStop(1,'rgba(255,255,255,0)');
      x.fillStyle=g;x.fillRect(0,0,64,64);x.globalCompositeOperation='lighter';
      [[64,3],[3,64]].forEach(([w,h])=>{const q=x.createLinearGradient(32-w/2,32-h/2,32+w/2,32+h/2);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.5,'rgba(255,255,255,.9)');q.addColorStop(1,'rgba(255,255,255,0)');
        x.fillStyle=q;x.fillRect(32-w/2,32-h/2,w,h);});
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();

    /* ── 原值 ── */
    const base={sunI:S.sun.intensity,hemiI:S.hemi?S.hemi.intensity:0,fillI:S.fill?S.fill.intensity:0,exp:renderer.toneMappingExposure,
      fallEI:S.fallMat.emissiveIntensity,iceEI:S.iceMat.emissiveIntensity,iceC:S.iceMat.color.clone(),gateL:S.gateLight?S.gateLight.intensity:0};

    /* ── 1 一次性的小雪团事件:落点水花、断口雪粉、A 段那团雪粉。每个事件自己一张 Sprite ── */
    const EV=[];
    function ev(p,t0,dur,s0,s1,op,v,g){const m=new THREE.SpriteMaterial({map:puffTex,color:0xFFFFFF,transparent:true,opacity:0,depthWrite:false});
      const s=new THREE.Sprite(m);s.visible=false;s.renderOrder=4;s.userData.k='hlPuff';scene.add(s);
      EV.push({s,p:p.clone(),t0,dur,s0,s1,op,v:v||V(0,.35,0),g:g||0});}
    function puffs(t,on){for(const e of EV){const u=(t-e.t0)/e.dur;e.s.visible=on&&u>0&&u<1;if(!e.s.visible)continue;const tau=u*e.dur;
      e.s.position.copy(e.p).addScaledVector(e.v,tau);e.s.position.y-=.5*e.g*tau*tau;
      const k=e.s0+(e.s1-e.s0)*(1-(1-u)*(1-u));e.s.scale.set(k,k*.82,1);e.s.material.opacity=e.op*Math.pow(1-u,1.4)*Math.min(1,u*7);}}

    /* ── 2 雪檐:瀑布口两边各排一队,从口往外一块接一块断(间隔 0.12–0.15 s);断前根部先闪 0.2 s 蓝白裂线;
          先裂一下,再往外翻着掉,掉到下一层(或湖面)就散成一团雪粉 ── */
    const PCS=[],GRAV=8.5,ROOT=[];
    S.corniceGroups.forEach(g=>{const cid=g.userData.from,c=CL[cid];if(!c||TL[cid]==null)return;
      const cm=(L.landmarks||[]).find(m=>m.on===cid&&m.gap_x!=null),gx=cm?cm.gap_x:c.x;
      const ps=(g.userData.pieces||[]).map(pg=>({pg,u:pg.userData,r1:rnd(),r2:rnd()}));
      const side={l:[],r:[]};ps.forEach(o=>side[o.u.world.x<gx?'l':'r'].push(o));
      Object.values(side).forEach(arr=>{arr.sort((a,b)=>Math.abs(a.u.world.x-gx)-Math.abs(b.u.world.x-gx));
        let d=TL[cid]+.06+rnd2()*.03;
        arr.forEach(({pg,u,r2})=>{const w=u.world,n=u.normal;
          const lx=w.x+n.x*1.1,lz=w.z+n.z*1.1,fl=Math.max(floor(lx,lz,c.top-3.2),c.top-3.2,WATER);
          const drop=Math.max(.6,c.top-fl-.1),tauL=Math.sqrt(2*drop/GRAV),wet=fl<=WATER+.35;
          PCS.push({pg,base:u.base.clone(),q0:pg.quaternion.clone(),n:n.clone(),ax:V(n.z,0,-n.x),d,tauL,cid,gx,w:w.clone(),spin:(r2-.5)*1.2,near:Math.abs(w.x-gx)});
          ROOT.push({w:w.clone(),n:n.clone(),len:u.len||1,top:c.top,d});
          ev(V(w.x+n.x*.25,c.top-.05,w.z+n.z*.25),d,.85,.5,1.7,.75);                                       // 断口扬起的雪粉
          const lp=V(w.x+n.x*(1.1+.35*tauL),fl+(wet?.5:.25),w.z+n.z*(1.1+.35*tauL));                      // 落地一团;落进湖里的放大 2 倍
          ev(lp,d+.16+tauL,wet?1.3:1.0,wet?1.6:.8,wet?5.2:2.6,.85);
          d+=.12+rnd2()*.03;});});});
    /* 根部裂线:每块一条,斜贴在崖边线上(不做深度测试,从桥上哪个角度都看得见),断前 0.2 s 从中间往两头裂开、闪一下 */
    const rootM=new THREE.ShaderMaterial({uniforms:{uT:{value:-9},uCore:{value:col(0xF4FCFF)},uGlow:{value:col(0x8FE0FF)},uEdge:{value:col(0x4AA8E0)}},
      vertexShader:`attribute float aT;attribute vec2 aUV;varying float vT;varying vec2 vUV;
        void main(){vT=aT;vUV=aUV;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float uT;uniform vec3 uCore,uGlow,uEdge;varying float vT;varying vec2 vUV;
        void main(){float a=smoothstep(vT-.2,vT-.14,uT)*(1.-smoothstep(vT-.03,vT+.05,uT));if(a<.003)discard;
          float du=abs(vUV.x-.5)*2.;if(du>clamp((uT-vT+.2)/.1,0.,1.))discard;
          float j=.3*sin(vUV.x*41.+vT*17.)+.18*sin(vUV.x*97.+vT*5.),s=abs(vUV.y*2.-1.-j*.55);
          float core=1.-smoothstep(.07,.17,s),glow=exp(-s*s*7.);vec3 c=mix(uEdge,uGlow,glow);c=mix(c,uCore,core);
          gl_FragColor=vec4(c,a*max(core,glow*.8)*(1.-smoothstep(.8,1.,du)));
          #include <colorspace_fragment>
        }`,transparent:true,depthWrite:false,depthTest:false,side:THREE.DoubleSide,toneMapped:false});
    const rootLine=(()=>{const pos=[],aT=[],aUV=[],idx=[];let b=0;
      ROOT.forEach(r=>{const n=r.n,tx=n.z,tz=-n.x,hl=r.len*.5,c=V(r.w.x-n.x*.31,r.top+.12,r.w.z-n.z*.31),wv=V(n.x*.33,.94,n.z*.33).multiplyScalar(.17);
        [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,s])=>{pos.push(c.x+tx*hl*a+wv.x*s,c.y+wv.y*s,c.z+tz*hl*a+wv.z*s);aT.push(r.d);aUV.push((a+1)/2,(s+1)/2);});
        idx.push(b,b+1,b+2,b,b+2,b+3);b+=4;});
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('aT',new THREE.Float32BufferAttribute(aT,1));
      g.setAttribute('aUV',new THREE.Float32BufferAttribute(aUV,2));g.setIndex(idx);
      const m=new THREE.Mesh(g,rootM);m.renderOrder=5;m.frustumCulled=false;m.visible=false;m.userData.k='hlRootCrack';scene.add(m);return m;})();
    const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),UPV=V(0,1,0);
    /* r2:檐块一离开崖边就换成一团压扁的雪(和雪团同一个圆滑形、同一套亮暗色),不再是带棱的整块檐板翻着掉 */
    let lumps=null;const lmM=new THREE.Matrix4(),lmL=[],lmZ=new THREE.Matrix4().makeScale(0,0,0);
    PCS.forEach(p=>{const tx=V(p.n.z,0,-p.n.x),m=new THREE.Matrix4().makeBasis(tx,UPV,p.n).setPosition(0,-.08,0);
      lmL.push(m.multiply(new THREE.Matrix4().makeScale(Math.max(.3,p.pg.userData.len*.46),.22,.36)));});
    function cornices(t,after){for(let i=0;i<PCS.length;i++){const p=PCS[i],pg=p.pg;lumps&&lumps.setMatrixAt(i,lmZ);
      if(after){pg.visible=false;continue;}
      let u=t-p.d;
      /* A 段:顶层瀑布口两边那两块先抖一下,落下一团雪粉 */
      const wob=p.cid==='K3'&&p.near<1.6?.025*Math.sin(t*70)*sm(.5,.6,t)*(1-sm(.85,1.0,t)):0;
      if(u<0){pg.visible=true;pg.position.copy(p.base);pg.position.y+=wob;pg.quaternion.copy(p.q0);continue;}
      if(u<.16){pg.visible=true;pg.position.copy(p.base);pg.position.y-=.04*u/.16;pg.position.x+=.012*Math.sin(u*90);
        _q.setFromAxisAngle(p.ax,.07*u/.16);pg.quaternion.copy(p.q0).premultiply(_q);continue;}
      const tau=u-.16;if(tau>p.tauL){pg.visible=false;continue;}
      pg.visible=!lumps;pg.position.copy(p.base).addScaledVector(p.n,.35*tau+.3*tau*tau);pg.position.y-=.04+.5*GRAV*tau*tau;
      _q.setFromAxisAngle(p.ax,.07+1.9*tau+.8*tau*tau);_q2.setFromAxisAngle(UPV,p.spin*tau);pg.quaternion.copy(p.q0).premultiply(_q).premultiply(_q2);
      if(lumps){pg.updateWorldMatrix(true,false);lmM.multiplyMatrices(pg.matrixWorld,lmL[i]);lumps.setMatrixAt(i,lmM);}}
      if(lumps)lumps.instanceMatrix.needsUpdate=true;}

    /* A 段那团雪粉:从顶层瀑布口边上滑下来,落到中层崖顶 */
    {const c=CL.K3,f=fallOf('L15'),gx=f?f.userData.top[0]:12.2,fz=c?cliffFront(c):-18.6,ty=c?c.top:7.5;
      for(let k=0;k<7;k++)ev(V(gx+(k%2?1:-1)*(.8+rnd()*.5),ty-.1-rnd()*.2,fz+.25),.55+k*.07,1.25,.7,2.0,.9,V((rnd()-.5)*.4,-.2,.5+rnd()*.3),2.6);
      if(CL.K2)for(let k=0;k<3;k++)ev(V(gx+(rnd()-.5)*1.6,CL.K2.top+.2,fz+.8+rnd()*.6),1.15+k*.06,1.0,.9,2.4,.8);}

    /* ── 3 雪块顺着瀑布滑下去(单块直径 0.65–0.9 m,不比兔子小),每层一批;最后一块大的砸在冰湖上,裂纹从那儿开 ── */
    const CH=[];
    {const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,m=new Map();   // r1 的多面体不用了,只照原样取一遍随机数
      for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(3)).join();if(!m.has(key))m.set(key,rnd());}g.dispose();}
    /* r2:圆滑雪团。压扁的球(竖向 0.8)加两道很缓的鼓包,平滑法线(接缝两边取平均,不出棱) */
    const chunkGeo=(()=>{const g=new THREE.SphereGeometry(1,22,14),p=g.attributes.position;
      for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),b=1+.07*Math.sin(2.7*x+1.3)*Math.sin(2.3*y+.4)+.05*Math.sin(3.1*z+2.2*x+.7);p.setXYZ(i,x*b,y*b*.8,z*b);}
      g.computeVertexNormals();const nm=g.attributes.normal,same=new Map();
      for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(4)).join();if(!same.has(k))same.set(k,[]);same.get(k).push(i);}
      same.forEach(ix=>{if(ix.length<2)return;let x=0,y=0,z=0;ix.forEach(i=>{x+=nm.getX(i);y+=nm.getY(i);z+=nm.getZ(i);});const l=Math.hypot(x,y,z)||1;ix.forEach(i=>nm.setXYZ(i,x/l,y/l,z/l));});
      return g;})();
    /* 亮面 #FBFDFF、暗面 #C9DDF5,按太阳方向在两色之间过渡,边缘再提亮一点(像雪粉团);不走色调映射,屏幕上就是这两个色 */
    const chunkM=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uL:{value:col(0xFBFDFF)},uD:{value:col(0xC9DDF5)},uSun:{value:V(0,1,0)}}]),
      fog:true,toneMapped:false,
      vertexShader:`varying vec3 vN;varying vec3 vV;
        #include <fog_pars_vertex>
        void main(){mat4 im=mat4(1.);
        #ifdef USE_INSTANCING
          im=instanceMatrix;
        #endif
          vec4 wp=modelMatrix*im*vec4(position,1.);vN=mat3(modelMatrix*im)*normal;vV=cameraPosition-wp.xyz;
          vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader:`uniform vec3 uL,uD,uSun;varying vec3 vN;varying vec3 vV;
        #include <fog_pars_fragment>
        void main(){vec3 n=normalize(vN);float l=smoothstep(-.3,.8,dot(n,uSun));vec3 c=mix(uD,uL,l);
          float fr=pow(1.-max(dot(n,normalize(vV)),0.),2.2);c=mix(c,uL,.4*fr);gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`});
    chunkM.uniforms.uSun.value.copy(S.lights&&S.lights.sunDir?S.lights.sunDir:V(.5,.8,.3)).normalize();
    [['L15','K3'],['L14','K2'],['L13','K1']].forEach(([fid,cid])=>{const f=fallOf(fid),c=CL[cid];if(!f||!c)return;
      const top=c.top,front=cliffFront(c),fx=f.userData.top[0],yb=f.userData.bot[1],N=8;
      for(let k=0;k<N;k++){const r=.4+rnd()*.12,t0=TL[cid]+.05+k*.15+rnd()*.06,lat=(rnd()-.5)*.9;
        const h=top+r*.5-(yb+r*.3);CH.push({fid,fx,top,front,yb,r,t0,lat,tauL:Math.sqrt(2*h/9),ax:V(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),w:3+rnd()*4});}
      if(fid==='L13'){const r=.5,h=top+r*.5-(yb+r*.3),tauL=Math.sqrt(2*h/9);CH.push({fid,fx,top,front,yb,r,t0:TC-.02-.28-tauL,lat:0,tauL,ax:V(.3,1,.2).normalize(),w:2.5,big:true});}});
    /* 落水雪雾:r2 放大到 2 倍(起始、终了尺寸都 ×2,中心抬高一点免得一半埋在水下) */
    CH.forEach(c=>{const tl=c.t0+.28+c.tauL,x=c.fx+c.lat*1.1,z=c.front+c.r+.05+.3*c.tauL;
      ev(V(x,c.yb+(c.big?.7:.55),z),tl,c.big?1.4:1.1,c.big?2.4:1.4,c.big?7.2:4.4,c.big?.95:.8);});
    lumps=new THREE.InstancedMesh(chunkGeo,chunkM,Math.max(1,PCS.length));lumps.frustumCulled=false;lumps.castShadow=lumps.receiveShadow=false;lumps.userData.k='hlLump';
    for(let i=0;i<lumps.count;i++)lumps.setMatrixAt(i,lmZ);scene.add(lumps);
    const chunks=new THREE.InstancedMesh(chunkGeo,chunkM,CH.length);chunks.frustumCulled=false;chunks.castShadow=false;chunks.receiveShadow=false;chunks.userData.k='hlChunk';scene.add(chunks);
    /* 雪粉尾迹:每块拖 8 个软雪团(点精灵),沿来路往回排 1.75 m(大块 2 m),越往后越大越淡、慢慢往上飘;落地后 0.35 s 散掉 */
    const TRN=8,NT=CH.length*TRN,trPos=new Float32Array(NT*3),trA=new Float32Array(NT),trS=new Float32Array(NT),trJ=[];
    for(let i=0;i<NT;i++)trJ.push([(rnd2()-.5)*.22,(rnd2()-.5)*.14,(rnd2()-.5)*.22,.85+rnd2()*.3]);
    const trGeo=new THREE.BufferGeometry();trGeo.setAttribute('position',new THREE.BufferAttribute(trPos,3));
    trGeo.setAttribute('aA',new THREE.BufferAttribute(trA,1));trGeo.setAttribute('aS',new THREE.BufferAttribute(trS,1));
    const trM=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uMap:{value:null},uK:{value:600},uC:{value:col(0xD3E5F8)}}]),
      fog:true,transparent:true,depthWrite:false,toneMapped:false,
      vertexShader:`attribute float aA;attribute float aS;uniform float uK;varying float vA;
        #include <fog_pars_vertex>
        void main(){vA=aA;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
          gl_PointSize=aA>.002?aS*uK/max(.2,-mvPosition.z):0.;
        #include <fog_vertex>
        }`,
      fragmentShader:`uniform sampler2D uMap;uniform vec3 uC;varying float vA;
        #include <fog_pars_fragment>
        void main(){float a=texture2D(uMap,gl_PointCoord).a*vA;if(a<.004)discard;gl_FragColor=vec4(uC,a);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`});
    trM.uniforms.uMap.value=puffTex;
    const trail=new THREE.Points(trGeo,trM);trail.frustumCulled=false;trail.renderOrder=4;trail.userData.k='hlTrail';scene.add(trail);
    const trP=V(0,0,0),trQ=V(0,0,0),trR=V(0,0,0),dbs=new THREE.Vector2();
    function trailUpdate(t,on){trail.visible=on;if(!on)return;
      renderer.getDrawingBufferSize(dbs);trM.uniforms.uK.value=dbs.y/(2*Math.tan(camera.fov*Math.PI/360));
      CH.forEach((c,ci)=>{const tE=c.t0+.28+c.tauL,tt=Math.min(t,tE),fade=1-cl((t-tE)/.35),grow=cl((t-c.t0)/.3),Lc=(c.big?2.0:1.75)*grow;
        const live=t>c.t0&&fade>0&&chunkPos(c,tt,trP);let s=0,tb=tt;trQ.copy(trP);
        for(let k=0;k<TRN;k++){const i=ci*TRN+k,J=trJ[i];
          if(!live){trA[i]=0;continue;}
          const want=(k+.7)/TRN*Lc;
          while(s<want&&tb>c.t0){tb=Math.max(c.t0,tb-.01);chunkPos(c,tb,trR);s+=trR.distanceTo(trQ);trQ.copy(trR);}
          if(s<want*.85){trA[i]=0;continue;}
          const age=t-tb,f=k/(TRN-1);
          trPos[i*3]=trQ.x+J[0]*(.4+f);trPos[i*3+1]=trQ.y+J[1]+.22*age;trPos[i*3+2]=trQ.z+J[2]*(.4+f);
          trS[i]=c.r*(1.5+2.2*f)*J[3];trA[i]=.72*fade*Math.pow(1-f,1.1)*sm(0,.2,want);}});
      trGeo.attributes.position.needsUpdate=trGeo.attributes.aA.needsUpdate=trGeo.attributes.aS.needsUpdate=true;}
    const m4=new THREE.Matrix4(),HIDE=new THREE.Matrix4().makeScale(0,0,0),cp=V(0,0,0),cs=V(1,1,1),cq=new THREE.Quaternion();
    function chunkPos(c,t,out){const u=t-c.t0;if(u<0)return false;
      if(u<.28){const e=u/.28;out.set(c.fx+c.lat*(1+.1*e),c.top+c.r*.55,c.front-.75+(.75+c.r+.05)*e*e);return true;}
      const tau=u-.28;if(tau>c.tauL)return false;
      out.set(c.fx+c.lat*1.1,c.top+c.r*.55-.5*9*tau*tau,c.front+c.r+.05+.3*tau);return true;}
    function chunkUpdate(t,on){CH.forEach((c,i)=>{if(!on||!chunkPos(c,t,cp)){chunks.setMatrixAt(i,HIDE);return;}
        cq.setFromAxisAngle(c.ax,(t-c.t0)*c.w);m4.compose(cp,cq,cs.setScalar(c.r));chunks.setMatrixAt(i,m4);});
      chunks.instanceMatrix.needsUpdate=true;}

    /* ── 4 冰湖:反光条淡出(原贴图和去掉反光条的底色交叉淡化),落点放射裂纹 ── */
    const iceCv=S.iceMat.map&&S.iceMat.map.image&&S.iceMat.map.image.getContext?S.iceMat.map.image:null;
    let stripK=1;const iceOrig=iceCv?(()=>{const c=document.createElement('canvas');c.width=iceCv.width;c.height=iceCv.height;c.getContext('2d').drawImage(iceCv,0,0);return c;})():null;
    function strips(k){k=Math.round(k*50)/50;if(!iceCv||k===stripK)return;stripK=k;
      const x=iceCv.getContext('2d'),w=iceCv.width,h=iceCv.height,g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
      g.addColorStop(0,'#9FD4EC');g.addColorStop(.55,'#ADDCF0');g.addColorStop(.85,'#BFE6F5');g.addColorStop(1,'#C9EAF7');
      x.globalCompositeOperation='source-over';x.globalAlpha=1;x.fillStyle=g;x.fillRect(0,0,w,h);
      if(k>0){x.globalAlpha=k;x.drawImage(iceOrig,0,0);x.globalAlpha=1;}S.iceMat.map.needsUpdate=true;}

    const inLake=(x,z)=>{if(!LP)return true;let c=false;for(let i=0,j=LP.length-1;i<LP.length;j=i++){const [xi,zi]=LP[i],[xj,zj]=LP[j];
      if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))c=!c;}return c;};
    const edgeD=(x,z)=>{if(!LP)return 9;let d=1e9;for(let i=0,j=LP.length-1;i<LP.length;j=i++){const [ax,az]=LP[j],[bx,bz]=LP[i],vx=bx-ax,vz=bz-az,l=vx*vx+vz*vz;
      const u=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/l));d=Math.min(d,Math.hypot(x-ax-vx*u,z-az-vz*u));}return d;};
    const ok=(x,z,m)=>inLake(x,z)&&edgeD(x,z)>m;
    const f13=fallOf('L13'),O=f13?V(f13.userData.bot[0],ICEY,f13.userData.bot[2]+.12):V(8.4,ICEY,-9.1);
    const LINES=[];
    {const aMain=Math.atan2(Z.z-O.z,Z.x-O.x),dMain=Math.hypot(Z.z-O.z,Z.x-O.x)+.35;
      const angs=[5,27,50,74,98,119,null,153,171].map(a=>a===null?aMain:a*Math.PI/180);
      angs.forEach((a,k)=>{const main=a===aMain,cap=main?dMain:9,mg=main?.06:.22;
        let dx=Math.cos(a),dz=Math.sin(a),x=O.x,z=O.z,D=0,lat=0;const pts=[[x,z]],DD=[0];
        while(D<cap){const st=.28+rnd()*.12;const turn=(rnd()-.5)*.18;const c0=Math.cos(turn),s0=Math.sin(turn);[dx,dz]=[dx*c0-dz*s0,dx*s0+dz*c0];
          if(main){const tx=Z.x-x,tz=Z.z-z,tl=Math.hypot(tx,tz)||1;dx=dx*.6+tx/tl*.4;dz=dz*.6+tz/tl*.4;const l=Math.hypot(dx,dz);dx/=l;dz/=l;}
          lat=Math.max(-.2,Math.min(.2,lat+(rnd()-.5)*.16));
          const nx=x+dx*st,nz=z+dz*st;if(D>.3&&!ok(nx-dz*lat,nz+dx*lat,mg))break;
          x=nx;z=nz;D+=st;pts.push([x-dz*lat*(D>.4?1:0),z+dx*lat*(D>.4?1:0)]);DD.push(D);}
        if(D<1.4)return;
        LINES.push({pts,D:DD,len:D,main,ray:true});
        /* 长的那几道各分一根细枝 */
        if(D>3.2){const i0=Math.floor(pts.length*(.4+rnd()*.2)),[bx,bz]=pts[i0],sg=k%2?1:-1,b=a+sg*(.45+rnd()*.25),bl=.8+rnd()*.9;
          const bp=[[bx,bz]],bd=[DD[i0]];let s=0,qx=bx,qz=bz;while(s<bl){qx+=Math.cos(b)*.25;qz+=Math.sin(b)*.25;s+=.25;if(!ok(qx,qz,.15))break;bp.push([qx+(rnd()-.5)*.06,qz+(rnd()-.5)*.06]);bd.push(DD[i0]+s);}
          if(bp.length>2)LINES.push({pts:bp,D:bd,len:s,main:false,ray:false});}});}
    const LMAX=Math.max(...LINES.filter(l=>l.main).map(l=>l.len),...LINES.map(l=>l.len));
    function ribbon(wf){const pos=[],aD=[],aS=[],idx=[];let b=0;
      LINES.forEach(Ln=>{const n=Ln.pts.length;for(let i=0;i<n;i++){const p=Ln.pts[i],a=Ln.pts[Math.max(0,i-1)],c=Ln.pts[Math.min(n-1,i+1)];
          let dx=c[0]-a[0],dz=c[1]-a[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const w=wf(Ln,i/(n-1));
          pos.push(p[0]-dz*w,ICEY+.014,p[1]+dx*w,p[0]+dz*w,ICEY+.014,p[1]-dx*w);aD.push(Ln.D[i],Ln.D[i]);aS.push(1,-1);}
        for(let i=0;i<n-1;i++){const q=b+2*i;idx.push(q,q+1,q+2,q+1,q+3,q+2);}b+=2*n;});
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('aD',new THREE.Float32BufferAttribute(aD,1));g.setAttribute('aS',new THREE.Float32BufferAttribute(aS,1));g.setIndex(idx);return g;}
    const VS=`attribute float aD;attribute float aS;varying float vD;varying float vS;
      void main(){vD=aD;vS=aS;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
    const glowM=new THREE.ShaderMaterial({uniforms:{uF:{value:-1},uA:{value:0},uH:{value:0},uC:{value:col(0x8FE0FF)}},vertexShader:VS,
      fragmentShader:`uniform float uF,uA,uH;uniform vec3 uC;varying float vD;varying float vS;
        void main(){if(vD>uF)discard;float e=1.-abs(vS);float h=uH*exp(-(uF-vD)*1.6);float tip=smoothstep(uF,uF-.25,vD);
          gl_FragColor=vec4(mix(uC,vec3(1.),.45*h),uA*e*e*(.75+.6*h)*tip);}`,
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});   // r2:叠加混合
    const coreM=new THREE.ShaderMaterial({uniforms:{uF:{value:-1},uA:{value:0},uH:{value:0},uW:{value:0},uC:{value:col(0xF2FBFF)},uE:{value:col(0x3B97CC)}},vertexShader:VS,
      fragmentShader:`uniform float uF,uA,uH,uW;uniform vec3 uC,uE;varying float vD;varying float vS;
        void main(){if(vD>uF)discard;float e=1.-abs(vS);float h=uH*exp(-(uF-vD)*3.);vec3 c=mix(uE,uC,smoothstep(.15+uW,.7,e));c=mix(c,vec3(1.),clamp(h,0.,1.));
          gl_FragColor=vec4(c,uA*smoothstep(uW,uW+.3,e));}`,
      transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    const crackGlow=new THREE.Mesh(ribbon((l,s)=>(l.ray?.75:.4)*(1-.45*s)),glowM)   /* r2:光晕宽 ×2.5 */,crackCore=new THREE.Mesh(ribbon((l,s)=>(l.ray?.055:.032)*(1-.55*s)),coreM);
    crackGlow.renderOrder=2;crackCore.renderOrder=3;crackGlow.userData.k='crackGlow';crackCore.userData.k='crackLine';crackGlow.frustumCulled=crackCore.frustumCulled=false;
    scene.add(crackGlow,crackCore);
    const impact=new THREE.Sprite(new THREE.SpriteMaterial({map:S.glowTex,color:0x8FE0FF,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
    impact.position.copy(O).add(V(0,.25,.2));impact.userData.k='crackFlash';scene.add(impact);
    const CEND=col(0xF6FBFF),CEDGE=col(0x7FAFCC),C0=col(0xF2FBFF),E0=col(0x3B97CC);
    function cracks(t,after){
      const x=cl((t-TC)/TCD),F=after?99:t<TC?-1:LMAX*(1-(1-x)*(1-x))+(x>=1?.5:0);
      /* r2:6.8 s 伸到桥下是峰值,停 0.4 s(到 7.2),再 1.1 s 淡掉光晕,只剩一道细白线 */
      crackGlow.visible=!after&&t>=TC&&t<8.4;crackCore.visible=after||t>=TC;
      glowM.uniforms.uF.value=coreM.uniforms.uF.value=F;
      glowM.uniforms.uA.value=.85*sm(TC,TC+.12,t)*(1-sm(PK,PK+1.1,t));glowM.uniforms.uH.value=1-sm(PK,PK+.35,t);
      coreM.uniforms.uH.value=after?0:glowM.uniforms.uH.value;
      const k=after?1:sm(PK,PK+1.2,t);coreM.uniforms.uA.value=.95-.12*k;coreM.uniforms.uW.value=.22*k;coreM.uniforms.uC.value.copy(C0).lerp(CEND,k);coreM.uniforms.uE.value.copy(E0).lerp(CEDGE,k);
      const q=cl((t-TC+.05)/.65);impact.visible=!after&&q>0&&q<1;if(impact.visible){const s=.8+5*Math.sqrt(q);impact.scale.set(s,s*.6,1);impact.material.opacity=.95*(1-q)*(1-q);}
      strips(after?0:1-sm(5.45,5.9,t));
      const kd=after?0:sm(5.6,6.0,t)*(1-sm(8.2,10.4,t));S.iceMat.color.copy(base.iceC).multiplyScalar(1-.2*kd);S.iceMat.emissiveIntensity=base.iceEI*(1-.4*kd);}   // r2:冰面只压暗 20%

    /* ── 5 雪雾(C):朝镜头卷过来;兔子身后一张白幕盖掉远处,兔子留剪影;星门暖光透出来 ── */
    const FOGC=0xEAF3FC;   // r2:雾色偏蓝白,白场里栏杆不再发土黄
    const fogM=new THREE.MeshBasicMaterial({color:FOGC,transparent:true,opacity:0,depthWrite:false,fog:false});
    const fogPlane=new THREE.Mesh(new THREE.PlaneGeometry(1,1),fogM);fogPlane.renderOrder=20;fogPlane.frustumCulled=false;fogPlane.visible=false;fogPlane.userData.k='hlWhite';scene.add(fogPlane);
    const gGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:S.glowTex,color:0xFFC46A,transparent:true,opacity:0,depthWrite:false,depthTest:false,fog:false}));
    const gCore=new THREE.Sprite(new THREE.SpriteMaterial({map:S.glowTex,color:0xFFE2A8,transparent:true,opacity:0,depthWrite:false,depthTest:false,fog:false}));
    gGlow.position.copy(gateP);gCore.position.copy(gateP);gGlow.renderOrder=21;gCore.renderOrder=22;gGlow.userData.k=gCore.userData.k='hlGateGlow';scene.add(gGlow,gCore);
    const MI=[];for(let k=0;k<16;k++){const m=new THREE.SpriteMaterial({map:puffTex,color:FOGC,transparent:true,opacity:0,depthWrite:false,fog:false});
      const s=new THREE.Sprite(m);s.renderOrder=19;s.visible=false;s.userData.k='hlMist';scene.add(s);
      const pass=k>=13;   // 最后三团从兔子身边擦过去
      MI.push({s,p0:V(3+rnd()*7.5,.7+rnd()*2.4,-9.6+rnd()*4.5),t0:8.0+rnd()*.55+(pass?.85:0),sz:2.6+rnd()*2.6,lat:(rnd()-.5)*2,pass,ph:rnd()*6.28});}
    const camDir=V(0,0,0),tmp=V(0,0,0),tmp2=V(0,0,0),rab=V(0,0,0);
    /* 桥栏(木料)在白场里往蓝白靠,不让它在压暗的光里变成土黄 */
    let woodM=null;scene.traverse(o=>{if(!woodM&&o.isMesh&&o.userData.k==='rail')woodM=o.material;});
    const woodB=woodM?{c:woodM.color.clone(),e:woodM.emissive.clone(),ei:woodM.emissiveIntensity}:null,WOODW=col(FOGC),WOODE=col(0xC9DDF5);
    function mist(t,after){
      const wo=after?0:sm(8.1,9.0,t)*(1-sm(10.0,10.9,t));
      const hm=after?1:.5+.5*sm(9.0,9.5,t);   // r2:8–9 s 冰湖上方雾量减半,裂纹还看得见
      if(woodM){const k=.8*wo;woodM.color.copy(woodB.c).lerp(WOODW,k);woodM.emissive.copy(woodB.e).lerp(WOODE,k);woodM.emissiveIntensity=woodB.ei+(.6-woodB.ei)*k;}
      camera.getWorldDirection(camDir);rab.set(st.B0.x,st.B0.y+.45,st.B0.z);const dR=camera.position.distanceTo(rab);
      fogPlane.visible=wo>.002;if(fogPlane.visible){const dP=dR+1.4,h=2*dP*Math.tan(camera.fov*Math.PI/360)*1.3;
        fogPlane.position.copy(camera.position).addScaledVector(camDir,dP);fogPlane.quaternion.copy(camera.quaternion);fogPlane.scale.set(h*camera.aspect*1.3,h,1);fogM.opacity=.85*wo*hm;}
      const gw=after?0:sm(8.3,9.0,t)*(1-sm(10.1,10.9,t));gGlow.visible=gCore.visible=gw>.002;
      if(gw>.002){const dg=camera.position.distanceTo(gateP)*.2;gGlow.scale.set(dg*.75,dg*.75,1);gCore.scale.set(dg*.2,dg*.2,1);gGlow.material.opacity=.6*gw;gCore.material.opacity=.85*gw;}
      let cover=0;
      for(const m of MI){const u=t-m.t0,out=after?1:sm(10.0,10.9,t);m.s.visible=!after&&u>0&&out<1;if(!m.s.visible)continue;
        /* 从湖面往镜头走;一般停在兔子身后 1 m,擦过去的三团穿过兔子跟前 */
        const dP0=m.p0.distanceTo(camera.position),stop=m.pass?Math.min(.95,1-(dR-.9)/dP0):Math.max(.2,1-(dR+1.0)/dP0);
        const e=Math.min(stop,(1-Math.pow(1-cl(u/1.7),2))*stop);
        tmp.copy(m.p0).lerp(camera.position,e);tmp.y+=.4*Math.sin(u*1.3+m.ph);tmp2.crossVectors(camDir,UPV).normalize();tmp.addScaledVector(tmp2,m.lat*(1-e));
        m.s.position.copy(tmp);const sz=m.sz*(1+.8*e+.9*out);m.s.scale.set(sz,sz*.7,1);
        const op=(m.pass?.55:.85*hm)*sm(0,.5,u)*(1-out)*(m.pass?1-sm(.75,1.15,u):1);m.s.material.opacity=op;
        if(m.pass&&op>.02){const dm=camera.position.distanceTo(tmp);if(dm<dR){tmp2.copy(tmp).project(camera);const rp=rab.clone().project(camera);
            const r=(sz*.5)/(dm*Math.tan(camera.fov*Math.PI/360)),dd=Math.hypot((tmp2.x-rp.x)*camera.aspect,tmp2.y-rp.y);cover+=op*Math.max(0,1-(dd/r)**2);}}}
      st.cover=Math.min(1,cover);
      const dim=after?0:Math.max(wo,0);
      S.sun.intensity=base.sunI*(1-.82*dim);if(S.hemi)S.hemi.intensity=base.hemiI*(1-.7*dim);if(S.fill)S.fill.intensity=base.fillI*(1-.75*dim);
      if(S.gateLight)S.gateLight.intensity=base.gateL*(1+1.5*gw);}

    /* ── 6 崩过之后:钻石尘、崖顶一道干净新雪线、瀑布变宽变亮 ── */
    const ND=380,dPos=new Float32Array(ND*3),dCol=new Float32Array(ND*3),dGeo=new THREE.BufferGeometry(),DU=[];
    for(let i=0;i<ND;i++)DU.push({x:-1+rnd()*13,y:.7+rnd()*6.5,z:-13+rnd()*16,w:3+rnd()*5,ph:rnd()*6.28,c:rnd()<.3?[.75,.92,1]:[1,1,1]});
    dGeo.setAttribute('position',new THREE.BufferAttribute(dPos,3));dGeo.setAttribute('color',new THREE.BufferAttribute(dCol,3));
    const dust=new THREE.Points(dGeo,new THREE.PointsMaterial({map:starTex,size:.32,sizeAttenuation:true,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    dust.frustumCulled=false;dust.visible=false;dust.renderOrder=6;dust.userData.k='diamondDust';scene.add(dust);
    function dustUp(t,after){const env=after?0:sm(10.1,10.6,t)*(1-sm(12.0,12.5,t));dust.visible=env>.003;if(!dust.visible)return;const u=t-10;
      DU.forEach((d,i)=>{dPos[i*3]=d.x+.15*u;dPos[i*3+1]=d.y-.22*u;dPos[i*3+2]=d.z;const s=Math.pow(Math.max(0,Math.sin(t*d.w+d.ph)),6)*env*1.4;
        dCol[i*3]=d.c[0]*s;dCol[i*3+1]=d.c[1]*s;dCol[i*3+2]=d.c[2]*s;});
      dGeo.attributes.position.needsUpdate=dGeo.attributes.color.needsUpdate=true;}
    /* 新雪线:原来每块雪檐的位置换一条圆润的薄雪棱(并成一个网格) */
    const snowLine=(()=>{const P0=[],N0=[],I0=[];let b=0;const cap=new THREE.CapsuleGeometry(.13,1,3,10);cap.rotateZ(Math.PI/2);
      const mt=new THREE.Matrix4(),ms=new THREE.Matrix4(),nm=new THREE.Matrix3(),v=V(0,0,0);
      PCS.forEach(p=>{const n=p.n,c=CL[p.cid],len=p.pg.userData.len||1;const g=cap.clone();
        g.applyMatrix4(ms.makeScale(Math.max(.3,len+.05),.5,1.25));g.applyMatrix4(mt.makeRotationY(Math.atan2(n.x,n.z)+Math.PI/2));
        g.translate(p.w.x-n.x*.27,c.top+.035,p.w.z-n.z*.27);
        const pa=g.attributes.position,na=g.attributes.normal;for(let i=0;i<pa.count;i++){P0.push(pa.getX(i),pa.getY(i),pa.getZ(i));N0.push(na.getX(i),na.getY(i),na.getZ(i));}
        const ix=g.index.array;for(let i=0;i<ix.length;i++)I0.push(ix[i]+b);b+=pa.count;g.dispose();});
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P0,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N0,3));g.setIndex(I0);
      const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xFFFFFF,roughness:.85,emissive:0xE2ECF8,emissiveIntensity:.16,transparent:true,opacity:0}));
      m.visible=false;m.receiveShadow=true;m.userData.k='freshSnow';scene.add(m);return m;})();
    const FX=S.falls.map(f=>({f,x:f.userData.top[0]}));
    function after2(t,after){const k=after?1:sm(10.5,11.6,t);
      snowLine.visible=k>.002;snowLine.material.opacity=k;snowLine.material.transparent=k<1;snowLine.position.y=-.08*(1-k);
      FX.forEach(({f,x})=>{const s=1+.32*k;f.scale.x=s;f.position.x=x*(1-s);});
      S.fallMat.emissiveIntensity=base.fallEI*(1+1.6*k);}

    /* ── 画面上的东西:上下黑边、片名、切镜时一闪 ── */
    const css=document.createElement('style');css.textContent=`
      .hlbar{position:fixed;left:0;right:0;height:0;background:#131925;z-index:7;pointer-events:none;transition:none}
      #hlTop{top:0}#hlBot{bottom:0}
      #hlTitle{position:fixed;left:0;right:0;top:10.5%;text-align:center;z-index:8;pointer-events:none;opacity:0;
        font-family:"Songti SC","STSong","Noto Serif SC",serif;font-size:clamp(26px,5.2vw,54px);letter-spacing:.5em;padding-left:.5em;
        color:#F8FCFF;text-shadow:0 1px 2px rgba(30,60,110,.8),0 0 14px rgba(60,120,190,.5),0 0 40px rgba(143,224,255,.85)}
      #hlTitle small{display:block;font-size:.32em;letter-spacing:.6em;margin-top:.7em;color:#E4F6FF;opacity:.92}
      #hlFlash{position:fixed;inset:0;z-index:6;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 40%,#FFFFFF 0%,#EEF6FF 60%,#D8ECFA 100%)}
      body.hl #ui,body.hl #joy,body.hl #jump,body.hl #stat{display:none}
      @media (max-aspect-ratio:4/5){#hlTitle{top:24%}}`;   /* r2:竖屏片名放到星门和兔子中间的空档(顶 24%) */
    document.head.appendChild(css);
    const mk=(id,cls,html)=>{const d=document.createElement('div');d.id=id;if(cls)d.className=cls;if(html)d.innerHTML=html;document.body.appendChild(d);return d;};
    const barT=mk('hlTop','hlbar'),barB=mk('hlBot','hlbar'),title=mk('hlTitle','','雪檐崩落<small>SNOW CORNICE FALLS</small>'),flash=mk('hlFlash');

    /* ── 状态 ── */
    const st={active:false,played:false,t:0,paused:false,B0:new THREE.Vector3(Z.x,1.4,Z.z),rot:0,cover:0,rh:.8};
    const KEYS=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
    const tgtPos=V(0,0,0),tgtQ=new THREE.Quaternion(),tgtFov={v:45},cutPos=V(0,0,0),cutQ=new THREE.Quaternion();
    /* 面向雪崖(中层崖面中间) */
    const K2=CL.K2,FACE=K2?[K2.x,cliffFront(K2)]:[10.7,-13.6];
    const fD=V(FACE[0]-Z.x,0,FACE[1]-Z.z).normalize(),fR=V(-fD.z,0,fD.x);
    function trigger(){if(!P.state.ready)return;
      P.teleport(Z.x,Z.z);P.wrap.rotation.y=Math.atan2(fD.x,fD.z);P.state.look&&(P.state.look.t=0);
      st.active=true;st.played=true;st.t=0;st.B0.set(...P.pos());st.rot=P.wrap.rotation.y;rimRabbit();
      document.body.classList.add('hl');}
    const replay=trigger;
    function seek(t){st.paused=true;if(!st.active)replay();st.t=t;}
    function skip(){if(st.active&&st.t>.6&&st.t<T.R)st.t=T.R;}
    addEventListener('keydown',e=>{if(e.code==='KeyH'&&!e.repeat){replay();return;}
      if(st.active&&!e.repeat&&!KEYS.includes(e.code)&&e.code!=='Space')skip();});
    addEventListener('pointerdown',()=>{if(st.active)skip();},true);

    /* r2:兔子暖轮廓光 #FFD98A(C 段起亮,R 段退掉)。第一次放高光时给兔子的材质补一段菲涅尔自发光 */
    const rimHL={value:0},RIMC=col(0xFFD98A);let rimN=0,rimDone=false;
    function rimRabbit(){if(rimDone||!P.state.ready)return;rimDone=true;
      const bb=new THREE.Box3().setFromObject(P.wrap);if(isFinite(bb.max.y))st.rh=Math.max(.4,Math.min(1.6,bb.max.y-P.state.y));
      P.wrap.traverse(o=>{if(!o.isMesh)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{
        if(!m||m.userData.hlRim||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial||m.isMeshToonMaterial))return;
        m.userData.hlRim=true;rimN++;const prev=m.onBeforeCompile;
        m.onBeforeCompile=function(sh,r){if(prev)prev.call(this,sh,r);sh.uniforms.uHlRim=rimHL;sh.uniforms.uHlRimC={value:RIMC};
          sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uHlRim;uniform vec3 uHlRimC;')
            .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float rf=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.2);totalEmissiveRadiance+=uHlRimC*rf*uHlRim;}');};
        m.needsUpdate=true;});});}

    /* 兔子抬头:照 v2-player 的 rotW 绕世界轴转骨骼(混合器每帧重置骨骼,所以不累积) */
    const _r=new THREE.Quaternion(),_rp=new THREE.Quaternion(),_ri=new THREE.Quaternion(),_ax=V(0,0,0);
    function rotW(b,ax,ang){if(!b||!b.parent||!ang)return;_r.setFromAxisAngle(ax,ang);b.parent.getWorldQuaternion(_rp);_ri.copy(_rp).invert();b.quaternion.premultiply(_ri.multiply(_r).multiply(_rp));}
    function lookUp(a){const B=P.state.bones;if(!B||!P.state.mixer||a<=0)return;const F=P.wrap.rotation.y;_ax.set(Math.cos(F),0,-Math.sin(F));
      rotW(B.spine,_ax,-.14*a);rotW(B.neck,_ax,-.26*a);rotW(B.head,_ax,-.36*a);}

    /* ── 镜头 ── */
    const portrait=()=>camera.aspect<1;
    function pose(p,look,fov){camera.position.copy(p);camera.lookAt(look);if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}}
    const shot={pos:V(0,0,0),look:V(0,0,0),fov:50};
    const cam=n=>{const c=L.cams&&L.cams[n];return c?{p:V(...c[0]),l:V(...c[1]),f:c[2]}:null;};
    const CB=cam('bridge')||{p:V(10.5,5,3),l:V(6.47,3.61,-6.05),f:55},CBV=cam('bridge_v')||{p:V(-1.5,7,5),l:V(3.01,4.24,-3.49),f:60};
    const K3c=CL.K3?V(fallOf('L15').userData.top[0]+.4,CL.K3.top-.2,cliffFront(CL.K3)):V(12.6,7.3,-18.6);
    /* A:兔子身后偏右、贴着桥面的低机位,从崖脚慢慢仰到顶层雪檐 */
    function shotA(t,o){const e=sm(0,1.5,t),pr=portrait(),R0=st.B0;
      o.pos.copy(R0).addScaledVector(fD,pr?-3.1:-2.8).addScaledVector(fR,pr?.45:1.2);o.pos.y=R0.y+(pr?1.05:.92)-.12*e;
      const l0=tmp.copy(R0).addScaledVector(fD,7);l0.y=R0.y+1.0;o.look.lerpVectors(l0,K3c,(pr?.85:.7)*e);o.fov=pr?66:50;return o;}
    /* B1:横屏拱桥全景慢慢推一点;竖屏从星门往下摇,摇到哪层哪层崩 */
    const PAN=[[2.0,V(gateP.x,gateP.y+.6,gateP.z)],[2.4,K3c],[3.4,CL.K2?V(fallOf('L14').userData.top[0]+.3,CL.K2.top-.3,cliffFront(CL.K2)):V(10.3,4.7,-13.6)],
      [4.4,CL.K1?V(fallOf('L13').userData.top[0]+.3,CL.K1.top-.4,cliffFront(CL.K1)):V(8.7,2.1,-9.4)],[5.5,V(7.4,1.4,-8.0)]];
    const CLF=V(10.6,4.4,-15.2),B1l=CB.l.clone().lerp(CLF,.6);
    function shotB1(t,o){if(!portrait()){const e=sm(T.B1,T.B2,t);o.pos.copy(CB.p).lerp(CLF,.1*e);o.look.copy(B1l);o.fov=44;return o;}
      let i=0;while(i<PAN.length-2&&t>PAN[i+1][0])i++;const [ta,a]=PAN[i],[tb,b]=PAN[i+1];o.look.lerpVectors(a,b,sm(ta,tb,t));
      o.pos.copy(CBV.p);o.pos.y+=.3;o.fov=50;return o;}
    /* B2:推向冰湖,俯角加大;竖屏裂纹冲向画面底部的桥 */
    const B2p=V(8.5,8.0,2.5),B2l=V(5.0,.5,-5.8),B2pv=V(-.6,6.8,3.8),B2lv=V(6.6,1.2,-9.0);
    function shotB2(t,o){const e=sm(T.B2,T.B2+1.6,t);
      if(!portrait()){o.pos.copy(CB.p).lerp(CLF,.1).lerp(B2p,e);o.look.copy(B1l).lerp(B2l,e);o.fov=44+6*e;return o;}
      o.pos.copy(CBV.p);o.pos.y+=.3;o.pos.lerp(B2pv,e);o.look.copy(PAN[PAN.length-1][1]).lerp(B2lv,e);o.fov=50+12*e;return o;}
    /* 只改俯仰,让点 tg 落在画面竖向 ny 处(-1 底、1 顶);镜头不滚转,所以横向偏移不影响竖向位置 */
    function aimPitch(o,tg,ny,w){if(!(w>0))return;const fx=o.look.x-o.pos.x,fz=o.look.z-o.pos.z,fh=Math.hypot(fx,fz)||1,fy=o.look.y-o.pos.y;
      const gx=tg.x-o.pos.x,gz=tg.z-o.pos.z,gy=tg.y-o.pos.y,gh=(gx*fx+gz*fz)/fh;
      const p0=Math.atan2(fy,fh),p1=Math.atan2(gy,gh)-Math.atan(ny*Math.tan(o.fov*Math.PI/360)),p=p0+(p1-p0)*w,D=Math.hypot(fh,fy);
      o.look.set(o.pos.x+fx/fh*Math.cos(p)*D,o.pos.y+Math.sin(p)*D,o.pos.z+fz/fh*Math.cos(p)*D);}
    /* 只改水平朝向(绕竖轴),让点 tg 落在画面横向 nx 处;俯仰小于 30° 时两次迭代足够 */
    function aimYaw(o,tg,nx,w){if(!(w>0))return;const tw=Math.tan(o.fov*Math.PI/360)*camera.aspect;
      for(let k=0;k<2;k++){_f.subVectors(o.look,o.pos).normalize();_rt.crossVectors(_f,UPV).normalize();_d.subVectors(tg,o.pos);
        const z=Math.max(.3,_d.dot(_f)),cur=_d.dot(_rt)/(z*tw),a=(Math.atan(cur*tw)-Math.atan(nx*tw))*w;
        const fx=o.look.x-o.pos.x,fz=o.look.z-o.pos.z,c=Math.cos(a),sn=Math.sin(a);
        o.look.x=o.pos.x+fx*c-fz*sn;o.look.z=o.pos.z+fx*sn+fz*c;}}
    const ndcY=(o,tg)=>{const fx=o.look.x-o.pos.x,fz=o.look.z-o.pos.z,fh=Math.hypot(fx,fz)||1,gh=((tg.x-o.pos.x)*fx+(tg.z-o.pos.z)*fz)/fh;
      return Math.tan(Math.atan2(tg.y-o.pos.y,gh)-Math.atan2(o.look.y-o.pos.y,fh))/Math.tan(o.fov*Math.PI/360);};
    /* C:兔子身后、望着星门,定住。r2:机位抬高 0.5、右移 0.8,再退到兔子约占画面高 18%;俯仰让兔子落在画面下三分之一 */
    const gD=V(gateP.x-Z.x,0,gateP.z-Z.z).normalize(),gR=V(-gD.z,0,gD.x),rabC=V(0,0,0),rabF=V(0,0,0),rabH=V(0,0,0);
    const TU={cdH:4.0,cdV:3.0,ryH:-.5,ryV:-.55,rxV:-.62,gyV:.4,gwV:0,xm:.7,ym:.72,rimH:3.6,rimV:1.8};   // gwV:竖屏收尾不再调俯仰(权重 0),只靠片名上移
    function shotC(o){const pr=portrait(),R0=st.B0;o.pos.copy(R0).addScaledVector(gD,pr?-TU.cdV:-TU.cdH).addScaledVector(gR,pr?.3+.8:.45+.8);o.pos.y=R0.y+(pr?1.6:1.2)+.5;
      o.look.copy(R0).addScaledVector(gD,8);o.look.y=R0.y+(pr?1.9:1.2);o.fov=pr?60:50;
      rabC.set(R0.x,R0.y+st.rh*.5,R0.z);if(pr)aimYaw(o,rabC,TU.rxV,1);aimPitch(o,rabC,pr?TU.ryV:TU.ryH,1);return o;}
    /* 横屏:兔子快出画时机位往左(或右)平移、镜头往下压,让兔子整只留在画里 */
    const _f=V(0,0,0),_rt=V(0,0,0),_d=V(0,0,0);
    function keepRabbit(o,w){if(!(w>0))return;const R0=st.B0,th=Math.tan(o.fov*Math.PI/360),tw=th*camera.aspect;
      _f.subVectors(o.look,o.pos).normalize();_rt.crossVectors(_f,UPV).normalize();_d.set(R0.x,R0.y+st.rh*.5,R0.z).sub(o.pos);
      const xc=_d.dot(_rt),zc=Math.max(.5,_d.dot(_f));let dl=0;
      if(xc-.35<-TU.xm*zc*tw)dl=xc-.35+TU.xm*zc*tw;else if(xc+.35>TU.xm*zc*tw)dl=xc+.35-TU.xm*zc*tw;
      if(dl){o.pos.addScaledVector(_rt,dl*w);o.look.addScaledVector(_rt,dl*w);}
      rabF.set(R0.x,R0.y-.02,R0.z);rabH.set(R0.x,R0.y+st.rh+.05,R0.z);
      if(ndcY(o,rabF)<-TU.ym)aimPitch(o,rabF,-TU.ym,w);else if(ndcY(o,rabH)>TU.ym)aimPitch(o,rabH,TU.ym,w);}
    /* R:从 C 慢慢拉回拱桥全景,再接回跟随镜头。r2:竖屏不再下摇(会把兔子压进下黑边),只靠片名上移到 10%;横屏兔子整只入画 */
    const sC={pos:V(0,0,0),look:V(0,0,0),fov:50};
    function shotR(t,o){shotC(sC);const e=sm(T.R,T.R+1.6,t),pr=portrait(),E=pr?CBV:CB;
      o.pos.lerpVectors(sC.pos,E.p,e);o.look.lerpVectors(sC.look,E.l,e);o.fov=sC.fov+((pr?56:E.f)-sC.fov)*e;
      if(pr)aimPitch(o,gateP,TU.gyV,TU.gwV*sm(T.R,T.R+.6,t));else keepRabbit(o,1);return o;}
    /* 轻震:闷响 1.25、三层崩 2.25/3.25/4.25、裂冰 6.0;B1 里一直有一点点 */
    const PULSE=[[1.25,.045,.5],[2.25,.07,.75],[3.25,.065,.75],[4.25,.06,.75],[6.0,.055,.6]];
    function shake(t){let a=t>T.B1&&t<T.B2?.01:0;PULSE.forEach(([c,amp,d])=>{const u=(t-c)/d;if(u>0&&u<1)a+=amp*Math.pow(1-u,2);});return a;}

    /* ── 每帧:在 P.tick、S.tick 之后跑,盖掉镜头 ── */
    function apply(t,after){cornices(t,after);chunkUpdate(t,!after);trailUpdate(t,!after);puffs(t,!after);cracks(t,after);mist(t,after);dustUp(t,after);after2(t,after);
      rootLine.visible=!after&&t>1.8&&t<6;rootM.uniforms.uT.value=t;
      rimHL.value=after?0:(portrait()?TU.rimV:TU.rimH)*sm(7.9,8.5,t)*(1-sm(10.6,11.8,t));}
    function tick(now,dt){
      if(!st.active){
        if(!st.played&&P.state.ready){const [x,y,z]=P.pos();
          if(y>Z.y_min&&Math.hypot(x-Z.x,z-Z.z)<Z.r)trigger();}
        if(!st.active)return;}
      if(!st.paused)st.t+=dt;const t=st.t;
      tgtPos.copy(camera.position);tgtQ.copy(camera.quaternion);tgtFov.v=camera.fov;
      /* 兔子定住,面向雪崖抬头 */
      const B=st.B0,hop=P.wrap.position.y-P.state.y;
      P.state.x=B.x;P.state.y=B.y;P.state.z=B.z;P.wrap.position.set(B.x,B.y+hop,B.z);P.wrap.rotation.y=st.rot;
      if(P.state.look){P.state.look.t=0;P.state.look.q=-1;}
      P.input.x=P.input.z=0;KEYS.forEach(c=>dispatchEvent(new KeyboardEvent('keyup',{code:c})));
      if(t>=T.END){end();return;}
      lookUp(sm(.15,.9,t)*(1-sm(T.R+.6,T.END-.3,t)));
      if(t<T.B1)shotA(t,shot);else if(t<T.B2)shotB1(t,shot);else if(t<T.C)shotB2(t,shot);else if(t<T.R)shotC(shot);else shotR(t,shot);
      pose(shot.pos,shot.look,shot.fov);
      const a=shake(t);if(a>0){camera.position.x+=a*(Math.sin(t*53.1)*.6+Math.sin(t*31.7+1)*.4);camera.position.y+=a*(Math.sin(t*47.3+2)*.6+Math.sin(t*23.9)*.4);
        camera.position.z+=a*.5*Math.sin(t*41.9+3);}
      if(t>=T.R+1.3){cutPos.copy(camera.position);cutQ.copy(camera.quaternion);
        const e=sm(T.R+1.3,T.END,t);camera.position.lerpVectors(cutPos,tgtPos,e);camera.quaternion.slerpQuaternions(cutQ,tgtQ,e);
        const f=shot.fov+(tgtFov.v-shot.fov)*e;if(camera.fov!==f){camera.fov=f;camera.updateProjectionMatrix();}}
      camera.updateMatrixWorld();
      apply(t,false);
      const bar=sm(0,.5,t)*(1-sm(T.R+1.4,T.END,t))*8;barT.style.height=barB.style.height=bar+'vh';
      title.style.opacity=(sm(T.R+.45,T.R+1.0,t)*(1-sm(T.R+1.9,T.R+2.4,t))).toFixed(3);
      const f=[0,T.B1,T.C].reduce((a,c)=>Math.max(a,1-Math.min(1,Math.abs(t-c)/.18)),0);flash.style.opacity=(f*.5).toFixed(3);
    }
    function end(){st.active=false;st.paused=false;st.t=T.END;apply(T.END,true);
      barT.style.height=barB.style.height='0';title.style.opacity=0;flash.style.opacity=0;
      document.body.classList.remove('hl');}
    cornices(0,false);chunkUpdate(0,false);trailUpdate(0,false);puffs(0,false);crackGlow.visible=crackCore.visible=false;

    const info={pieces:PCS.length,chunks:CH.length,cracks:LINES.filter(l=>l.ray).length,forks:LINES.filter(l=>!l.ray).length,
      mainLen:+(LINES.find(l=>l.main)||{len:0}).len.toFixed(2),lmax:+LMAX.toFixed(2),puffs:EV.length,iceY:+ICEY.toFixed(3),
      mainEnd:(LINES.find(l=>l.main)||{pts:[[0,0]]}).pts.slice(-1)[0].map(v=>+v.toFixed(2)),stripsFade:!!iceCv,
      rootCracks:ROOT.length,trailPts:NT,railTint:!!woodM,rim:()=>rimN};
    return {tick,trigger,replay,seek,skip,state:st,T,info,tune:TU,gate:gateP};
  }
  root.V2=root.V2||{};root.V2.w02hl=hl;
})(typeof window!=='undefined'?window:globalThis);
