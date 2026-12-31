/* w05 日光圣殿 高光「日轮穿殿」(新路线第四步)。灰模 w05-world.js、皮肤 w05-skin.js 都不改,这里只在它们上面调。
   兔子爬到上殿台阶一半时放一次(约 12 秒,点屏幕或按键可跳过):
     A 0–5.2 s   低机位在兔子身后仰拍穹顶:太阳从穹顶后面升起,光刃从殿顶散开扫过立柱,柱影顺着台阶扫下来;
     B1 5.2–7.8  左前方高处逆光广角:太阳在殿后,一圈金光从圣殿往镜头这边推,扫过云山、云海;
     B2 7.8–10.8 镜头落到星图台和兔祖师:星图连线一条条点亮,兔祖师的光环变金、荡开一圈;
     R 10.8–12.4 切回兔子身后,慢慢接回跟随镜头。之后整场留一半金色(「受过光」的状态)。
   一切都是时间 t 的纯函数,方便截图:__v2.H.seek(t) 定格在某一秒。?hl=1 或按 H 键、按「日轮」按钮重播。 */
(function(root){
  function hl(THREE,scene,G,W,S,renderer,P,camera){
    const none={tick(){},trigger(){},replay(){},seek(){},state:{active:false}};
    if(!S||!W||!W.parts)return none;
    const L=G.L,MAT=W.MAT,C=W.center,N=L.path.nodes,RAD=Math.PI/180;
    const col=h=>new THREE.Color(h);
    const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
    const cl=x=>Math.max(0,Math.min(1,x));
    const byK=k=>{const r=[];scene.traverse(o=>{if(o.userData.k===k)r.push(o);});return r;};
    const T={A:0,B1:5.2,B2:7.8,R:10.8,END:12.4};
    const AFTER=.7;    // 放完之后留下的金色比例(Fable r1:13 秒云海退回灰白,余晖要留住)

    /* 台阶方向(最后一段栈道,下 → 上)和穹顶顶点 */
    const n0=N[N.length-2],n1=N[N.length-1];
    const D=new THREE.Vector3(n1[0]-n0[0],0,n1[1]-n0[1]).normalize(),Rt=new THREE.Vector3(-D.z,0,D.x);
    const dome=byK('dome')[0],domeTop=new THREE.Vector3(5.9,9.3,-27);
    scene.updateMatrixWorld(true);
    if(dome){const b=new THREE.Box3().setFromObject(dome);b.getCenter(domeTop);domeTop.y=b.max.y;}
    const L1=L.landmarks.find(m=>m.id==='L1')||{x:5.9,z:-27};
    const waveC=new THREE.Vector3(L1.x,0,L1.z);

    /* ── 原值(皮肤调好的那一版),调色都在原值和目标之间插值 ── */
    const sky=S.skyU,fogBand=byK('fogBand')[0],fbU=fogBand&&fogBand.material.uniforms;
    const base={top:sky.top.value.clone(),mid:sky.mid.value.clone(),hor:sky.hor.value.clone(),warm:sky.warm.value.clone(),
      sunD:sky.sunD.value.clone(),glow:sky.glow.value,fog:scene.fog.color.clone(),
      sunPos:W.sun.position.clone(),sunCol:W.sun.color.clone(),sunI:W.sun.intensity,
      hemiC:W.hemi.color.clone(),hemiG:W.hemi.groundColor.clone(),rimSun:S.rimU.uSun.value.clone(),
      exp:renderer.toneMappingExposure,
      cloudE:MAT.cloud.emissive.clone(),cloudEI:MAT.cloud.emissiveIntensity,seaE:MAT.sea.emissive.clone(),
      doorI:MAT.door.emissiveIntensity,doorL:S.doorLight?S.doorLight.intensity:0,starI:MAT.star.emissiveIntensity,
      haloE:MAT.halo.emissive.clone(),haloEI:MAT.halo.emissiveIntensity,
      halos:S.sunHalos.map(h=>({s:h.scale.x,o:h.material.opacity,p:h.position.clone()})),
      fbHor:fbU?fbU.hor.value.clone():null,fbWarm:fbU?fbU.warm.value.clone():null};
    const lines=W.parts.starLines.map(l=>({m:l.material,e:l.material.emissive.clone(),i:l.material.emissiveIntensity}));
    const ring=W.parts.haloRing,ringB=ring?{e:ring.material.emissive.clone(),i:ring.material.emissiveIntensity}:null;
    /* 高光时的色板(美术审:天 #FFD9A8 → #CDB7E6,金 #E0B860) */
    const G1={top:col(0xC9BEE6),mid:col(0xF4D2C4),hor:col(0xFFE6C2),warm:col(0xFFC888),fog:col(0xFFE6C2),
      sunCol:col(0xFFDDA8),hemiC:col(0xFFE2C6),hemiG:col(0xDCC4DC),cloudE:col(0xC8946A),seaE:col(0xA07A62),
      haloE:col(0xFFF3D0),lineE:col(0xFFC860)};
    const tmpC=new THREE.Color();
    const lerpC=(out,a,b,k)=>out.copy(a).lerp(b,k);

    /* ── 金光波:云、云海、白瓷、石头、树冠上加一圈从圣殿往外推的金边,推过之后留一层暖金 ── */
    const waveU={uWC:{value:waveC},uWR:{value:-50},uWA:{value:0},uWG:{value:0},uWCol:{value:new THREE.Vector3(1.5,.9,.36)},uWIn:{value:new THREE.Vector3(1.03,.80,.52)},uWAdd:{value:new THREE.Vector3(.16,.08,0)},uWLine:{value:new THREE.Vector3(1.05,.72,.3)},uWSh:{value:new THREE.Vector3(.86,.8,.94)}};
    function wavify(m){
      const prev=m.onBeforeCompile,own=Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey'),prevKey=own?m.customProgramCacheKey.bind(m):null;
      m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);Object.assign(sh.uniforms,waveU);
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWv;')
          .replace('#include <begin_vertex>',`#include <begin_vertex>
          {vec4 wq=vec4(transformed,1.);
           #ifdef USE_INSTANCING
           wq=instanceMatrix*wq;
           #endif
           vWv=(modelMatrix*wq).xyz;}`);
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWv;uniform vec3 uWC,uWCol,uWIn,uWAdd,uWLine,uWSh;uniform float uWR,uWA,uWG;')
          .replace('#include <opaque_fragment>',`{float dW=length(vWv.xz-uWC.xz),x=(dW-uWR)/3.2;
           float crest=clamp(exp(-x*x)*uWA,0.,1.),inside=smoothstep(uWR+1.5,uWR-4.,dW)*uWG;
           float xl=(dW-uWR)/(1.+.12*max(uWR,0.)),line=clamp((xl>0.?exp(-xl*xl*5.):exp(-xl*xl*.7))*uWA,0.,1.);   // 波前:外沿利、里面拖一段,越远越宽(远处云海上才看得见)
           float lk=smoothstep(.3,.8,dot(outgoingLight,vec3(.3,.59,.11)));   // r5:受光面染暖、暗面留淡紫(Fable r4:整屏一片米黄)
           outgoingLight*=mix(vec3(1.),uWCol,crest);outgoingLight=outgoingLight*mix(vec3(1.),mix(uWSh,uWIn,lk),inside)+uWAdd*inside*lk+uWLine*line;}
          #include <opaque_fragment>`);};
      m.customProgramCacheKey=()=>(prevKey?prevKey():'own'+m.uuid)+'+wave';
      m.needsUpdate=true;
    }
    [MAT.cloud,MAT.bank,MAT.canopy,MAT.stone,MAT.white,MAT.sea].forEach(m=>m&&wavify(m));
    {const own=new Set([MAT.cloud,MAT.bank,MAT.canopy,MAT.stone,MAT.white,MAT.sea,MAT.gold]),ex=new Set();   // r5:栏杆、彩旗、绳也吃暖光(Fable r4:还是冷白)
      scene.traverse(o=>{if(o.isMesh&&['bridgeRail','bridgePost','post','rope','banner'].includes(o.userData.k))[].concat(o.material).forEach(m=>{if(!own.has(m))ex.add(m);});});
      ex.forEach(wavify);}

    /* ── 光刃:从太阳那边散开的几道长条,加色混合、不写深度,被穹顶和立柱挡住的部分自然看不见 ── */
    const NB=7,bPos=new Float32Array(NB*4*3),bUv=new Float32Array(NB*4*2),bI=new Float32Array(NB*4),bIdx=[];
    for(let i=0;i<NB;i++){const o=i*4;bUv.set([0,-1, 0,1, 1,-1, 1,1],o*2);bIdx.push(o,o+2,o+1,o+1,o+2,o+3);}
    const bg=new THREE.BufferGeometry();
    bg.setAttribute('position',new THREE.BufferAttribute(bPos,3));bg.setAttribute('uv',new THREE.BufferAttribute(bUv,2));
    bg.setAttribute('bi',new THREE.BufferAttribute(bI,1));bg.setIndex(bIdx);
    const bladeM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,side:THREE.DoubleSide,
      uniforms:{c:{value:col(0xFFE0A6)}},
      vertexShader:`attribute float bi;varying vec2 vU;varying float vI;void main(){vU=uv;vI=bi;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform vec3 c;varying vec2 vU;varying float vI;
        void main(){float s=vU.x,x=vU.y;float a=smoothstep(0.,.06,s)*pow(1.-s,1.6)*exp(-x*x*3.2)*vI;
          gl_FragColor=vec4(c*a,a);
          #include <colorspace_fragment>
        }`});
    const blades=new THREE.Mesh(bg,bladeM);blades.frustumCulled=false;blades.visible=false;blades.renderOrder=5;scene.add(blades);
    const BL=[...Array(NB)].map((_,i)=>({phi:(i/NB)*Math.PI*2+(i%2?.35:0),al:.5+.22*((i*37)%7)/6,w:.55+.5*((i*53)%5)/4,ph:i*1.7}));
    /* ── 穿柱光束(A 段,Fable r1):从殿里柱缝往台阶下打出来的四道暖光,慢慢横扫过台阶和兔子。和光刃同一个材质 ── */
    const NS=4,SO=[-1.3,-.48,.48,1.3],sPos=new Float32Array(NS*4*3),sUv=new Float32Array(NS*4*2),sI=new Float32Array(NS*4),sIdx=[];
    for(let i=0;i<NS;i++){const o=i*4;sUv.set([0,-1, 0,1, 1,-1, 1,1],o*2);sIdx.push(o,o+2,o+1,o+1,o+2,o+3);}
    const sg=new THREE.BufferGeometry();
    sg.setAttribute('position',new THREE.BufferAttribute(sPos,3));sg.setAttribute('uv',new THREE.BufferAttribute(sUv,2));
    sg.setAttribute('bi',new THREE.BufferAttribute(sI,1));sg.setIndex(sIdx);
    const shafts=new THREE.Mesh(sg,bladeM);shafts.frustumCulled=false;shafts.visible=false;shafts.renderOrder=5;scene.add(shafts);
    /* 兔子的暖光(Fable r1:兔子是灰剪影):殿那边一盏打轮廓,镜头这边一盏补暖。开场就建好(强度 0),免得中途加灯让全场材质重编译 */
    const rimL=new THREE.PointLight(0xFFD98A,0,7,2),fillL=new THREE.PointLight(0xFFD6A0,0,6,2);scene.add(rimL,fillL);
    const sV=[...Array(5)].map(()=>new THREE.Vector3());
    function shaftsAt(t,camPos,k){
      shafts.visible=k>.002;if(!shafts.visible)return;
      const B=st.B0,u=sm(1.4,5.0,t),[Os,Es,dir,w,m]=sV,y1=(L1.y!=null?L1.y:6.2)+1.3;
      for(let i=0;i<NS;i++){
        Os.set(L1.x,y1,L1.z).addScaledVector(D,-1.75).addScaledVector(Rt,SO[i]);
        Es.copy(B).addScaledVector(D,-.7).addScaledVector(Rt,SO[i]*1.3+2.4*(u-.5));Es.y=B.y+.25;
        dir.copy(Es).sub(Os).normalize();m.copy(Os).lerp(Es,.5).sub(camPos);w.crossVectors(dir,m).normalize();
        const w0=.16,w1=.5+.12*(i%2),o=i*12;
        sPos.set([Os.x-w.x*w0,Os.y-w.y*w0,Os.z-w.z*w0, Os.x+w.x*w0,Os.y+w.y*w0,Os.z+w.z*w0,
          Es.x-w.x*w1,Es.y-w.y*w1,Es.z-w.z*w1, Es.x+w.x*w1,Es.y+w.y*w1,Es.z+w.z*w1],o);
        const I=k*1.0*(.72+.28*Math.sin(t*1.1+i*1.9));sI.set([I,I,I,I],i*4);}
      sg.attributes.position.needsUpdate=true;sg.attributes.bi.needsUpdate=true;
    }
    let bunM=null;const bunWarm=col(0x8A5530),bunRim={value:0};   // 兔子自发光(皮肤给的灰 3C383C)过场里往暖金推
    function bunnyLightAt(k){const B=st.B0;
      rimL.position.copy(B).addScaledVector(D,.9).addScaledVector(Rt,.5);rimL.position.y=B.y+1.3;rimL.intensity=10*k;
      fillL.position.copy(B).addScaledVector(D,-1.3).addScaledVector(Rt,-.3);fillL.position.y=B.y+1.0;fillL.intensity=3.8*k;
      if(!bunM){bunM=[];P.wrap.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>{if(!m.emissive||bunM.some(b=>b.m===m))return;bunM.push({m,e:m.emissive.clone()});
        const prev=m.onBeforeCompile;m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);sh.uniforms.uBR=bunRim;   // r5:兔子自带一圈暖金边(Fable r4:收尾兔子泡在雾里、灰紫)
          sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uBR;').replace('#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.68,.3)*uBR*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),1.5);');};
        m.customProgramCacheKey=()=>'bunRim'+m.uuid;m.needsUpdate=true;});});}
      bunRim.value=1.15*k;bunM.forEach(b=>b.m.emissive.copy(b.e).lerp(bunWarm,k));}

    /* ── 兔祖师光环:变金时外面一团光晕＋荡开的一圈 ── */
    const gc=document.createElement('canvas');gc.width=gc.height=128;{const x=gc.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.4)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}
    const glowTex=new THREE.CanvasTexture(gc);glowTex.colorSpace=THREE.SRGBColorSpace;
    let ringGlow=null,ripple=null;
    if(ring){const p=new THREE.Vector3();ring.getWorldPosition(p);
      ringGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xFFD27A,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
      ringGlow.position.copy(p);ringGlow.scale.set(2.2,2.2,1);scene.add(ringGlow);
      ripple=new THREE.Mesh(new THREE.TorusGeometry(ring.geometry.parameters.radius,.025,6,72),
        new THREE.MeshBasicMaterial({color:0xFFD480,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
      ring.parent.add(ripple);ripple.position.copy(ring.position);ripple.rotation.copy(ring.rotation);ripple.visible=false;}
    /* 星线辉光(Fable r1:星线太细太淡):每条线下面垫一条宽的软光带,星点上各一团光 */
    const sc=document.createElement('canvas');sc.width=4;sc.height=64;{const x=sc.getContext('2d'),g=x.createLinearGradient(0,0,0,64);
      g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,4,64);}
    const stripeTex=new THREE.CanvasTexture(sc);stripeTex.colorSpace=THREE.SRGBColorSpace;
    const lineGlow=W.parts.starLines.map(l=>{const len=l.geometry.parameters.width;
      const m=new THREE.Mesh(new THREE.PlaneGeometry(len+.08,.16),new THREE.MeshBasicMaterial({map:stripeTex,color:0xFFB347,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
      m.position.copy(l.position);m.position.y+=.012;m.rotation.set(-Math.PI/2,0,l.rotation.y,'YXZ');m.renderOrder=4;l.parent.add(m);return m;});
    const starGlow=W.parts.stars.filter(s=>s.userData.k==='starDot').map(s=>{const g=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xFFD27A,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
      g.position.copy(s.position);g.position.y+=.05;g.scale.set(.32,.32,1);s.parent.add(g);return g;});

    /* ── 画面上的东西:上下黑边、片名、切镜时一闪 ── */
    const css=document.createElement('style');css.textContent=`
      .hlbar{position:fixed;left:0;right:0;height:0;background:#17141F;z-index:7;pointer-events:none;transition:none}
      #hlTop{top:0}#hlBot{bottom:0}
      #hlTitle{position:fixed;left:0;right:0;top:16%;text-align:center;z-index:8;pointer-events:none;opacity:0;
        font-family:"Songti SC","STSong","Noto Serif SC",serif;font-size:clamp(26px,5.2vw,54px);letter-spacing:.5em;padding-left:.5em;
        color:#FFF6E0;text-shadow:0 1px 2px rgba(110,62,20,.85),0 2px 10px rgba(130,70,20,.6),0 0 40px rgba(255,170,80,.75)}
      #hlTitle small{display:block;font-size:.32em;letter-spacing:.6em;margin-top:.7em;color:#FFEBC8;opacity:.9}
      #hlFlash{position:fixed;inset:0;z-index:6;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 40%,#FFF6E2 0%,#FFE2B0 60%,#FFD39A 100%)}
      body.hl #ui,body.hl #joy,body.hl #jump,body.hl #stat{display:none}
      @media (max-aspect-ratio:4/5){#hlTitle{top:18%}}`;
    document.head.appendChild(css);
    const mk=(id,cls,html)=>{const d=document.createElement('div');d.id=id;if(cls)d.className=cls;if(html)d.innerHTML=html;document.body.appendChild(d);return d;};
    const barT=mk('hlTop','hlbar'),barB=mk('hlBot','hlbar'),title=mk('hlTitle','','日轮穿殿<small>SUN THROUGH THE TEMPLE</small>'),flash=mk('hlFlash');

    /* ── 状态 ── */
    const st={active:false,played:false,t:0,paused:false,B0:new THREE.Vector3(),rot:0,camEnd:null};
    const KEYS=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
    const tgtPos=new THREE.Vector3(),tgtQ=new THREE.Quaternion(),tgtFov={v:45};
    const cutPos=new THREE.Vector3(),cutQ=new THREE.Quaternion();
    const vA=new THREE.Vector3(),vB=new THREE.Vector3(),vC=new THREE.Vector3(),sunDirS=new THREE.Vector3(),Ld=new THREE.Vector3(),O=new THREE.Vector3();
    const mtx=new THREE.Matrix4();

    function trigger(){if(!P.state.ready)return;
      st.active=true;st.played=true;st.t=0;st.B0.set(P.state.x,P.state.y,P.state.z);st.rot=P.wrap.rotation.y;
      document.body.classList.add('hl');}
    function replay(){if(!P.state.ready)return;
      const m=.55,x=n0[0]+(n1[0]-n0[0])*m,z=n0[1]+(n1[1]-n0[1])*m;
      P.teleport(x,z);P.wrap.rotation.y=Math.atan2(D.x,D.z);P.state.look.t=0;trigger();}
    function seek(t){st.paused=true;if(!st.active)replay();st.t=t;}
    function skip(){if(st.active&&st.t>.6&&st.t<T.R)st.t=T.R;}
    addEventListener('keydown',e=>{if(e.code==='KeyH'&&!e.repeat){replay();return;}
      if(st.active&&!e.repeat&&!KEYS.includes(e.code)&&e.code!=='Space')skip();});
    addEventListener('pointerdown',()=>{if(st.active)skip();},true);

    /* 镜头:位置、看向、视角 */
    function pose(p,look,fov){camera.position.copy(p);camera.lookAt(look);if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}}
    function shotA(t,out){   // 兔子身后低机位,慢慢推近
      const u=sm(0,T.B1,t),B=st.B0,pt=camera.aspect<1;   // 竖屏(Fable r1:穹顶被切)退远一点、放宽、看高一点
      out.pos.copy(B).addScaledVector(D,-(3.7-1.0*u+(pt?.9:0))).addScaledVector(Rt,.45);out.pos.y=B.y+.42+.3*u;
      out.look.copy(B).setY(B.y+.55).lerp(vC.copy(domeTop).setY(domeTop.y+.2),.6+.08*u+(pt?.12:0));out.fov=(pt?66:54)-5*u;return out;}
    const vS=new THREE.Vector3(),Yax=new THREE.Vector3(0,1,0),B1EL=6*RAD;
    function shotB1(t,out){  // 台阶那一侧远处的长焦:圣殿居中,太阳压在殿后右上,金光圈在殿后云海上往外推
      const u=sm(T.B1,T.B2,t),asp=Math.min(1,Math.max(.4,camera.aspect/1.78));
      const a=(asp<.8?10:20*asp)*RAD,dist=asp<.8?20-3*u:13-2*u,h=.5+.5*u;   // Fable r1:推近,圣殿占画面三分之一
      vS.set(D.x,0,D.z).normalize().applyAxisAngle(Yax,a);
      out.pos.set(domeTop.x-vS.x*dist,domeTop.y+h,domeTop.z-vS.z*dist);
      out.look.set(domeTop.x,domeTop.y-.5,domeTop.z);out.fov=asp<.8?50:34;return out;}
    function shotB2(t,out){  // 星图台＋兔祖师
      const u=sm(T.B2,T.R,t),pt=camera.aspect<1;
      out.pos.set(.35+1.1*u,2.55-.25*u,3.0+.2*u);out.look.set(3.35+.25*u,1.35+.15*u,-1.7);out.fov=50-4*u;
      if(pt){out.pos.z+=1.4;out.pos.y+=.35;out.look.lerp(vC.set(2.55,1.05,-.45),.55);out.fov=58-4*u;}   // 竖屏(Fable r1:星图台左边被切)
      return out;}
    function shotR(t,out){   // 切回兔子身后
      const B=st.B0;out.pos.copy(B).addScaledVector(D,-2.9).addScaledVector(Rt,.35);out.pos.y=B.y+.95;
      out.look.copy(B).setY(B.y+.6).addScaledVector(D,3);out.fov=50;return out;}
    const shot={pos:new THREE.Vector3(),look:new THREE.Vector3(),fov:45};

    /* 调色:g 0 → 1 */
    function grade(g){
      lerpC(sky.top.value,base.top,G1.top,g);lerpC(sky.mid.value,base.mid,G1.mid,g);lerpC(sky.hor.value,base.hor,G1.hor,g);
      lerpC(sky.warm.value,base.warm,G1.warm,g);sky.glow.value=base.glow*(1+.7*g);
      lerpC(scene.fog.color,base.fog,G1.fog,g);
      if(fbU){lerpC(fbU.hor.value,base.fbHor,G1.hor,g);lerpC(fbU.warm.value,base.fbWarm,G1.warm,g);}
      lerpC(W.sun.color,base.sunCol,G1.sunCol,g);W.sun.intensity=base.sunI*(1+.18*g);
      lerpC(W.hemi.color,base.hemiC,G1.hemiC,g);lerpC(W.hemi.groundColor,base.hemiG,G1.hemiG,g);
      lerpC(MAT.cloud.emissive,base.cloudE,G1.cloudE,g);MAT.bank.emissive.copy(MAT.cloud.emissive);
      lerpC(MAT.sea.emissive,base.seaE,G1.seaE,g);
      MAT.door.emissiveIntensity=base.doorI*(1+.7*g);if(S.doorLight)S.doorLight.intensity=base.doorL*(1+.6*g);
      renderer.toneMappingExposure=base.exp*(1+.05*g);
      waveU.uWG.value=g;
    }
    /* 太阳(天上那颗＋真光)。k=0 回原位;dirS=从镜头看的太阳方向,elL=真光仰角,azL=真光相对台阶方向的偏角 */
    function sunAt(camPos,dirS,k,elL,azL,haloK){
      vA.copy(camPos).addScaledVector(dirS,250).sub(C).normalize();
      sky.sunD.value.copy(base.sunD).lerp(vA,k).normalize();
      S.sunHalos.forEach((h,i)=>{const b=base.halos[i];vB.copy(camPos).addScaledVector(dirS,215);h.position.copy(b.p).lerp(vB,k);
        const s=b.s*(1+haloK*(i?1.6:1.5));h.scale.set(s,s,1);h.material.opacity=Math.min(1,b.o*(1+haloK*(i?.35:.9)));});
      Ld.copy(D).applyAxisAngle(vC.set(0,1,0),azL).multiplyScalar(Math.cos(elL));Ld.y=Math.sin(elL);Ld.normalize();
      vB.copy(base.sunPos).sub(C).normalize().lerp(Ld,k).normalize();
      W.sun.position.copy(C).addScaledVector(vB,40);
      S.rimU.uSun.value.copy(base.rimSun).lerp(vB,k).normalize();
    }
    function bladesAt(t,camPos,k){
      blades.visible=k>.002;if(!blades.visible)return;
      const dist=O.distanceTo(camPos);vA.copy(camPos).sub(O).normalize();
      const u=vB.crossVectors(vA,vC.set(0,1,0)).normalize(),v=new THREE.Vector3().crossVectors(u,vA);
      const sweep=t*.11;
      for(let i=0;i<NB;i++){const b=BL[i],phi=b.phi+sweep,al=b.al;
        const dir=new THREE.Vector3().copy(vA).multiplyScalar(Math.cos(al)).addScaledVector(u,Math.cos(phi)*Math.sin(al)).addScaledVector(v,Math.sin(phi)*Math.sin(al)).normalize();
        const len=dist*.8,E=new THREE.Vector3().copy(O).addScaledVector(dir,len),mid=new THREE.Vector3().copy(O).lerp(E,.5);
        const w=new THREE.Vector3().crossVectors(dir,mid.sub(camPos)).normalize();
        const w0=.08,w1=b.w*2.0,o=i*12;
        bPos.set([O.x-w.x*w0,O.y-w.y*w0,O.z-w.z*w0, O.x+w.x*w0,O.y+w.y*w0,O.z+w.z*w0,
          E.x-w.x*w1,E.y-w.y*w1,E.z-w.z*w1, E.x+w.x*w1,E.y+w.y*w1,E.z+w.z*w1],o);
        const I=k*.30*(.55+.45*Math.sin(t*1.3+b.ph));bI.set([I,I,I,I],i*4);}
      bg.attributes.position.needsUpdate=true;bg.attributes.bi.needsUpdate=true;
    }
    function starsAt(t){   // B2:星图连线一条条亮,之后留一半
      lines.forEach((l,i)=>{const t0=T.B2+.45+i*.24,on=sm(t0,t0+.35,t),settle=sm(t0+.5,t0+1.4,t);
        const I=t>=T.END?1.5:l.i+(2.9-l.i)*on-(1.2*settle);
        lerpC(l.m.emissive,l.e,G1.lineE,t>=T.END?1:on);l.m.emissiveIntensity=I;
        const k=t>=T.END?.5:on*(1-.5*settle);W.parts.starLines[i].scale.z=1+1.6*k;   // 加粗,之后留一半
        if(lineGlow[i])lineGlow[i].material.opacity=t>=T.END?.25:.5*on*(1-.55*settle);});
      starGlow.forEach((g,i)=>{const t0=T.B2+.35+i*.2,on=sm(t0,t0+.3,t);g.material.opacity=t>=T.END?.2:.5*on*(1-.6*sm(T.R,T.END,t));});
      MAT.star.emissiveIntensity=base.starI*(1+.8*sm(T.B2+.3,T.B2+1.2,t)-.35*sm(T.R,T.END,t));
      if(ring){const r0=T.B2+1.7,on=sm(r0,r0+.4,t),af=t>=T.END?.5:1-.5*sm(T.R,T.END,t);
        lerpC(ring.material.emissive,ringB.e,G1.lineE,on);ring.material.emissiveIntensity=ringB.i+(3.2-ringB.i)*on*af;
        lerpC(MAT.halo.emissive,base.haloE,G1.haloE,on);MAT.halo.emissiveIntensity=base.haloEI+(1.35-base.haloEI)*on*af;   // r5:光环更亮(Fable r4)
        if(on>0&&!ring.userData.thick){const q=ring.geometry.parameters;ring.geometry=new THREE.TorusGeometry(q.radius,q.tube*2,8,q.tubularSegments);ring.userData.thick=1;}
        ringGlow.material.opacity=.85*on*af;
        const q=(t-r0-.15)/1.1;ripple.visible=q>0&&q<1&&t<T.END;
        if(ripple.visible){const s=1+1.4*q;ripple.scale.set(s,s,1);ripple.material.opacity=.9*(1-q)*(1-q);}}
    }

    /* 每帧:在 P.tick、S.tick 之后跑,盖掉镜头 */
    function tick(now,dt){
      if(!st.active){
        if(!st.played&&P.state.ready){const x=P.state.x,z=P.state.z;
          if(P.state.y>5.25&&Math.hypot(x-L1.x,z-L1.z)<6)trigger();}
        if(!st.active){afterGlow();return;}}
      if(!st.paused)st.t+=dt;const t=st.t;
      /* 跟随镜头这一帧算出来的位置,留给最后接回去 */
      tgtPos.copy(camera.position);tgtQ.copy(camera.quaternion);tgtFov.v=camera.fov;
      /* 兔子定住(回头看镜头的动作照常) */
      const B=st.B0,hop=P.wrap.position.y-P.state.y;
      P.state.x=B.x;P.state.y=B.y;P.state.z=B.z;P.wrap.position.set(B.x,B.y+hop,B.z);P.wrap.rotation.y=st.rot;
      if(P.state.look){P.state.look.t=0;P.state.look.q=-1;}   // 过场里不回头、不冒问号,一直看着圣殿
      P.input.x=P.input.z=0;KEYS.forEach(c=>dispatchEvent(new KeyboardEvent('keyup',{code:c})));

      if(t>=T.END){end();return;}
      /* 镜头 */
      if(t<T.B1)shotA(t,shot);else if(t<T.B2)shotB1(t,shot);else if(t<T.R)shotB2(t,shot);else shotR(t,shot);
      if(t<T.R)pose(shot.pos,shot.look,shot.fov);
      else{pose(shot.pos,shot.look,shot.fov);cutPos.copy(camera.position);cutQ.copy(camera.quaternion);
        const e=sm(T.R+.25,T.END,t);camera.position.lerpVectors(cutPos,tgtPos,e);camera.quaternion.slerpQuaternions(cutQ,tgtQ,e);
        const f=shot.fov+(tgtFov.v-shot.fov)*e;if(camera.fov!==f){camera.fov=f;camera.updateProjectionMatrix();}}

      /* 太阳:A 段从穹顶后面升起(相对穹顶顶点的仰角 −7° → +8°),之后定在那里,R 段回原位 */
      const camA=shotA(Math.min(t,T.B1),{pos:new THREE.Vector3(),look:new THREE.Vector3(),fov:45}).pos;
      vA.copy(domeTop).sub(camA);const el0=Math.atan2(vA.y,Math.hypot(vA.x,vA.z)),az0=Math.atan2(vA.x,vA.z),dDome=vA.length();
      const off=(-7+15*sm(.2,T.B1,Math.min(t,T.B1)))*RAD,el=el0+off;
      sunDirS.set(Math.sin(az0)*Math.cos(el),Math.sin(el),Math.cos(az0)*Math.cos(el));
      if(t>=T.B1&&t<T.R)sunDirS.set(Math.sin(az0)*Math.cos(B1EL),Math.sin(B1EL),Math.cos(az0)*Math.cos(B1EL));
      const kS=sm(0,.5,t)*(1-sm(T.R,T.END,t));
      const crest=sm(1.2,2.6,t)*(1-.45*sm(T.B1-.6,T.B1+.4,t));
      sunAt(t>=T.B1&&t<T.R?shot.pos:camA,sunDirS,kS,(7+14*sm(0,T.B2,t))*RAD,(9-17*sm(0,T.B1,t))*RAD,crest*(t<T.R?1:0));
      /* 光刃只在 A 段:原点在太阳和穹顶之间 */
      O.copy(camA).addScaledVector(sunDirS,dDome+1.1);
      bladesAt(t,camA,t<T.B1?sm(1.4,2.8,t)*(1-sm(T.B1-.7,T.B1,t)):0);
      shaftsAt(t,camA,t<T.B1?sm(1.4,2.6,t)*(1-sm(T.B1-.5,T.B1,t)):0);
      bunnyLightAt(sm(1.0,2.6,t)*(1-sm(T.R+.6,T.END,t)));
      S.rimU.uRimK.value=1+1.3*sm(1.6,3.2,t)*(1-sm(T.R,T.END,t))+(.25*sm(T.R,T.END,t));
      /* 调色 */
      grade(.62*sm(1.6,4.6,t)+.38*sm(T.B1,T.B2,t)-(1-AFTER)*sm(T.R,T.END,t));
      /* 开场先压暗(天地屏住气),光柱和太阳出来以后再亮回去:白场景里光柱只有在暗处才看得见 */
      renderer.toneMappingExposure*=1-.38*sm(0,.7,t)*(1-sm(2.6,4.6,t));
      /* 金光波 */
      const R=t<8.4?32*sm(5.0,8.4,t):32+(t-8.4)*34;
      waveU.uWR.value=t<5?-50:R;waveU.uWA.value=t<5?0:sm(5,5.4,t)*(1-.45*sm(7.6,9.6,t))*(1-sm(T.R,T.END,t));
      starsAt(t);
      /* 黑边、片名、闪白 */
      const bar=sm(0,.5,t)*(1-sm(T.R+.2,T.END,t))*8;barT.style.height=barB.style.height=bar+'vh';
      title.style.opacity=(sm(T.B1+.4,T.B1+1.1,t)*(1-sm(T.B2-.5,T.B2,t))).toFixed(3);
      const fl=[T.B1,T.B2,T.R].reduce((a,c)=>Math.max(a,1-Math.min(1,Math.abs(t-c)/.18)),0);flash.style.opacity=(fl*.55).toFixed(3);
    }
    /* 放完以后(Fable r3):兔子身后留一盏小暖灯打轮廓,跟着兔子走;云的自发光多留一点金 */
    const AFTER_RIM=.48;
    function afterGlow(){if(!rimL.userData.after)return;   // 灯放在兔子背对镜头的那一侧,任何机位都是轮廓光
      const x=P.state.x,y=P.state.y,z=P.state.z;let dx=x-camera.position.x,dz=z-camera.position.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
      rimL.position.set(x+dx*.9-dz*.35,y+1.25,z+dz*.9+dx*.35);}
    function end(){st.active=false;st.paused=false;st.t=T.END;
      grade(AFTER);lerpC(MAT.cloud.emissive,base.cloudE,G1.cloudE,.85);MAT.bank.emissive.copy(MAT.cloud.emissive);
      sunAt(camera.position,sunDirS,0,0,0,0);S.rimU.uRimK.value=1.25;
      waveU.uWR.value=1e4;waveU.uWA.value=0;blades.visible=false;shafts.visible=false;bunnyLightAt(AFTER_RIM);rimL.intensity=20*AFTER_RIM;fillL.intensity=0;bunRim.value=1.5;if(bunM)bunM.forEach(b=>b.m.emissive.copy(b.e).lerp(bunWarm,.75));   // r5:收尾轮廓光 ×2(Fable r4:兔子泡在雾里)
      rimL.userData.after=1;afterGlow();starsAt(T.END);
      barT.style.height=barB.style.height='0';title.style.opacity=0;flash.style.opacity=0;
      document.body.classList.remove('hl');}

    return {tick,trigger,replay,seek,skip,state:st,T,waveU,blades};
  }
  root.V2=root.V2||{};root.V2.w05hl=hl;
})(typeof window!=='undefined'?window:globalThis);
