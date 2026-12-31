/* 新路线 皮肤(世界 v2 公共):白模搭好形状后,照原画 04-moon-star-sea 换材质、上夜色和灯光。普通 <script>,不 import:
   const S=V2.skin(THREE,scene,ground,W,renderer)  →  {tick(now,camera,P),freeze(sec),ocean,whale}   P＝V2.player 的返回      ?skin=0 不上皮肤,回到白模对比
   有 v2-ocean.js / v2-whale.js 就上真海和跃身鲸鱼(没加载到退回老海、天上幽灵鲸);freeze(秒) 把海浪和鲸鱼停在一轮里的第几秒,截图用,freeze(null) 放开。
   只换「长什么样」,不动形状和高度(走路判定全在 v2-ground.js);白模物件靠 userData.k 认。
   手机 30 帧预算:不开后期泛光,发光一律用叠加光晕贴片;真点光只有 4 盏,每帧挪到离兔子最近的灯上。 */
(function(root){
  function skin(THREE,scene,G,W,renderer){
    const L=G.L,MAT=W.MAT,C=W.center,ticks=[];
    const byK=k=>{const r=[];scene.traverse(o=>{if(o.userData.k===k)r.push(o);});return r;};
    const col=h=>new THREE.Color(h);
    const keep=m=>{W.mats.push(m);return m;};   // 进 W.mats,线框按钮才管得到
    function canvasTex(w,h,draw,srgb){
      const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
      const t=new THREE.CanvasTexture(c);if(srgb!==false)t.colorSpace=THREE.SRGBColorSpace;
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
    }
    let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;   // 固定种子:每次打开长一样,截图好对比

    /* ── 夜色:天穹渐变(顶深蓝→地平线雾蓝),雾和地平线同色,远处的岛自然化进天里 ── */
    const HORIZON=0x3E58A0,ZENITH=0x070F33;
    scene.background=null;scene.fog=new THREE.Fog(HORIZON,38,150);
    const moonDir=new THREE.Vector3(-60,70,-120).normalize();
    const sky=new THREE.Mesh(new THREE.SphereGeometry(260,48,24),new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,fog:false,
      uniforms:{top:{value:col(ZENITH)},mid:{value:col(0x16245E)},hor:{value:col(HORIZON)},moon:{value:moonDir}},
      vertexShader:`varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:`uniform vec3 top,mid,hor,moon;varying vec3 vD;
        void main(){float y=max(vD.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.18,y));c=mix(c,top,smoothstep(.18,.75,y));
          float m=max(dot(vD,moon),0.);c+=vec3(.55,.62,.85)*pow(m,24.)*.5+vec3(.3,.36,.6)*pow(m,4.)*.12;   // 月亮周围一圈亮
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}));
    sky.position.copy(C);sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);

    /* 月亮:白模的球变成发光圆盘＋大光晕 */
    const glowTex=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w);});
    const halo=(color,size,opacity)=>{const s=new THREE.Sprite(keep(new THREE.SpriteMaterial({map:glowTex,color,transparent:true,opacity,
      blending:THREE.AdditiveBlending,depthWrite:false,fog:false})));s.scale.set(size,size,1);return s;};
    byK('moon').forEach(m=>{m.material.color.set(0xFFF6DA);m.scale.setScalar(1.2);const h=halo(0xBFD0FF,46,.55);h.position.copy(m.position);scene.add(h);});

    /* 星星:替掉白模那 600 个白点;大小亮度不一,会眨 */
    byK('stars').forEach(o=>o.visible=false);
    {const n=1800,pos=new Float32Array(n*3),sz=new Float32Array(n),ph=new Float32Array(n),tint=new Float32Array(n);
      for(let i=0;i<n;i++){const a=rnd()*6.283,y=.04+Math.pow(rnd(),.8)*.96,r=240,s=Math.sqrt(1-y*y);
        pos.set([C.x+Math.cos(a)*s*r,y*r,C.z+Math.sin(a)*s*r],i*3);
        const big=rnd();sz[i]=big>.985?7:big>.93?4.2:1.4+rnd()*1.6;ph[i]=rnd()*6.283;tint[i]=rnd();}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
      g.setAttribute('sz',new THREE.BufferAttribute(sz,1));g.setAttribute('ph',new THREE.BufferAttribute(ph,1));g.setAttribute('tint',new THREE.BufferAttribute(tint,1));
      const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,
        uniforms:{t:{value:0},pr:{value:renderer.getPixelRatio()}},
        vertexShader:`attribute float sz,ph,tint;uniform float t,pr;varying float vA,vT,vS;
          void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_Position.z=gl_Position.w*.9999;
            vA=.55+.45*sin(t*(.8+fract(ph*3.1)*1.6)+ph);vT=tint;vS=sz;gl_PointSize=sz*pr*(.85+.3*vA);}`,
        fragmentShader:`varying float vA,vT,vS;
          void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float a=smoothstep(.5,.0,d);
            if(vS>4.){a=max(a*a,max(smoothstep(.05,.0,abs(p.x))*smoothstep(.5,.0,abs(p.y)),smoothstep(.05,.0,abs(p.y))*smoothstep(.5,.0,abs(p.x))));}   // 大星星带十字芒
            vec3 c=mix(vec3(.82,.88,1.),vec3(1.,.86,.6),step(.8,vT));gl_FragColor=vec4(c,a*vA);}`});
      const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.renderOrder=-9;scene.add(pts);
      ticks.push(now=>m.uniforms.t.value=now/1000);}

    /* 灯光:天光更蓝更暗(阴影里是蓝紫,不是灰),月光偏冷 */
    scene.traverse(o=>{if(o.isHemisphereLight){o.color.set(0xA4B6F4);o.groundColor.set(0x2A3570);o.intensity=1.0;}
      if(o.isDirectionalLight){o.color.set(0xE4EAFF);o.intensity=1.4;}});

    /* ── 海:真海(v2-ocean.js)——8 道浪起伏、斜看反天光、月光碎银带铺到天边、浪尖/岛边/鲸鱼砸水起白沫;
       岛、棋子石、栈道两侧云堤都算岸(浪压小、岸边起沫),石灯笼在水里有暖色倒影。白模的平板海藏起来 ── */
    let O=null,Wh=null,frozen=null;
    const clock=now=>frozen!=null?frozen:now/1000;
    if(root.V2.ocean){const N=L.path.nodes,caps=[];
      for(let i=0;i<N.length-1;i++)caps.push([N[i][0],N[i][1],N[i+1][0],N[i+1][1],L.path.bank_width/2]);
      O=root.V2.ocean(THREE,{renderer,center:C,moon:moonDir,key:new THREE.Vector3(-22,34,8).normalize(),sky:{top:ZENITH,mid:0x16245E,hor:HORIZON},
        land:L.islands.map(i=>({x:i.x,z:i.z,r:i.r})).concat(G.pads.map(p=>({x:p.x,z:p.z,r:p.r}))),caps,
        lamps:L.lamps.map(d=>[d.x,G.surf(d.x,d.z)+.5,d.z])});
      byK('sea').forEach(s=>s.visible=false);scene.add(O.mesh);
      ticks.push((now,cam)=>O.tick(clock(now),cam));}

    /* ── 老海(没加载到 v2-ocean.js 时的退路):深蓝、会反光;月光那一侧一条碎银光带,近处细浪闪点;不吃投影,只吃雾 ── */
    if(!O)byK('sea').forEach(sea=>{
      sea.material=keep(new THREE.ShaderMaterial({fog:true,
        uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{t:{value:0},moon:{value:moonDir},
          deep:{value:col(0x0C1A4A)},near:{value:col(0x1B3274)},skyc:{value:col(0x5A74C0)},glint:{value:col(0xFFF0C8)}}]),
        vertexShader:`varying vec3 vW;
          #include <fog_pars_vertex>
          void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader:`uniform float t;uniform vec3 moon,deep,near,skyc,glint;varying vec3 vW;
          #include <common>
          #include <fog_pars_fragment>
          float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
            return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
          void main(){
            vec2 p=vW.xz;vec2 g=vec2(0.);
            g+=.22*vec2(.9,.4)*cos(dot(p,vec2(.9,.4))*1.3+t*1.1);
            g+=.16*vec2(-.3,1.)*cos(dot(p,vec2(-.3,1.))*2.1+t*1.5);
            g+=.10*vec2(.7,-.7)*cos(dot(p,vec2(.7,-.7))*3.7+t*2.1);
            g+=.12*(vec2(vn(p*1.8+t*.3),vn(p*1.8+vec2(5.2,1.3)-t*.25))-.5);
            vec3 N=normalize(vec3(-g.x*.35,1.,-g.y*.35));
            vec3 V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);
            float fr=pow(1.-max(dot(N,V),0.),4.);
            vec3 c=mix(near,deep,smoothstep(8.,60.,dist));
            c=mix(c,skyc,fr*.55);
            vec3 R=reflect(-V,N);float m=max(dot(R,moon),0.);
            float sp=vn(p*6.+t*.8)*vn(p*9.-t*.6);   // 碎光
            float graze=mix(.2,1.,1.-smoothstep(.72,.93,V.y));   // 正上往下看时倒影收小,俯视不出大白斑
            c+=glint*graze*(pow(m,220.)*1.1+pow(m,70.)*smoothstep(.6,.72,sp)*1.1);   // 月亮倒影一道,周围零星碎光
            float near1=1.-smoothstep(4.,26.,dist);
            c+=glint*.05*graze*near1*smoothstep(.78,.86,vn(p*4.+vec2(t*.5,-t*.4))*vn(p*7.3-t*.3+3.));
            gl_FragColor=vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #include <fog_fragment>
          }`}));
      sea.receiveShadow=false;
      ticks.push(now=>sea.material.uniforms.t.value=now/1000);
    });

    /* ── 云:白、软、背光面透一点蓝紫;云堤同料 ── */
    for(const m of [MAT.cloud,MAT.bank]){m.color.set(0xEDF0F8);m.roughness=1;m.emissive=col(0x222A50);}

    /* ── 木栈道:奶油色木板横铺(板跟走的方向垂直),板缝深一点,两边一道包边;uv 是米 ── */
    const PW=L.path.width,BOARD=.26;   // 一块板宽 26 cm(沿走向)
    function planks(stairs){
      return canvasTex(512,512,(x,w,h)=>{   // 贴图横向＝跨路 2 m,纵向＝沿路 4 块板
        const nb=4,bh=h/nb;
        for(let b=0;b<nb;b++){const tone=[236,222,188].map(v=>v+Math.round((rnd()-.5)*18));
          x.fillStyle=`rgb(${tone})`;x.fillRect(0,b*bh,w,bh);
          for(let k=0;k<22;k++){x.strokeStyle=`rgba(150,110,60,${.05+rnd()*.08})`;x.lineWidth=1+rnd()*2;   // 木纹顺着板长(跨路)走
            const y=b*bh+4+rnd()*(bh-8);x.beginPath();x.moveTo(0,y);x.bezierCurveTo(w*.3,y+(rnd()-.5)*6,w*.7,y+(rnd()-.5)*6,w,y+(rnd()-.5)*4);x.stroke();}
          if(stairs){const g=x.createLinearGradient(0,b*bh,0,(b+1)*bh);g.addColorStop(0,'rgba(255,250,235,.25)');g.addColorStop(.75,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(70,45,25,.45)');x.fillStyle=g;x.fillRect(0,b*bh,w,bh);}
          x.fillStyle='rgba(95,66,40,.75)';x.fillRect(0,(b+1)*bh-5,w,5);   // 板缝
          x.fillStyle='rgba(255,255,255,.18)';x.fillRect(0,b*bh,w,2);
          for(const cx of [w*.5-PW/2*w/2+14,w*.5+PW/2*w/2-14]){x.fillStyle='rgba(120,90,60,.5)';x.beginPath();x.arc(cx,b*bh+bh/2,3.2,0,6.283);x.fill();}   // 钉子
        }
        const e=PW/2*w/2;   // 包边:跨路 ±0.9 m 处,深一点的木条
        for(const [x0,x1] of [[w/2-e,w/2-e+16],[w/2+e-16,w/2+e]]){x.fillStyle='rgba(170,128,82,.9)';x.fillRect(x0,0,x1-x0,h);x.fillStyle='rgba(255,240,210,.3)';x.fillRect(x0,0,3,h);}
      });
    }
    const deckTex=planks(false),stairTex=planks(true);
    for(const t of [deckTex,stairTex]){t.repeat.set(1/2,1/(BOARD*4));t.offset.set(.5,0);}
    stairTex.repeat.set(1/2,1/(.34*4));   // 台阶一级 34 cm
    MAT.deck.map=deckTex;MAT.deck.color.set(0xFFFFFF);MAT.deck.roughness=.78;MAT.deck.needsUpdate=true;
    MAT.stair.map=stairTex;MAT.stair.color.set(0xFFFFFF);MAT.stair.roughness=.8;MAT.stair.needsUpdate=true;

    /* ── 棋子石:白的像瓷、黑的像漆,下面一圈奶油色石座 ── */
    const padW=keep(new THREE.MeshPhysicalMaterial({color:0xF7F5EE,roughness:.32,clearcoat:.6,clearcoatRoughness:.25}));
    const padB=keep(new THREE.MeshPhysicalMaterial({color:0x101218,roughness:.22,clearcoat:1,clearcoatRoughness:.08}));
    const ringM=keep(new THREE.MeshStandardMaterial({color:0xCDB98E,roughness:.7}));
    byK('pad').forEach(o=>{const p=o.userData.pad;o.material=p.color==='black'?padB:padW;
      const r=p.r*1.16,g=new THREE.CylinderGeometry(r,r,.06,40,1),a=g.attributes.position;
      for(let k=0;k<a.count;k++){const x=p.x+a.getX(k),z=p.z+a.getZ(k),top=G.padAt(x,z,p)-.035;a.setXYZ(k,x,a.getY(k)>0?top:top-.06,z);}
      g.computeVertexNormals();const ring=new THREE.Mesh(g,ringM);ring.receiveShadow=true;ring.castShadow=false;scene.add(ring);});

    /* ── 石灯笼:替掉白模灯杆;灯窗发暖光,外面一团光晕,地上一圈暖光;真点光 4 盏跟着兔子挑最近的灯 ── */
    byK('lamp').forEach(o=>o.visible=false);
    const stoneM=keep(new THREE.MeshStandardMaterial({color:0xC9C3B6,roughness:.95}));
    const winM=keep(new THREE.MeshBasicMaterial({color:0xFFD38A}));
    const poolTex=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'rgba(255,200,120,.9)');g.addColorStop(.4,'rgba(255,170,90,.35)');g.addColorStop(1,'rgba(255,160,80,0)');x.fillStyle=g;x.fillRect(0,0,w,w);});
    const poolM=keep(new THREE.MeshBasicMaterial({map:poolTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
    const lanternGeo={base:new THREE.CylinderGeometry(.13,.16,.08,6),post:new THREE.CylinderGeometry(.05,.06,.3,6),
      box:new THREE.BoxGeometry(.2,.17,.2),light:new THREE.BoxGeometry(.205,.11,.13),roof:new THREE.ConeGeometry(.2,.13,4),knob:new THREE.SphereGeometry(.03,8,6)};
    lanternGeo.roof.rotateY(Math.PI/4);
    const lampPos=[];
    L.lamps.forEach(d=>{const y=G.surf(d.x,d.z),g=new THREE.Group();g.position.set(d.x,y,d.z);g.rotation.y=rnd()*1.57;scene.add(g);
      const part=(geo,m,yy,sh)=>{const o=new THREE.Mesh(geo,m);o.position.y=yy;o.castShadow=sh!==false;o.receiveShadow=true;g.add(o);return o;};
      part(lanternGeo.base,stoneM,.04);part(lanternGeo.post,stoneM,.23);part(lanternGeo.box,stoneM,.465);
      part(lanternGeo.light,winM,.465,false);part(lanternGeo.light,winM,.465,false).rotation.y=Math.PI/2;
      part(lanternGeo.roof,stoneM,.615);part(lanternGeo.knob,stoneM,.7);
      const h=halo(0xFFB45E,1.5,.55);h.position.set(d.x,y+.47,d.z);scene.add(h);
      const pool=new THREE.Mesh(new THREE.CircleGeometry(1.1,24).rotateX(-Math.PI/2),poolM);pool.position.set(d.x,y+.015,d.z);scene.add(pool);
      lampPos.push(new THREE.Vector3(d.x,y+.5,d.z));});
    const pl=[0,1,2,3].map(()=>{const l=new THREE.PointLight(0xFFB466,2.2,4.5,1.6);scene.add(l);return l;});
    ticks.push((now,cam,P)=>{if(!P)return;const me=P.pos();
      const near=lampPos.map((p,i)=>[(p.x-me[0])**2+(p.z-me[2])**2,i]).sort((a,b)=>a[0]-b[0]);
      pl.forEach((l,k)=>{const q=near[k]?lampPos[near[k][1]]:null;l.visible=!!q;if(q)l.position.copy(q);});});

    /* ── 云团:岛边和云堤两侧一圈圈胖云团(原画的云岛＝平顶＋鼓鼓的云墙)。只是外观,不挡路:
       凡是会盖到栈道、踏点、可走岛面(离岛边 WALK_EDGE 以内)的云团一律不摆 ── */
    {const N=L.path.nodes,HW=L.path.width/2,BW=L.path.bank_width/2;
      function onPath(x,z){let d=Infinity,y=0;
        for(let i=0;i<N.length-1;i++){const [x0,z0,y0]=N[i],[x1,z1,y1]=N[i+1],dx=x1-x0,dz=z1-z0;
          const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz))),dd=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
          if(dd<d){d=dd;y=y0+t*(y1-y0);}}
        return {d,y};}
      const walkIsl=L.islands.filter(i=>i.walk);
      const lit=[],dim=[];   // lit:最上一圈,投影;dim:下面几圈,不投影省一半阴影绘制
      function put(x,y,z,r,shade,top){
        const P=onPath(x,z);
        if(P.d<HW+r*.95+.06&&y+r*.9>P.y-.04)return;   // 会冒出栈道
        for(const p of G.pads)if(Math.hypot(x-p.x,z-p.z)<p.r+r*.85&&y+r>p.top-.06)return;
        for(const i of walkIsl){const d=Math.hypot(x-i.x,z-i.z);if(d<i.r-G.WALK_EDGE+r*.7&&d>i.r-G.WALK_EDGE-r*2&&y+r*.85>i.top&&d<i.r-.05-r*.25)return;}
        (top?lit:dim).push([x,y,z,r,.8+rnd()*.14,shade+(rnd()-.5)*.06]);
      }
      /* 岛:最上一圈坐在岛沿上(可走岛矮一点、靠外一点),往下一圈比一圈大一点、暗一点,一直排到海面 */
      for(const i of L.islands){
        const H=i.top+.3;let r=Math.max(.32,Math.min(.95,i.r*.3,H*.55));
        if(i.walk)r=Math.min(r,.55);
        let y=i.top-r*(i.walk?.72:.5),k=0;
        while(y>-r*.4){
          const rr=r*(1+k*.12),R=i.r-rr*(i.walk&&k===0?.12:.32),n=Math.max(6,Math.round(2*Math.PI*R/(rr*.95)));
          const a0=rnd()*6.283;
          for(let q=0;q<n;q++){const a=a0+q/n*6.283+(rnd()-.5)*.5/n*6.283,ri=rr*(i.walk&&k===0?.85+rnd()*.3:.72+rnd()*.56),Ri=R+(rnd()-.5)*rr*.3;   // 大小、远近、高低都错开,别排成轮胎
            put(i.x+Math.cos(a)*Ri,y+(rnd()-.5)*rr*(k===0?.25:.5),i.z+Math.sin(a)*Ri,ri,1-k*.06,k===0);}
          y-=rr*1.05;k++;
        }
      }
      /* 云堤:沿栈道两侧,第一圈紧贴栈道边(比路面高一点,像栈道铺在云里),外面一圈往下排到海面 */
      const S=[0];for(let i=1;i<N.length;i++)S.push(S[i-1]+Math.hypot(N[i][0]-N[i-1][0],N[i][1]-N[i-1][1]));
      for(let s=.3;s<S[S.length-1];s+=.62){
        let i=1;while(S[i]<s)i++;const t=(s-S[i-1])/(S[i]-S[i-1]),A=N[i-1],B=N[i];
        const x=A[0]+t*(B[0]-A[0]),z=A[1]+t*(B[1]-A[1]),yp=A[2]+t*(B[2]-A[2]),len=S[i]-S[i-1],nx=-(B[1]-A[1])/len,nz=(B[0]-A[0])/len;
        if(L.islands.some(q=>Math.hypot(x-q.x,z-q.z)<q.r-.6))continue;   // 在岛上:岛那一圈管
        for(const sg of [-1,1]){
          const r1=.42+rnd()*.12,o1=HW+.12+r1;put(x+nx*o1*sg,yp-r1*.55,z+nz*o1*sg,r1,1,true);
          let r=.62,y=yp-.25,k=0;
          while(y>-r*.4){const o=BW-r*.45,ri=r*(.75+rnd()*.5);put(x+nx*o*sg+(rnd()-.5)*.35,y+(rnd()-.5)*r*.4,z+nz*o*sg+(rnd()-.5)*.35,ri,.97-k*.06,false);y-=r*.95;r=Math.min(1.05,r*1.12);k++;}
        }
      }
      const puffGeo=new THREE.SphereGeometry(1,12,9),m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),cc=new THREE.Color();
      for(const [list,cast] of [[lit,true],[dim,false]]){
        const im=new THREE.InstancedMesh(puffGeo,MAT.cloud,list.length);im.castShadow=cast;im.receiveShadow=true;
        list.forEach(([x,y,z,r,ry,sh],k)=>{q4.setFromAxisAngle(new THREE.Vector3(0,1,0),rnd()*6.283);
          im.setMatrixAt(k,m4.compose(new THREE.Vector3(x,y,z),q4,new THREE.Vector3(r,r*ry,r)));
          const v=Math.max(.7,Math.min(1,sh));im.setColorAt(k,cc.setRGB(v,v,Math.min(1,v+.06)));});
        im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.userData.k='puffs';scene.add(im);
      }
      W.puffCount=lit.length+dim.length;}

    /* ── 棋子:石面上鼓一个扁圆顶(像真棋子),顶也跟着坡走;黑子亮漆面要有东西可反,给一张夜空环境图 ── */
    {const pm=new THREE.PMREMGenerator(renderer),es=new THREE.Scene();
      es.add(new THREE.Mesh(sky.geometry,sky.material));
      const mb=new THREE.Mesh(new THREE.SphereGeometry(14,16,12),new THREE.MeshBasicMaterial({color:0xFFF6DA}));mb.position.copy(moonDir).multiplyScalar(200);es.add(mb);
      const zen=new THREE.Mesh(new THREE.SphereGeometry(70,16,12),new THREE.MeshBasicMaterial({color:0x6676A8}));zen.position.set(0,210,0);es.add(zen);   // 头顶一大片柔光:黑子顶上才有一道亮
      const env=pm.fromScene(es,.02).texture;pm.dispose();
      const aoTex=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);   // 圆环 UV 是平铺的,所以用径向渐变
        g.addColorStop(.6,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w);},false);
      const aoM=keep(new THREE.MeshBasicMaterial({map:aoTex,color:0x141A3C,transparent:true,opacity:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
      const hlM=keep(new THREE.MeshBasicMaterial({map:glowTex,color:0x8C9CD6,transparent:true,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:false}));
      for(const m of [padW,padB]){m.envMap=env;m.envMapIntensity=m===padB?1.1:.5;m.needsUpdate=true;}
      byK('pad').forEach(o=>{const p=o.userData.pad,h=p.color==='black'?.11:.08;
        const g=new THREE.SphereGeometry(1,40,10,0,Math.PI*2,0,Math.PI/2),a=g.attributes.position;
        for(let k=0;k<a.count;k++){const x=p.x+a.getX(k)*p.r*.97,z=p.z+a.getZ(k)*p.r*.97;a.setXYZ(k,x,G.padAt(x,z,p)-.012+a.getY(k)*h,z);}
        g.computeVertexNormals();const d=new THREE.Mesh(g,o.material);d.castShadow=true;d.receiveShadow=true;scene.add(d);
        const ao=new THREE.Mesh(new THREE.RingGeometry(p.r*.96,p.r*1.42,40,1),aoM);ao.rotation.x=-Math.PI/2;   // 棋子脚下一圈软影,白子才跟栈道分得开
        ao.position.set(p.x,p.top+.004,p.z);ao.renderOrder=1;scene.add(ao);
        if(p.color==='black'){const hl=new THREE.Mesh(new THREE.CircleGeometry(p.r*.5,24).rotateX(-Math.PI/2),hlM);   // 黑子顶上一块柔亮,不然看着像洞
          const hx=p.x-p.r*.18,hz=p.z-p.r*.22;hl.position.set(hx,G.padAt(hx,hz,p)+h*.93,hz);hl.scale.set(1,1,.7);scene.add(hl);}});}

    /* ── 水:池水和瀑布自己发蓝光;瀑布一道道往下流 ── */
    MAT.water.color.set(0x9CCBFF);MAT.water.emissive=col(0x3A7FE0);MAT.water.emissiveIntensity=.9;MAT.water.opacity=.82;MAT.water.roughness=.15;
    byK('poolbed').forEach(o=>o.material=keep(new THREE.MeshBasicMaterial({color:0x1E4FA8})));
    {const ft=canvasTex(64,256,(x,w,h)=>{x.fillStyle='#6FA8F0';x.fillRect(0,0,w,h);
        for(let k=0;k<70;k++){x.fillStyle=`rgba(235,245,255,${.15+rnd()*.5})`;x.fillRect(rnd()*w,rnd()*h,1+rnd()*2.5,20+rnd()*70);}});
      const fm=keep(new THREE.MeshStandardMaterial({color:0xBFE0FF,map:ft,emissive:0x4A90F0,emissiveMap:ft,emissiveIntensity:.8,
        transparent:true,opacity:.86,side:THREE.DoubleSide,depthWrite:false,roughness:.2}));
      ft.repeat.set(2,1.2);
      byK('fall').forEach(o=>{o.material=fm;o.renderOrder=2;});
      const mist=halo(0xCFE4FF,4.5,.35);byK('splash').forEach(o=>{const m=mist.clone();m.position.set(o.position.x,.7,o.position.z);scene.add(m);});
      ticks.push(now=>{ft.offset.y=now*.0009;});}

    /* ── 兔子:原画里是奶白色的;夜里蓝光一照发灰,补一点自发光把它提亮(不改兔子文件) ── */
    let dressed=false;
    ticks.push((now,cam,P)=>{if(dressed||!P||!P.state.ready)return;dressed=true;
      P.wrap.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>{if(m.emissive){m.emissive.set(0x6E6A72);if(m.map)m.emissiveMap=m.map;m.needsUpdate=true;}});});});

    /* ── 地标 ── */
    const LM=Object.fromEntries(L.landmarks.map(m=>[m.id,m])),islOf=id=>L.islands.find(i=>i.id===id);
    const goldM=keep(new THREE.MeshStandardMaterial({color:0xE2B868,metalness:.7,roughness:.32,emissive:0x5A3A10,emissiveIntensity:.6}));
    const creamM=keep(new THREE.MeshStandardMaterial({color:0xF1EEE6,roughness:.85}));
    const woodM=keep(new THREE.MeshStandardMaterial({color:0xD9BE8E,roughness:.8}));
    const mesh=(geo,m,x,y,z,par,sh)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=sh!==false;o.receiveShadow=true;(par||scene).add(o);return o;};
    function railRing(cx,cz,r,y,h,skip){   // 一圈小栏杆:立柱＋扶手,skip(x,z) 为真的地方留口
      const n=Math.round(2*Math.PI*r/.55),post=new THREE.CylinderGeometry(.03,.03,h,6),open=[];
      for(let k=0;k<n;k++){const a=k/n*6.283,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;open.push(skip&&skip(x,z));if(!open[k])mesh(post,woodM,x,y+h/2,z,null,false);}
      for(let k=0;k<n;k++){if(open[k]||open[(k+1)%n])continue;const a0=k/n*6.283,a1=(k+1)/n*6.283,
        p0=new THREE.Vector3(cx+Math.cos(a0)*r,y+h,cz+Math.sin(a0)*r),p1=new THREE.Vector3(cx+Math.cos(a1)*r,y+h,cz+Math.sin(a1)*r);
        const rail=mesh(new THREE.CylinderGeometry(.025,.025,p0.distanceTo(p1),5),woodM,(p0.x+p1.x)/2,y+h,(p0.z+p1.z)/2,null,false);
        rail.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),p1.clone().sub(p0).normalize());}
    }
    const nearPath=(x,z,w)=>{const N=L.path.nodes;for(let i=0;i<N.length-1;i++){const [x0,z0]=N[i],[x1,z1]=N[i+1],dx=x1-x0,dz=z1-z0;
      const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz)));if(Math.hypot(x-(x0+t*dx),z-(z0+t*dz))<w)return true;}return false;};

    /* L1 星图台:深蓝玻璃台面＋金边＋金色星座,一圈短石柱撑着 */
    if(LM.L1){const m=LM.L1,base=islOf(m.on).top;byK('L1').forEach(o=>o.visible=false);
      const st=canvasTex(512,512,(x,w)=>{const g=x.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);g.addColorStop(0,'#1B3A86');g.addColorStop(1,'#0A1840');x.fillStyle=g;x.fillRect(0,0,w,w);
        x.strokeStyle='rgba(240,200,120,.55)';x.lineWidth=2;x.beginPath();x.arc(w/2,w/2,w*.42,0,6.283);x.stroke();x.beginPath();x.arc(w/2,w/2,w*.2,0,6.283);x.stroke();
        const pts=[];for(let k=0;k<26;k++){const a=rnd()*6.283,r=Math.sqrt(rnd())*w*.4;pts.push([w/2+Math.cos(a)*r,w/2+Math.sin(a)*r]);}
        x.strokeStyle='rgba(255,215,140,.8)';x.lineWidth=2.2;
        for(let k=0;k<pts.length-1;k++)if(k%4!==3){x.beginPath();x.moveTo(...pts[k]);x.lineTo(...pts[k+1]);x.stroke();}
        pts.forEach(([a,b])=>{x.fillStyle='#FFE2A0';x.beginPath();x.arc(a,b,4+rnd()*4,0,6.283);x.fill();});});
      const topM=keep(new THREE.MeshStandardMaterial({map:st,emissiveMap:st,emissive:0xFFFFFF,emissiveIntensity:.55,roughness:.15,metalness:.1}));
      const T=m.top;
      mesh(new THREE.CylinderGeometry(m.r*.96,m.r*.96,.1,48),[creamM,topM,creamM],m.x,T-.05,m.z);
      mesh(new THREE.TorusGeometry(m.r*.97,.08,10,64).rotateX(Math.PI/2),goldM,m.x,T,m.z);
      mesh(new THREE.TorusGeometry(m.r*.97,.05,8,64).rotateX(Math.PI/2),goldM,m.x,T-.14,m.z);
      const lg=new THREE.CylinderGeometry(.1,.12,T-.1-base,10);
      for(let k=0;k<8;k++){const a=k/8*6.283+.2;mesh(lg,creamM,m.x+Math.cos(a)*m.r*.8,(T-.1+base)/2,m.z+Math.sin(a)*m.r*.8);}
      mesh(new THREE.CylinderGeometry(m.r*.35,m.r*.45,T-.1-base,24),creamM,m.x,(T-.1+base)/2,m.z);
      for(let k=0;k<10;k++){const a=rnd()*6.283,r=rnd()*m.r*.8,h=halo(0xFFD48A,.45,.7);h.position.set(m.x+Math.cos(a)*r,T+.06,m.z+Math.sin(a)*r);scene.add(h);}}

    /* L5 观星台:白墙、暖光拱窗、发光拱门、穹顶开缝伸出望远镜;高台一圈栏杆(台阶口留开) */
    if(LM.L5){const m=LM.L5,isl=islOf(m.on),base=isl.top;
      byK('L5wall').forEach(o=>o.material=keep(new THREE.MeshStandardMaterial({color:0xEEF0F7,roughness:.9})));
      byK('L5dome').forEach(o=>o.material=keep(new THREE.MeshStandardMaterial({color:0xF7F8FC,roughness:.55})));
      const E=L.path.nodes[L.path.nodes.length-1],ad=Math.atan2(E[1]-m.z,E[0]-m.x);
      const arch=(w,h)=>{const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h-w/2);s.absarc(0,h-w/2,w/2,0,Math.PI,false);s.lineTo(-w/2,0);return new THREE.ShapeGeometry(s,12);};
      const warmM=keep(new THREE.MeshBasicMaterial({color:0xFFC977,side:THREE.DoubleSide}));
      const frameM=keep(new THREE.MeshStandardMaterial({color:0xB98A5A,roughness:.7}));
      const onWall=(geo,mat,a,y,out)=>{const o=mesh(geo,mat,m.x+Math.cos(a)*(m.r+out),y,m.z+Math.sin(a)*(m.r+out),null,false);o.rotation.y=Math.atan2(Math.cos(a),Math.sin(a));return o;};
      byK('door').forEach(o=>o.visible=false);
      onWall(arch(1.12,2.0),frameM,ad,base,.02);onWall(arch(.92,1.85),warmM,ad,base,.035);
      const dh=halo(0xFFB863,2.6,.5);dh.position.set(m.x+Math.cos(ad)*(m.r+.4),base+1,m.z+Math.sin(ad)*(m.r+.4));scene.add(dh);
      for(const da of [-1.05,1.05,2.2,-2.2,3.14]){const a=ad+da;onWall(arch(.5,.8),frameM,a,base+1.1,.02);onWall(arch(.38,.7),warmM,a,base+1.15,.035);
        const h=halo(0xFFB863,1.3,.35);h.position.set(m.x+Math.cos(a)*(m.r+.2),base+1.5,m.z+Math.sin(a)*(m.r+.2));scene.add(h);}
      mesh(new THREE.TorusGeometry(m.r+.02,.07,8,64).rotateX(Math.PI/2),creamM,m.x,base+m.wall,m.z);   // 墙顶一道檐
      const slit=mesh(new THREE.BoxGeometry(.5,.06,m.dome*1.02),keep(new THREE.MeshStandardMaterial({color:0x2A3350})),m.x,base+m.wall+m.dome*.62,m.z,null,false);
      slit.rotation.y=-ad+Math.PI/2;slit.rotation.x=-.75;slit.visible=false;
      const tel=new THREE.Group();tel.position.set(m.x,base+m.wall+m.dome*.55,m.z);tel.rotation.y=-ad+Math.PI/2+.9;scene.add(tel);
      const tube=mesh(new THREE.CylinderGeometry(.22,.3,2.2,20),creamM,0,0,0,tel);tube.rotation.x=-.85;tube.position.set(0,.55,-.75);
      mesh(new THREE.CylinderGeometry(.3,.3,.18,20),goldM,0,0,0,tel).position.set(0,.55+Math.cos(.85)*1.1,-.75-Math.sin(.85)*1.1);
      tel.children[1].rotation.x=-.85;
      railRing(isl.x,isl.z,isl.r-.36,base,.42,(x,z)=>nearPath(x,z,L.path.width/2+.35));}

    /* L6 鲸鱼:真座头鲸(v2-whale.js)——从海里 65° 冲出来、半空翻身喷气、侧身砸回水里,一轮 14 秒;和海面联动(出水、砸水推涟漪起白沫)。
       平面图 L6 是天上的幽灵鲸,这里落到海面、位置照旧;鲸皮反光的环境图远平面放到 400,月亮才装得进去 */
    if(LM.L6&&W.whale()&&O&&root.V2.whale){const m=LM.L6;W.whale().visible=false;
      const pm=new THREE.PMREMGenerator(renderer),es=new THREE.Scene();
      es.add(new THREE.Mesh(sky.geometry,sky.material));
      const mb=new THREE.Mesh(new THREE.SphereGeometry(14,16,12),new THREE.MeshBasicMaterial({color:0xFFF6DA}));mb.position.copy(moonDir).multiplyScalar(200);es.add(mb);
      const zen=new THREE.Mesh(new THREE.SphereGeometry(70,16,12),new THREE.MeshBasicMaterial({color:0x6676A8}));zen.position.set(0,210,0);es.add(zen);
      const env=pm.fromScene(es,.02,.1,400).texture;pm.dispose();
      /* 平面图 L6 在天上(-15,-52)。真鲸鱼吻端从(-9,-48)破水,斜着朝镜头跳(dir 偏向 +z),
         横屏落水点不被观星台云墙挡、竖屏跟随机位里也从头到尾在画面内;
         换气喷水挪到砸水点稍前、往镜头左边 2 米,默认位置正好贴着云墙;
         换气时鲸背横在镜头前(blowYaw .87 ≈ 头朝画面右),背和背鳍是侧影,身子往左躲开云墙 */
      Wh=root.V2.whale(THREE,{L:m.len,at:{x:m.x+6,z:m.z+4},dir:{x:.64,z:.77},rollSign:-1,period:14,ocean:O,env,moon:moonDir,renderer,blow:{x:10,z:2},blowYaw:.87});
      scene.add(Wh.group);ticks.push((now,cam)=>Wh.tick(clock(now),cam));}

    /* L6 鲸鱼(退路):半透明发光的云鲸,头朝上跃起;外形用车削(圆身子＋细尾柄)＋尾鳍＋胸鳍,边缘亮、中间透 */
    else if(LM.L6&&W.whale()){const m=LM.L6,g=W.whale(),len=m.len;g.children.forEach(o=>o.visible=false);
      const wm=keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
        uniforms:{c:{value:col(0xC9D6FF)},t:{value:0}},
        vertexShader:`varying vec3 vN,vV;varying vec3 vP;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vP=position;gl_Position=projectionMatrix*mv;}`,
        fragmentShader:`uniform vec3 c;uniform float t;varying vec3 vN,vV,vP;
          void main(){float f=1.-abs(dot(vN,vV));float a=.03+pow(f,2.6)*.42;
            float s=step(.985,fract(sin(dot(floor(vP*3.),vec3(12.9,78.2,37.7)))*43758.5))*(.5+.5*sin(t*2.+vP.x*3.));   // 身子里零星小星点
            gl_FragColor=vec4(c*(a+s*.8),1.);}`}));
      const prof=[];for(let k=0;k<=24;k++){const u=k/24;   // u:0 头 →1 尾柄
        const r=u<.18?Math.sqrt(1-Math.pow(1-u/.18,2))*.95:u<.55?1-(u-.18)*.25:Math.max(.12,.91-(u-.55)*1.75);prof.push(new THREE.Vector2(r*len*.13,u*len*.8));}
      const body=new THREE.Mesh(new THREE.LatheGeometry(prof,28),wm);body.rotation.z=-Math.PI/2;body.position.x=-len*.42;body.scale.set(1,1,.85);
      const fl=new THREE.Shape();fl.moveTo(0,0);fl.quadraticCurveTo(len*.08,len*.05,len*.16,len*.13);fl.quadraticCurveTo(len*.1,len*.02,len*.1,0);
      fl.quadraticCurveTo(len*.1,-len*.02,len*.16,-len*.13);fl.quadraticCurveTo(len*.08,-len*.05,0,0);
      const fluke=new THREE.Mesh(new THREE.ShapeGeometry(fl,10),wm);fluke.rotation.x=Math.PI/2;fluke.position.x=len*.36;
      const fin=new THREE.Shape();fin.moveTo(0,0);fin.quadraticCurveTo(len*.05,-len*.02,len*.14,-len*.09);fin.quadraticCurveTo(len*.04,-len*.06,-len*.02,-len*.01);
      const wg=new THREE.Group();wg.add(body,fluke);
      for(const sgn of [-1,1]){const f=new THREE.Mesh(new THREE.ShapeGeometry(fin,8),wm);f.position.set(-len*.2,-len*.05,sgn*len*.09);f.rotation.y=sgn*.5;f.rotation.x=sgn*.3;wg.add(f);}
      wg.rotation.z=-.22;g.add(wg);   // 头微微朝上
      ticks.push(now=>{wm.uniforms.t.value=now/1000;fluke.rotation.z=Math.sin(now*.0012)*.18;wg.rotation.z=-.22+Math.sin(now*.0004)*.05;});}

    /* L4 帆船:白船身、白帆、桅顶金星;停在一个圆木码头上 */
    if(LM.L4){const m=LM.L4,dock=L.islands.find(i=>Math.hypot(i.x-m.x,i.z-m.z)<i.r);
      const hullM=keep(new THREE.MeshStandardMaterial({color:0x34478C,roughness:.55,metalness:.1,emissive:0x101A44}));   // 深蓝船身,奶白码头上才看得见
      byK('hull').forEach(o=>{o.material=hullM;   // 船舷一圈金线,描出船形
        const c=new THREE.EllipseCurve(0,0,.52,m.len*.49),pts=c.getPoints(48).map(p=>new THREE.Vector3(p.x,0,p.y));
        const rim=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),64,.035,6,true),goldM);
        rim.position.set(o.position.x,o.position.y+.33*.96,o.position.z);o.parent.add(rim);});
      byK('mast').forEach(o=>o.material=woodM);
      byK('sail').forEach(o=>{const M=m.mast,l=m.len,v=[];
        const tri=(A,B,Cc,n)=>{for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){const q=(u,w)=>{const x=A.clone().multiplyScalar(1-u-w).add(B.clone().multiplyScalar(u)).add(Cc.clone().multiplyScalar(w));x.x+=Math.sin(Math.PI*u)*Math.sin(Math.PI*(u+w))*.18;return x;};
          const u0=i/n,w0=j/n,d=1/n;v.push(q(u0,w0),q(u0+d,w0),q(u0,w0+d));if(j<n-i-1)v.push(q(u0+d,w0),q(u0+d,w0+d),q(u0,w0+d));}};
        tri(new THREE.Vector3(0,.55,-.04),new THREE.Vector3(0,M-.05,-.04),new THREE.Vector3(0,.55,-l*.5),6);   // 主帆
        tri(new THREE.Vector3(0,.6,.06),new THREE.Vector3(0,M*.82,.06),new THREE.Vector3(0,.6,l*.46),5);       // 前帆
        o.geometry=new THREE.BufferGeometry().setFromPoints(v);o.geometry.computeVertexNormals();o.material=keep(new THREE.MeshStandardMaterial({color:0xFAF7EE,side:THREE.DoubleSide,roughness:.9,emissive:0x2A2A3A}));});
      byK('mastStar').forEach(o=>{o.material=goldM;o.scale.setScalar(1.4);const h=halo(0xFFD27A,1.6,.7);o.getWorldPosition(h.position);scene.add(h);});
      if(dock){const plankTex=deckTex.clone();plankTex.repeat.set(1/(dock.r*1.1),1/(dock.r*1.1));plankTex.needsUpdate=true;
        const dm=keep(new THREE.MeshStandardMaterial({map:plankTex,roughness:.8}));
        mesh(new THREE.CylinderGeometry(dock.r*.86,dock.r*.86,.12,40),[woodM,dm,woodM],dock.x,dock.top+.06,dock.z);
        railRing(dock.x,dock.z,dock.r*.82,dock.top+.12,.32);}}

    /* 瀑布池:池沿一圈奶油石 */
    if(LM.L2){const m=LM.L2,isl=islOf(m.on);mesh(new THREE.TorusGeometry(m.r+.12,.16,10,64).rotateX(Math.PI/2),creamM,m.x,isl.top+.02,m.z);}

    /* 树:雪松/雪树白顶,柏树墨绿 */
    const snowM=keep(new THREE.MeshStandardMaterial({color:0xF2F5FC,roughness:.95,emissive:0x1C2450}));
    const pineM=keep(new THREE.MeshStandardMaterial({color:0x2C5446,roughness:.9}));
    const barkM=keep(new THREE.MeshStandardMaterial({color:0x6A5444,roughness:.95}));
    byK('tree').forEach(g=>{const t=g.userData.tree;g.children.forEach(o=>o.visible=false);
      const part=(geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;};
      if(t.kind==='雪花丛'){for(let k=0;k<5;k++){const r=.12+rnd()*.12,a=rnd()*6.283;part(new THREE.SphereGeometry(r,10,8),snowM,Math.cos(a)*.2,r*.7,Math.sin(a)*.2);}return;}
      if(t.kind==='柏树'){part(new THREE.CylinderGeometry(.06,.09,t.h*.2,8),barkM,0,t.h*.1,0);
        for(let k=0;k<4;k++){const h=t.h*(.5-k*.08),r=.42-k*.08;part(new THREE.ConeGeometry(r,h,10),pineM,0,t.h*(.2+k*.17)+h/2,0);}
        part(new THREE.ConeGeometry(.2,.3,10),snowM,0,t.h*.2+t.h*.51+.3,0);return;}
      if(t.kind==='雪松'){part(new THREE.CylinderGeometry(.08,.11,t.h*.25,8),barkM,0,t.h*.125,0);
        for(let k=0;k<3;k++){const r=.8-k*.22,h=t.h*.36,y=t.h*(.25+k*.22);part(new THREE.ConeGeometry(r,h,12),pineM,0,y+h/2,0);
          part(new THREE.ConeGeometry(r*.92,h*.5,12),snowM,0,y+h*.78,0);}return;}
      /* 雪树:弯一点的干,上面几层扁扁的雪团,像盆景 */
      const tr=part(new THREE.CylinderGeometry(.06,.1,t.h*.55,8),barkM,0,t.h*.27,0);tr.rotation.z=.15;
      for(const [x,y,z,r] of [[0,.62,0,.38],[.32,.5,.1,.26],[-.28,.55,-.12,.28],[.05,.8,.05,.24]]){
        part(new THREE.SphereGeometry(r*t.h*.8,14,10),snowM,x*t.h*.6,y*t.h,z*t.h*.6).scale.y=.55;}});

    /* ── 海上金色光点:在栈道一带慢慢飘、一闪一闪(原画海面那些金星点) ── */
    {const n=260,pos=new Float32Array(n*3),ph=new Float32Array(n);
      for(let i=0;i<n;i++){pos.set([C.x-22+rnd()*44,.25+Math.pow(rnd(),1.6)*5,C.z-24+rnd()*40],i*3);ph[i]=rnd()*6.283;}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('ph',new THREE.BufferAttribute(ph,1));
      const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
        uniforms:{t:{value:0},pr:{value:renderer.getPixelRatio()}},
        vertexShader:`attribute float ph;uniform float t,pr;varying float vA;
          void main(){vec3 p=position;p.y+=sin(t*.4+ph)*.25;p.x+=sin(t*.23+ph*2.)*.3;
            vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
            vA=pow(.5+.5*sin(t*1.7+ph*5.),3.);gl_PointSize=clamp(46./-mv.z,1.5,9.)*pr;}`,
        fragmentShader:`varying float vA;void main(){vec2 p=gl_PointCoord-.5;float a=smoothstep(.5,0.,length(p));
          a=max(a*a*a,smoothstep(.06,0.,abs(p.x))*smoothstep(.5,.1,abs(p.y))*.8+smoothstep(.06,0.,abs(p.y))*smoothstep(.5,.1,abs(p.x))*.8);
          gl_FragColor=vec4(1.,.82,.45,a*vA);}`});
      scene.add(new THREE.Points(g,m));ticks.push(now=>m.uniforms.t.value=now/1000);}

    function tick(now,cam,P){for(const f of ticks)f(now,cam,P);}
    return {tick,freeze:s=>{frozen=s;},ocean:O,whale:Wh};
  }
  (root.V2=root.V2||{}).skin=skin;
})(typeof window!=='undefined'?window:globalThis);
