/* w05 日光圣殿 皮肤(新路线第三步)。灰模 w05-world.js 不动,这里只换料、加云、加光。
   照原画:高调白瓷云国,天顶淡蓝落到地平线奶油白,太阳在右后方低处(逆光);
   照 Fable 美术审:金色轮廓光、暗面淡紫、近处一团团云、远处雾、地平线一道亮带、沿路暖灯往上引、殿门最亮。
   ?skin=0 关掉回白模。返回值留给第四步高光「日轮穿殿」调色用。 */
(function(root){
  function skin(THREE,scene,G,W,renderer){
    const L=G.L,MAT=W.MAT,C=W.center,N=L.path.nodes,HW=L.path.width/2,BW=L.path.bank_width/2,RAD=Math.PI/180,SF=L.path.stairs_from_node,ticks=[];
    const byK=k=>{const r=[];scene.traverse(o=>{if(o.userData.k===k)r.push(o);});return r;};
    const col=h=>new THREE.Color(h);
    const keep=m=>{W.mats.push(m);return m;};
    function canvasTex(w,h,draw,srgb){
      const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
      const t=new THREE.CanvasTexture(c);if(srgb!==false)t.colorSpace=THREE.SRGBColorSpace;
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
    }
    let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    const LM=Object.fromEntries(L.landmarks.map(m=>[m.id,m]));

    /* ── 天:天顶淡蓝 → 地平线奶油白(＝雾色,接缝看不见);太阳那边一大片暖光,背对太阳一点淡紫;高处几缕薄云 ── */
    const ZEN=0x86ABDC,MID=0xC4D7EE,HOR=0xF5EEE4,WARM=0xFFDDB0,LAV=0xD9CDEA;
    const sunD=W.sunBall.position.clone().normalize();
    const skyU={top:{value:col(ZEN)},mid:{value:col(MID)},hor:{value:col(HOR)},warm:{value:col(WARM)},lav:{value:col(LAV)},
      sunD:{value:sunD},t:{value:0},glow:{value:1}};
    const NOISE=`float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}`;
    const sky=new THREE.Mesh(new THREE.SphereGeometry(260,48,24),new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyU,
      vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:`uniform vec3 top,mid,hor,warm,lav,sunD;uniform float t,glow;varying vec3 vD;${NOISE}
        void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
          vec3 c=mix(hor,mid,smoothstep(.0,.07,y));c=mix(c,top,smoothstep(.05,.42,y));
          float s=max(dot(d,sunD),0.),hz=1.-smoothstep(0.,.3,y);
          c=mix(c,warm,clamp((pow(s,8.)*.62+pow(s,2.2)*.14)*hz*glow,0.,1.));
          c=mix(c,lav,pow(1.-s,2.)*.32*(1.-smoothstep(0.,.45,y)));
          vec2 uv=d.xz/(d.y+.12);float w=fbm(uv*.9+vec2(t*.003,0.));
          w=smoothstep(.56,.86,w)*smoothstep(.03,.14,y)*(1.-smoothstep(.45,.85,y));
          c=mix(c,mix(vec3(1.,.985,.96),warm,pow(s,2.)*.8),w*.55);
          c+=vec3(1.,.88,.62)*pow(s,260.)*.32*glow+vec3(1.,.91,.72)*pow(s,9000.)*.9;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`}));
    sky.position.copy(C);sky.renderOrder=-10;sky.frustumCulled=false;sky.userData.k='sky';scene.add(sky);
    scene.background=null;
    scene.fog=new THREE.Fog(HOR,40,250);
    W.sunBall.visible=false;

    const glowTex=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w);});
    const halo=(color,size,opacity,fog)=>{const s=new THREE.Sprite(keep(new THREE.SpriteMaterial({map:glowTex,color,transparent:true,opacity,
      blending:THREE.AdditiveBlending,depthWrite:false,fog:!!fog})));s.scale.set(size,size,1);return s;};
    const sunHalos=[halo(0xFFD9A0,22,.3),halo(0xFFE9B8,6,.75)];
    sunHalos.forEach(h=>{h.position.copy(W.sunBall.position);h.renderOrder=-5;scene.add(h);});

    /* ── 光:太阳压低到右后方 17°(真太阳在 3.4°,打光太平会全黑,取折中),影子长长拖向镜头;
          天光上蓝下淡紫;前面补一盏冷白弱光,免得迎面全是剪影 ── */
    const az=(L.sun&&L.sun.az_right_deg||28)*RAD,el=17*RAD;
    const sunDirL=new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
    W.sun.position.copy(C).addScaledVector(sunDirL,40);W.sun.color.set(0xFFF1D6);W.sun.intensity=3.7;
    Object.assign(W.sun.shadow.camera,{left:-27,right:27,top:27,bottom:-27,near:1,far:120});W.sun.shadow.camera.updateProjectionMatrix();
    W.hemi.color.set(0xC8D6F2);W.hemi.groundColor.set(0xBCC2E8);W.hemi.intensity=.66;W.sun.shadow.normalBias=.035;
    const fill=new THREE.DirectionalLight(0xB8BCEC,.12);fill.position.set(C.x-6,C.y+14,C.z+40);fill.target.position.copy(C);scene.add(fill,fill.target);
    renderer.toneMappingExposure=.98;

    /* 环境光:天穹＋太阳一团＋天顶一团,给瓷、金、棋子反光用 */
    const envScene=new THREE.Scene();envScene.add(new THREE.Mesh(sky.geometry,sky.material));
    {const sb=new THREE.Mesh(new THREE.SphereGeometry(16,16,12),new THREE.MeshBasicMaterial({color:0xFFE6C0}));sb.position.copy(sunD).multiplyScalar(200);envScene.add(sb);
      const zb=new THREE.Mesh(new THREE.SphereGeometry(70,16,12),new THREE.MeshBasicMaterial({color:0xA8C2E6}));zb.position.set(0,210,0);envScene.add(zb);}
    const pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(envScene,.02).texture;pm.dispose();
    scene.environment=env;if('environmentIntensity' in scene)scene.environmentIntensity=.38;

    /* ── 轮廓光:逆光那一侧的边缘泛一圈暖金(加在自发光里,跟着视线算,不吃影子) ── */
    const rimU={uSun:{value:sunDirL.clone()},uRimK:{value:1}};
    function rimify(m,color,strength,pw){
      const rc={value:col(color)},rs={value:strength},rp={value:pw||2.5};
      const prev=m.onBeforeCompile;
      m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);
        sh.uniforms.uSun=rimU.uSun;sh.uniforms.uRimK=rimU.uRimK;sh.uniforms.uRimC=rc;sh.uniforms.uRimS=rs;sh.uniforms.uRimP=rp;
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uSun,uRimC;uniform float uRimK,uRimS,uRimP;')
          .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          {vec3 Vv=normalize(vViewPosition);vec3 Sv=normalize((viewMatrix*vec4(uSun,0.)).xyz);
           float fr=pow(1.-clamp(dot(normal,Vv),0.,1.),uRimP);float back=clamp(dot(-Vv,Sv),0.,1.);
           float side=clamp(dot(normal,Sv)*.6+.4,0.,1.);
           totalEmissiveRadiance+=uRimC*uRimS*uRimK*fr*side*(.25+.75*back*back);}`);};
      m.customProgramCacheKey=()=>'rim'+(prev?'+'+m.uuid:'');
      m.needsUpdate=true;return m;
    }

    /* ── 云、云堤:纯白,暗面透淡紫 ── */
    for(const m of [MAT.cloud,MAT.bank]){m.color.set(0xFCFAF7);m.roughness=1;m.emissive=col(0x8C90BC);m.emissiveIntensity=.2;}
    MAT.white.color.set(0xFBF9F4);MAT.white.roughness=.55;MAT.white.emissive=col(0x3E3A52);MAT.white.emissiveIntensity=.22;
    MAT.canopy.color.set(0xF6F7FB);MAT.canopy.roughness=.95;MAT.canopy.emissive=col(0x50507A);MAT.canopy.emissiveIntensity=.12;
    MAT.stone.color.set(0xF0EBE2);MAT.stone.roughness=.7;MAT.stone.emissive=col(0x3E3A52);MAT.stone.emissiveIntensity=.2;
    MAT.cloth.color.set(0xFFFDF8);MAT.cloth.emissive=col(0x6A5E50);MAT.cloth.emissiveIntensity=.3;
    MAT.dark.color.set(0xD8D0C4);
    [MAT.cloud,MAT.bank,MAT.stone,MAT.canopy,MAT.cloth].forEach(m=>rimify(m,0xFFD9A8,.9));
    /* 圣殿、塔、兔祖师(都是 MAT.white):收窄、更亮的一道金边 */
    rimify(MAT.white,0xFFC070,2.1,4.2);

    /* ── 云海底面:不是平面——大起伏的云团明暗＋法线起伏;朝太阳那边泛一层暖光 ── */
    const seaU={uSunD:{value:sunD}};
    MAT.sea.color.set(0xF7F3EC);MAT.sea.emissive=col(0x6A6890);MAT.sea.emissiveIntensity=.24;
    MAT.sea.onBeforeCompile=sh=>{sh.uniforms.uSunD=seaU.uSunD;
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vWp;uniform vec3 uSunD;${NOISE}
          float cl(vec2 p){return fbm(p*.16)+.3*fbm(p*.5+3.1);}`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          float h0=cl(vWp.xz);vec2 gG=vec2(cl(vWp.xz+vec2(.35,0.))-h0,cl(vWp.xz+vec2(0.,.35))-h0)/.35;
          diffuseColor.rgb*=mix(vec3(.74,.75,.9),vec3(1.),smoothstep(.32,.72,h0));`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          normal=normalize((viewMatrix*vec4(normalize(vec3(-gG.x*2.2,1.,-gG.y*2.2)),0.)).xyz);`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          totalEmissiveRadiance+=vec3(1.,.8,.55)*pow(max(dot(normalize(vWp-cameraPosition),uSunD),0.),6.)*.35;`);};
    MAT.sea.customProgramCacheKey=()=>'w05sea';MAT.sea.needsUpdate=true;
    byK('sea').forEach(o=>o.receiveShadow=true);
    /* 盆景松重做(Fable r4 太矮 → r6 拉高后像直棍顶平板):S 形两折树干＋三层冠(上小下大 1 : .7 : .45),花盆不动 */
    byK('tree').forEach(g=>{const t=g.userData.tree,s=t.h/2,w=t.w/3.3;
      [...g.children].forEach(o=>{if(o.userData.k==='trunk'||o.userData.k==='canopy'){g.remove(o);o.geometry.dispose();}});
      const mk=(geo,mat,k)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;m.userData.k=k;g.add(m);return m;};
      const P3=(x,y,z)=>new THREE.Vector3(x*w,y*s,z*w);
      const lo=new THREE.CatmullRomCurve3([P3(0,.12,0),P3(.18,.55,.04),P3(-.05,1.0,0),P3(-.22,1.35,-.03)]),
            hi=new THREE.CatmullRomCurve3([P3(-.22,1.3,-.03),P3(.05,1.75,0),P3(.2,2.1,.03),P3(.08,2.45,0)]);
      mk(new THREE.TubeGeometry(lo,24,.15*s,10),MAT.trunk,'trunk');mk(new THREE.TubeGeometry(hi,20,.1*s,9),MAT.trunk,'trunk');
      mk(new THREE.SphereGeometry(.15*s,10,8),MAT.trunk,'trunk').position.copy(P3(-.22,1.32,-.03));
      [[-.3,1.38,1.55],[.22,1.98,1.08],[.08,2.5,.7]].forEach(([x,y,R])=>{
        const c=mk(new THREE.SphereGeometry(R*w,22,13),MAT.canopy,'canopy');c.position.copy(P3(x,y,0));c.scale.y=.32;});});

    /* ── 云团 ── */
    const onPath=(x,z)=>{let d=Infinity,y=0,seg=0;
      for(let i=0;i<N.length-1;i++){const [x0,z0,y0]=N[i],[x1,z1,y1]=N[i+1],dx=x1-x0,dz=z1-z0;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz))),dd=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(dd<d){d=dd;y=y0+t*(y1-y0);seg=i;}}
      return {d,y,seg};};
    const STEPPED=i=>i<N.length-1&&N[i+1][2]-N[i][2]>.45;
    const hillMesh=byK('hill')[0],hillAt=hillMesh?hillMesh.userData.hillAt:()=>-1;
    const isHill=i=>!i.walk&&/^H/.test(i.id);
    const B1=(L.platforms||[]).find(q=>q.id==='B1');
    const inB1=(x,z,m)=>B1&&Math.abs(x-B1.x)<B1.w/2+m&&Math.abs(z-B1.z)<B1.d/2+m;
    /* 不能盖住可走面:圆心＋两圈采样点,云顶高过地面就不放 */
    function blocked(x,y,z,r,ry){
      const smp=[[0,0]];for(const f of [.5,.85])for(let k=0;k<8;k++){const a=k/8*6.283;smp.push([Math.cos(a)*r*f,Math.sin(a)*r*f]);}
      for(const [dx,dz] of smp){const fl=G.floorAt(x+dx,z+dz);if(fl===null)continue;
        const d=Math.hypot(dx,dz)/r,top=y+ry*r*Math.sqrt(Math.max(0,1-d*d));if(top>fl-.02)return true;}
      return false;
    }
    /* 不能埋掉景物 */
    const keepOut=[];
    if(LM.L1)keepOut.push([LM.L1.x,LM.L1.z,2.25]);if(LM.L2)keepOut.push([LM.L2.x,LM.L2.z,1.15]);
    ['L6','L7','L8','L9','L10'].forEach(id=>LM[id]&&keepOut.push([LM[id].x,LM[id].z,LM[id].r+.25]));
    L.lamps.forEach(d=>keepOut.push([d.x,d.z,.32]));(L.posts||[]).forEach(p=>keepOut.push([p.x,p.z,.22]));
    L.trees.forEach(t=>keepOut.push([t.x,t.z,2.0]));if(LM.L3)keepOut.push([LM.L3.x,LM.L3.z,LM.L3.r+.15]);
    const clear=(x,z,rad)=>!keepOut.some(([kx,kz,kr])=>Math.hypot(x-kx,z-kz)<kr+rad*.6)&&!inB1(x,z,rad*.5);
    const fallPt=parts=>{const f=W.parts.fall;return f?f.position:null;};
    const FP=fallPt();
    const lit=[],dim=[],far=[];
    const push=(list,x,y,z,r,ry,sh)=>list.push([x,y,z,r,ry,sh+(rnd()-.5)*.05]);
    function put(x,y,z,r,shade,top,ry){ry=ry||(.8+rnd()*.14);
      if(blocked(x,y,z,r,ry))return;if(!clear(x,z,r))return;
      push(top?lit:dim,x,y,z,r,ry,shade);}
    /* 1 云岛外圈(非云山):照 w04 一圈圈往下叠 */
    for(const i of L.islands){if(isHill(i))continue;
      const H=i.top+.3;let r=Math.max(.32,Math.min(.95,i.r*.3,H*.55));if(i.walk)r=Math.min(r,.55);
      let y=i.top-r*(i.walk?.72:.5),k=0;
      while(y>-r*.4){
        const rr=r*(1+k*.12),R=i.r-rr*(i.walk&&k===0?.12:.32),n=Math.max(6,Math.round(2*Math.PI*R/(rr*.95))),a0=rnd()*6.283;
        for(let q=0;q<n;q++){const a=a0+q/n*6.283+(rnd()-.5)*.5/n*6.283,ri=rr*(i.walk&&k===0?.85+rnd()*.3:.72+rnd()*.56),Ri=R+(rnd()-.5)*rr*.3;
          const x=i.x+Math.cos(a)*Ri,z=i.z+Math.sin(a)*Ri;if(FP&&Math.hypot(x-FP.x,z-FP.z)<.9)continue;
          put(x,y+(rnd()-.5)*rr*(k===0?.25:.5),z,ri,1-k*.06,k===0);}
        y-=rr*1.05;k++;}
    }
    /* 2 不可走云岛顶面撒几团(下半截埋进去) */
    for(const i of L.islands){if(i.walk||isHill(i))continue;
      const n=Math.round(i.r*i.r*1.1);
      for(let k=0;k<n;k++){const a=rnd()*6.283,d=Math.sqrt(rnd())*(i.r-.6),x=i.x+Math.cos(a)*d,z=i.z+Math.sin(a)*d,r=.35+rnd()*.35;
        if(onPath(x,z).d<HW+r+.1)continue;if(LM.L4&&Math.hypot(x-LM.L4.x,z-LM.L4.z)<2.2+r)continue;
        put(x,i.top-r*.6,z,r,1,true);}
    }
    /* 3 栈道两侧云肩(台阶段另做) */
    {const S=[0];for(let i=1;i<N.length;i++)S.push(S[i-1]+Math.hypot(N[i][0]-N[i-1][0],N[i][1]-N[i-1][1]));
      for(let s=.3;s<S[S.length-1];s+=.62){
        let i=1;while(S[i]<s)i++;if(STEPPED(i-1))continue;
        const t=(s-S[i-1])/(S[i]-S[i-1]),A=N[i-1],B=N[i];
        const x=A[0]+t*(B[0]-A[0]),z=A[1]+t*(B[1]-A[1]),yp=A[2]+t*(B[2]-A[2]),len=S[i]-S[i-1],nx=-(B[1]-A[1])/len,nz=(B[0]-A[0])/len;
        if(L.islands.some(q=>!isHill(q)&&Math.hypot(x-q.x,z-q.z)<q.r-.6))continue;if(inB1(x,z,.5))continue;
        for(const sg of [-1,1]){
          const r1=.4+rnd()*.12,o1=HW+.12+r1,px=x+nx*o1*sg,pz=z+nz*o1*sg;
          if(hillAt(px,pz)<yp-.1)put(px,yp-r1*.55,pz,r1,1,true);
          let r=.6,y=yp-.25,k=0;
          while(y>-r*.4){const o=BW-r*.45,ri=r*(.75+rnd()*.5),qx=x+nx*o*sg+(rnd()-.5)*.35,qz=z+nz*o*sg+(rnd()-.5)*.35;
            if(hillAt(qx,qz)<y)put(qx,y+(rnd()-.5)*r*.4,qz,ri,.97-k*.06,false);y-=r*.95;r=Math.min(1.05,r*1.12);k++;}
        }
      }}
    /* 4 云山:高度场上铺一层云团,平台面小团、坡面大团 */
    if(hillMesh)for(let x=-6;x<=16;x+=.7)for(let z=-31;z<=-6;z+=.7){
      const px=x+(rnd()-.5)*.5,pz=z+(rnd()-.5)*.5,h=hillAt(px,pz);if(h<.2)continue;
      const e=.4,sl=Math.hypot(hillAt(px+e,pz)-hillAt(px-e,pz),hillAt(px,pz+e)-hillAt(px,pz-e))/(2*e);
      let r,y;if(sl<.35){r=.35+rnd()*.17;y=h-r*.55;}else{r=.45+rnd()*.27;y=h-r*.3;}
      put(px,y,pz,r,sl<.35?1:.95,true);
    }
    /* 5 台阶两侧:云压住槽墙,台阶只露中间一截(不过拒绝检查,但离踏面中心线 ≥ HW*.7) */
    for(let i=0;i<N.length-1;i++){if(!STEPPED(i))continue;
      const A=N[i],B=N[i+1],len=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/len,uz=(B[1]-A[1])/len,nx=-uz,nz=ux;
      for(let s=.05;s<len;s+=.26){const t=s/len,x=A[0]+ux*s,z=A[1]+uz*s,yp=A[2]+t*(B[2]-A[2]);
        for(const sg of [-1,1]){
          const r1=.28+rnd()*.06,o1=HW*.72+r1*.95;
          push(lit,x+nx*o1*sg,yp-.1-rnd()*.03,z+nz*o1*sg,r1,.75,1);
          const r2=.4+rnd()*.06,o2=HW+.5;push(lit,x+nx*o2*sg,yp-.15,z+nz*o2*sg,r2,.8,.98);}
      }
    }
    /* 6 三层云台的台口:每层踏面边上一圈鼓出的云沿 */
    for(let i=0;i<N.length-1;i++){if(!STEPPED(i))continue;
      const A=N[i],B=N[i+1],dx=B[0]-A[0],dz=B[1]-A[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,nx=-uz,nz=ux;
      for(const sg of [-1,1])for(let k=0;k<5;k++){const o=HW+.25+k*.42,x=B[0]+nx*o*sg+ux*.1,z=B[1]+nz*o*sg+uz*.1,r=.36+rnd()*.12;
        const h=Math.max(hillAt(x,z),B[2]-.2);put(x,h-r*.35,z,r,1,true,.7);}
    }
    /* 7 圣殿殿基埋进云里一半 */
    if(LM.L1){const m=LM.L1,ad=Math.atan2(N[N.length-1][1]-m.z,N[N.length-1][0]-m.x);
      for(let k=0;k<44;k++){const a=k/44*6.283;let da=Math.abs(((a-ad+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI);if(da<.5)continue;
        const R=2.22+rnd()*.2,r=.3+rnd()*.12;push(lit,m.x+Math.cos(a)*R,m.y+.02+rnd()*.06,m.z+Math.sin(a)*R,r,.72,1);}
      for(let k=0;k<30;k++){const a=k/30*6.283;let da=Math.abs(((a-ad+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI);if(da<.45)continue;
        const R=2.75+rnd()*.35,r=.38+rnd()*.14;push(lit,m.x+Math.cos(a)*R,m.y-.2,m.z+Math.sin(a)*R,r,.75,1);}}
    /* 8 云海:近处一片(投影)、中景大团、远处压扁的大片 */
    const nearOK=(x,z,r)=>!L.islands.some(q=>!isHill(q)&&Math.hypot(x-q.x,z-q.z)<q.r+r*.4)&&hillAt(x,z)<-.2&&onPath(x,z).d>BW+r*.5&&!inB1(x,z,r);
    for(let x=-16;x<=20;x+=1.6)for(let z=-36;z<=10;z+=1.6){
      const px=x+(rnd()-.5)*1.2,pz=z+(rnd()-.5)*1.2,r=.5+rnd()*.8;if(!nearOK(px,pz,r))continue;
      push(dim,px,Math.min(.75-r*.8,r*.2)-r*.25,pz,r,.78+rnd()*.14,.95);}
    for(let k=0;k<520;k++){const a=rnd()*6.283,d=18+Math.sqrt(rnd())*27,x=C.x+Math.cos(a)*d,z=C.z+Math.sin(a)*d,r=1.2+rnd()*2.3;
      if(!nearOK(x,z,r))continue;push(far,x,-r*.38+rnd()*.3,z,r,.62+rnd()*.16,.94);}
    for(let k=0;k<160;k++){const a=rnd()*6.283,d=45+Math.pow(rnd(),.8)*25,x=C.x+Math.cos(a)*d,z=C.z+Math.sin(a)*d,r=3+rnd()*4;
      push(far,x,-r*.36,z,r,.42+rnd()*.12,.93);}
    /* 固定机位旁边的云团挪开(低角机位贴着路起点那几团,会糊成一道白条) */
    const camKeep=Object.values(L.cams||{}).map(c=>c[0]);
    const nearCam=([x,y,z,r])=>camKeep.some(([cx,cy,cz])=>Math.hypot(x-cx,y-cy,z-cz)<r+1.1);
    for(const list of [lit,dim,far])for(let k=list.length-1;k>=0;k--)if(nearCam(list[k]))list.splice(k,1);
    /* 花椰菜边(Fable r4:云团还是光滑的球):亮面大团的上半圈再鼓出 3–4 个小团,近处云海的大团鼓 2 个 */
    const sat=[];
    function bud(x,y,z,r,ry,sh,n,f){const a0=rnd()*6.283;
      for(let j=0;j<n;j++){const a=a0+j/n*6.283+(rnd()-.5)*.7,el=.12+rnd()*.6,ce=Math.cos(el),
        sr=r*(f+rnd()*.16),sx=x+Math.cos(a)*ce*r*.8,sy=y+Math.sin(el)*r*ry*.8,sz=z+Math.sin(a)*ce*r*.8,sry=.82+rnd()*.12;
        if(blocked(sx,sy,sz,sr,sry)||!clear(sx,sz,sr)||nearCam([sx,sy,sz,sr]))continue;
        sat.push([sx,sy,sz,sr,sry,sh+(rnd()-.5)*.04]);}}
    lit.forEach(([x,y,z,r,ry,sh])=>{if(r>=.38)bud(x,y,z,r,ry,sh,r>.62?4:3,.36);});
    dim.forEach(([x,y,z,r,ry,sh])=>{if(r>=.78)bud(x,y,z,r,ry,sh,2,.34);});
    {const hi=new THREE.SphereGeometry(1,22,15),md=new THREE.SphereGeometry(1,16,11),lo=new THREE.SphereGeometry(1,14,10),bd=new THREE.SphereGeometry(1,10,7),m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),cc=new THREE.Color(),UP=new THREE.Vector3(0,1,0);
      const sets=[[lit,hi,true],[dim,md,false],[far,lo,false],[sat,bd,false]];   // 小团低一档面数(手机上总三角数和加花边之前差不多)
      W.puffs=[];
      for(const [list,geo,cast] of sets){if(!list.length)continue;
        const im=new THREE.InstancedMesh(geo,MAT.cloud,list.length);im.castShadow=cast;im.receiveShadow=true;
        list.forEach(([x,y,z,r,ry,sh],k)=>{q4.setFromAxisAngle(UP,rnd()*6.283);
          im.setMatrixAt(k,m4.compose(new THREE.Vector3(x,y,z),q4,new THREE.Vector3(r,r*ry,r)));
          const v=(Math.max(.74,Math.min(1,sh))-.74)/.26;im.setColorAt(k,cc.setRGB(.8+.2*v,.82+.18*v,.94+.06*v));});
        im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.userData.k='puffs';im.frustumCulled=false;scene.add(im);W.puffs.push(im);}
      W.puffCount=lit.length+dim.length+far.length+sat.length;W.budCount=sat.length;}

    /* ── 地平线雾带:一圈竖着的半透明带子贴着地平线,下浓上淡,朝太阳那边偏暖 ── */
    {const band=new THREE.Mesh(new THREE.CylinderGeometry(150,150,16,96,1,true),new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,fog:false,side:THREE.BackSide,uniforms:{hor:{value:col(HOR)},warm:{value:col(WARM)},sunD:skyU.sunD,glow:skyU.glow},
        vertexShader:`varying vec3 vP;varying float vY;void main(){vP=position;vY=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform vec3 hor,warm,sunD;uniform float glow;varying vec3 vP;varying float vY;
          void main(){vec3 d=normalize(vec3(vP.x,0.,vP.z));float s=max(dot(d,normalize(vec3(sunD.x,0.,sunD.z))),0.);
            vec3 c=mix(hor,warm,pow(s,6.)*.55*glow);float a=(1.-smoothstep(.15,1.,vY))*.85;
            gl_FragColor=vec4(c,a);
            #include <colorspace_fragment>
          }`}));
      band.position.set(C.x,6,C.z);band.renderOrder=-4;band.frustumCulled=false;band.userData.k='fogBand';scene.add(band);}

    /* ── 木栈道 / 台阶:暖白木板横铺;台阶更浅一点 ── */
    const PW=L.path.width,BOARD=.26,SBL=.34;
    function planks(base,stairs){
      return canvasTex(512,512,(x,w,h)=>{const nb=4,bh=h/nb;
        for(let b=0;b<nb;b++){const dv=Math.round((rnd()-.5)*12),tone=base.map(v=>Math.min(255,v+dv));
          x.fillStyle=`rgb(${tone})`;x.fillRect(0,b*bh,w,bh);
          for(let k=0;k<18;k++){x.strokeStyle=`rgba(160,120,70,${.04+rnd()*.06})`;x.lineWidth=1+rnd()*2;
            const y=b*bh+4+rnd()*(bh-8);x.beginPath();x.moveTo(0,y);x.bezierCurveTo(w*.3,y+(rnd()-.5)*6,w*.7,y+(rnd()-.5)*6,w,y+(rnd()-.5)*4);x.stroke();}
          if(stairs){const g=x.createLinearGradient(0,b*bh,0,(b+1)*bh);g.addColorStop(0,'rgba(255,252,240,.3)');g.addColorStop(.8,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(110,80,50,.3)');x.fillStyle=g;x.fillRect(0,b*bh,w,bh);}
          x.fillStyle='rgba(140,104,66,.55)';x.fillRect(0,(b+1)*bh-4,w,4);
          x.fillStyle='rgba(255,255,255,.22)';x.fillRect(0,b*bh,w,2);
        }
        const e=PW/2*w/2;
        for(const [x0,x1] of [[w/2-e,w/2-e+14],[w/2+e-14,w/2+e]]){x.fillStyle='rgba(214,178,110,.95)';x.fillRect(x0,0,x1-x0,h);x.fillStyle='rgba(255,244,214,.45)';x.fillRect(x0,0,3,h);}
      });
    }
    const deckTex=planks([234,220,192],false),stairTex=planks([244,236,220],true);
    deckTex.repeat.set(1/2,1/(BOARD*4));deckTex.offset.set(.5,0);stairTex.repeat.set(1/2,1/(SBL*4));stairTex.offset.set(.5,0);
    MAT.deck.map=deckTex;MAT.deck.color.set(0xFFF8EE);MAT.deck.roughness=.75;MAT.deck.needsUpdate=true;
    MAT.stair.map=stairTex;MAT.stair.color.set(0xFFFFFF);MAT.stair.roughness=.7;MAT.stair.needsUpdate=true;
    /* 台阶方块原来是 0–1 的盒子 uv:按面重排成「米」,让板缝落在踢面上 */
    [...byK('step'),...byK('stair')].forEach(o=>{if(o.geometry.type!=='BoxGeometry')return;
      const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,dep=g.parameters.depth;
      const BL=o.userData.k==='stair'?SBL:BOARD,k0=Math.floor(rnd()*4);
      for(let v=0;v<p.count;v++){const x=p.getX(v),y=p.getY(v),z=p.getZ(v),ny=n.getY(v);
        if(ny>.5)uv.setXY(v,x,(-z/dep+.5)*BL*.96+BL*.02+k0*BL);
        else if(ny<-.5)uv.setXY(v,x,k0*BL+BL*.5);
        else uv.setXY(v,Math.abs(n.getX(v))>.5?z*.3:x,k0*BL+BL*.5+y*.05);}
      uv.needsUpdate=true;});

    /* ── 棋子石:白瓷、黑漆,下面一圈浅金石座,接地一圈淡紫软影,黑子顶上一点天光 ── */
    const padW=keep(new THREE.MeshPhysicalMaterial({color:0xFBF8F2,roughness:.3,clearcoat:.7,clearcoatRoughness:.2,envMapIntensity:.6}));
    const padB=keep(new THREE.MeshPhysicalMaterial({color:0x111318,roughness:.2,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.2}));
    const ringM=keep(new THREE.MeshStandardMaterial({color:0xE2CC9C,roughness:.55,metalness:.15}));
    const aoTex=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(.6,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w);},false);
    const aoM=keep(new THREE.MeshBasicMaterial({map:aoTex,color:0x5A5478,transparent:true,opacity:.3,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    const hlM=keep(new THREE.MeshBasicMaterial({map:glowTex,color:0xB8C8F0,transparent:true,opacity:.45,blending:THREE.AdditiveBlending,depthWrite:false}));
    byK('pad').forEach(o=>{const p=o.userData.pad;o.material=p.color==='black'?padB:padW;
      const r=p.r*1.16,g=new THREE.CylinderGeometry(r,r,.06,40,1),a=g.attributes.position;
      for(let k=0;k<a.count;k++){const x=p.x+a.getX(k),z=p.z+a.getZ(k),top=G.padAt(x,z,p)-.035;a.setXYZ(k,x,a.getY(k)>0?top:top-.06,z);}
      g.computeVertexNormals();const ring=new THREE.Mesh(g,ringM);ring.receiveShadow=true;scene.add(ring);
      const h=p.color==='black'?.11:.08,dg=new THREE.SphereGeometry(1,40,10,0,Math.PI*2,0,Math.PI/2),da=dg.attributes.position;
      for(let k=0;k<da.count;k++){const x=p.x+da.getX(k)*p.r*.97,z=p.z+da.getZ(k)*p.r*.97;da.setXYZ(k,x,G.padAt(x,z,p)-.012+da.getY(k)*h,z);}
      dg.computeVertexNormals();const d=new THREE.Mesh(dg,o.material);d.castShadow=true;d.receiveShadow=true;scene.add(d);
      const ao=new THREE.Mesh(new THREE.RingGeometry(p.r*.96,p.r*1.42,40,1),aoM);ao.rotation.x=-Math.PI/2;
      ao.position.set(p.x,p.top+.004,p.z);ao.renderOrder=1;scene.add(ao);
      if(p.color==='black'){const hl=new THREE.Mesh(new THREE.CircleGeometry(p.r*.5,24).rotateX(-Math.PI/2),hlM);
        const hx=p.x-p.r*.18,hz=p.z-p.r*.22;hl.position.set(hx,G.padAt(hx,hz,p)+h*.93,hz);hl.scale.set(1,1,.7);scene.add(hl);}});

    /* ── 金:只在细边上,亮、偏暖 ── */
    const goldSet=m=>{m.color.set(0xE6BE72);m.metalness=.85;m.roughness=.26;m.emissive=col(0x6A4818);m.emissiveIntensity=.45;m.envMapIntensity=1.3;m.needsUpdate=true;return m;};
    goldSet(MAT.gold);rimify(MAT.gold,0xFFD49A,.7);
    /* 金只留细线:桥的下扶手、桥柱身、旗杆身、绳子改白石;留桥顶扶手(收细)、柱头球、旗杆顶球;
       兔祖师像台两块金板改石;殿基那圈金环改石 */
    {const railW=keep(MAT.stone.clone());railW.color.set(0xF6F1E8);
      scene.traverse(o=>{if(!o.isMesh||o.material!==MAT.gold)return;const k=o.userData.k,t=o.geometry.type,pr=o.geometry.parameters||{};
        if(k==='bridgeRail'&&pr.radius<.025)o.material=railW;
      else if(k==='bridgeRail'&&pr.path){o.geometry=new THREE.TubeGeometry(pr.path,48,.015,8);}
      else if((k==='bridgePost'||k==='post')&&t==='SphereGeometry')o.scale.setScalar(.7);
        else if((k==='bridgePost'||k==='post')&&t==='CylinderGeometry')o.material=railW;
        else if(k==='rope')o.material=railW;
        else if(k==='gold'&&t==='BoxGeometry'&&o.parent&&o.parent.userData.k==='statue')o.material=MAT.stone;
        else if(k==='gold'&&t==='TorusGeometry'&&o.parent===W.parts.temple&&o.position.y<.5)o.material=MAT.stone;});}
    if(W.parts.haloRing)goldSet(W.parts.haloRing.material);
    W.parts.starLines.forEach(l=>goldSet(l.material));

    /* ── 水:瀑布池改成不规则的浅池(中间深蓝、边上浅青),溢口一道水流下到瀑布 ── */
    MAT.water.color.set(0xCDEBF6);MAT.water.emissive=col(0x6CB8DC);MAT.water.emissiveIntensity=.32;MAT.water.opacity=.82;MAT.water.roughness=.12;MAT.water.envMapIntensity=1.2;
    const fallTex=canvasTex(64,256,(x,w,h)=>{x.fillStyle='#BCE2F2';x.fillRect(0,0,w,h);
      for(let k=0;k<70;k++){x.fillStyle=`rgba(240,252,255,${.15+rnd()*.55})`;x.fillRect(rnd()*w,rnd()*h,1+rnd()*2.5,20+rnd()*70);}});
    fallTex.repeat.set(2,1.2);
    const fallM=keep(new THREE.MeshStandardMaterial({color:0xEEF8FF,map:fallTex,emissive:0x8CC8E6,emissiveMap:fallTex,emissiveIntensity:.42,
      transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false,roughness:.2}));
    ticks.push(now=>{fallTex.offset.y=now*.0009;});
    if(LM.L4){const m=LM.L4,I4=L.islands.find(i=>Math.hypot(m.x-i.x,m.z-i.z)<i.r);
      byK('pool').forEach(o=>o.visible=false);byK('poolRim').forEach(o=>o.visible=false);
      byK('poolbed').forEach(o=>{o.visible=false;});
      const thF=FP?Math.atan2(FP.z-m.z,FP.x-m.x):0;
      const Rmax=th=>{if(!I4)return 2;const ux=Math.cos(th),uz=Math.sin(th),ox=m.x-I4.x,oz=m.z-I4.z,b=ox*ux+oz*uz;
        return -b+Math.sqrt(Math.max(0,b*b-(ox*ox+oz*oz)+(I4.r-.4)**2));};
      const Rw=th=>{const dth=Math.atan2(Math.sin(th-thF),Math.cos(th-thF));
        const r=1.8+.1*Math.sin(3*th+.7)+.06*Math.sin(5*th+2.1);return Math.max(1.7,Math.min(r,Rmax(th)))+(FP?.35*Math.exp(-((dth/.3)**2)):0);};
      const sh=new THREE.Shape();for(let k=0;k<=96;k++){const th=k/96*6.283,R=Rw(th);k?sh.lineTo(R*Math.cos(th),-R*Math.sin(th)):sh.moveTo(R,0);}
      const poolTex=canvasTex(256,256,(x,w)=>{const g=x.createRadialGradient(128,128,0,128,128,128);
        g.addColorStop(0,'#9CD2EA');g.addColorStop(.55,'#B4DEF0');g.addColorStop(.85,'#CDEAF5');g.addColorStop(1,'#E6F5FA');x.fillStyle=g;x.fillRect(0,0,w,w);});
      poolTex.wrapS=poolTex.wrapT=THREE.ClampToEdgeWrapping;poolTex.repeat.set(1/4.6,1/4.6);poolTex.offset.set(.5,.5);
      const poolM=keep(new THREE.MeshStandardMaterial({color:0xFFFFFF,map:poolTex,emissive:0x5AA6CC,emissiveMap:poolTex,emissiveIntensity:.22,roughness:.08,envMapIntensity:1.1,transparent:true,opacity:.84}));
      const water=new THREE.Mesh(new THREE.ShapeGeometry(sh,1).rotateX(-Math.PI/2),poolM);water.position.set(m.x,1.012,m.z);water.renderOrder=2;water.userData.k='poolW';scene.add(water);
      /* 池边白石:一圈压扁的小卵石,溢口留空 */
      const stones=[];for(let k=0;k<70;k++){const th=k/70*6.283+(rnd()-.5)*.03,dth=Math.atan2(Math.sin(th-thF),Math.cos(th-thF));if(FP&&Math.abs(dth)<.38)continue;
        const R=Rw(th)+.04,r=.1+rnd()*.06;stones.push([m.x+Math.cos(th)*R,1.0,m.z+Math.sin(th)*R,r]);}
      const sm=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,7),MAT.stone,stones.length),m4=new THREE.Matrix4(),q4=new THREE.Quaternion();
      stones.forEach(([x,y,z,r],k)=>sm.setMatrixAt(k,m4.compose(new THREE.Vector3(x,y,z),q4,new THREE.Vector3(r,r*.6,r))));
      sm.castShadow=true;sm.receiveShadow=true;sm.userData.k='poolStones';scene.add(sm);
      /* 溢口:从池边顺着云岛圆角流到瀑布顶 */
      if(FP&&I4){const ux=Math.cos(thF),uz=Math.sin(thF),vx=-uz,vz=ux,wid=.42;
        const prof=[[Rw(thF)-.25,1.016],[Rw(thF)+.05,1.01],[Rw(thF)+.25,.97],[Rw(thF)+.42,.86]];
        const pos=[],idx=[],uvs=[];prof.forEach(([r,y],j)=>{for(const s of [-1,1]){pos.push(m.x+ux*r+vx*wid*s,y,m.z+uz*r+vz*wid*s);uvs.push(s>0?1:0,1-j/(prof.length-1)*.4);}});
        for(let j=0;j<prof.length-1;j++){const a=j*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);g.computeVertexNormals();
        const sp=new THREE.Mesh(g,fallM);sp.renderOrder=3;sp.userData.k='spill';scene.add(sp);}
    }
    if(W.parts.fall){W.parts.fall.material=fallM;W.parts.fall.renderOrder=3;
      byK('splash').forEach(o=>{o.material=keep(new THREE.MeshStandardMaterial({color:0xF4FBFF,emissive:0x9AD4EE,emissiveIntensity:.4,roughness:.9,transparent:true,opacity:.9}));});
      const mist=halo(0xE8F6FF,2.4,.5,true);const fp=W.parts.fall.position;mist.position.set(fp.x,.35,fp.z);scene.add(mist);}

    /* ── 兔祖师:闭眼微笑的脸、腮红;背后圆盘浅色瓷面＋细金边 ── */
    if(W.parts.halo){const g=W.parts.halo.parent,s=1,yb=LM.L2?LM.L2.top-LM.L2.y:.35;
      const faceM=keep(new THREE.MeshStandardMaterial({color:0x6A5650,roughness:.8}));
      [-1,1].forEach(k=>{const e=new THREE.Mesh(new THREE.TorusGeometry(.055,.012,6,16,Math.PI),faceM);
        e.position.set(k*.12,yb+1.39*s,.33);e.rotation.set(0,k*.36,Math.PI);g.add(e);});
      const nose=new THREE.Mesh(new THREE.SphereGeometry(.026,10,8),keep(new THREE.MeshStandardMaterial({color:0xE8A8A0,roughness:.6})));nose.position.set(0,yb+1.31*s,.356);g.add(nose);
      [-1,1].forEach(k=>{const mo=new THREE.Mesh(new THREE.TorusGeometry(.026,.008,6,12,Math.PI),faceM);mo.position.set(k*.026,yb+1.265*s,.348);mo.rotation.z=Math.PI;g.add(mo);});
      const blushM=keep(new THREE.MeshBasicMaterial({color:0xF4B8B0,transparent:true,opacity:.45,depthWrite:false}));
      [-1,1].forEach(k=>{const b=new THREE.Mesh(new THREE.CircleGeometry(.055,16),blushM);b.position.set(k*.19,yb+1.3*s,.31);b.rotation.y=k*.55;g.add(b);});
      MAT.halo.color.set(0xFBF6EA);MAT.halo.emissive=col(0xFFF0D0);MAT.halo.emissiveIntensity=.28;MAT.halo.roughness=.5;}

    /* ── 盆景树冠:每片压扁的冠上再堆一簇小雪团,底下透淡蓝紫,像原画那样一团团 ── */
    /* r4:树干浅暖棕、加粗;每片冠上 5–7 团大雪团叠出层次,下面一层透淡紫 */
    MAT.trunk.color.set(0xC9A27A);MAT.trunk.roughness=.8;MAT.trunk.emissive=col(0x4A3426);MAT.trunk.emissiveIntensity=.16;   // r7:浅金木(原画)
    {const cm=byK('canopy'),sg=new THREE.SphereGeometry(1,22,15),list=[],m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),v=new THREE.Vector3(),cc=new THREE.Color();
      cm.forEach(c=>{const R=c.geometry.parameters.radius;c.updateWorldMatrix(true,false);
        const n=3+Math.round(rnd());for(let k=0;k<n;k++){const a=k/n*6.283+rnd()*.7,d=(.72+rnd()*.16)*R,r=R*(.3+rnd()*.1),up=k%2;   // r7:边上鼓 3–4 团,和云一样
          v.set(Math.cos(a)*d,0,Math.sin(a)*d);c.localToWorld(v);v.y+=R*(up?.1:-.02);list.push([v.x,v.y,v.z,r,up]);}
        {v.set(0,0,0);c.localToWorld(v);v.y+=R*.16;list.push([v.x,v.y,v.z,R*.62,1]);}});
      if(list.length){const im=new THREE.InstancedMesh(sg,MAT.canopy,list.length);
        list.forEach(([x,y,z,r,up],k)=>{im.setMatrixAt(k,m4.compose(new THREE.Vector3(x,y,z),q4,new THREE.Vector3(r,r*.58,r)));
          im.setColorAt(k,up?cc.setRGB(1,.98,.95):cc.setRGB(.8,.84,.78));});
        im.castShadow=true;im.receiveShadow=true;im.userData.k='canopyPuffs';scene.add(im);}}

    /* ── 圣殿收尾:穹顶再压扁 15%,顶饰缩到 60% ── */
    if(W.parts.temple){const T=W.parts.temple,dome=byK('dome')[0],dg0=dome&&dome.parent;
      if(dg0){const yd=dg0.position.y,R=dome.geometry.parameters.radius,old=yd+R*dg0.scale.y;dg0.scale.y*=.85;const yt=yd+R*dg0.scale.y;
        T.children.forEach(o=>{const k=o.userData.k;if(o.position.y<old-.05)return;
          if(k==='lantern'||k==='gold'||k==='templeStar'){o.position.y=yt+(o.position.y-old)*.6;o.scale.multiplyScalar(.6);}});}}

    /* ── 灯:灯窗更亮,外面一团暖光晕;塔窗更亮;真点光 3 盏跟着兔子挑最近的 ── */
    MAT.lamp.emissive.set(0xFFC070);MAT.lamp.emissiveIntensity=2.1;MAT.lamp.color.set(0xFFEBC0);
    MAT.star.emissiveIntensity=1.7;
    const lampPos=[],wp=new THREE.Vector3();
    W.parts.lampLights.forEach(o=>{o.getWorldPosition(wp);const tower=o.userData.k!=='lampLight';
      const h=halo(0xFFB860,tower?1.0:.6,tower?.42:.5,true);h.position.copy(wp);scene.add(h);if(!tower)lampPos.push(wp.clone());});
    const pl=[0,1,2].map(()=>{const l=new THREE.PointLight(0xFFB466,1.5,3,1.6);scene.add(l);return l;});
    ticks.push((now,cam,P)=>{if(!P)return;const me=P.pos();
      const near=lampPos.map((p,i)=>[(p.x-me[0])**2+(p.z-me[2])**2,i]).sort((a,b)=>a[0]-b[0]);
      pl.forEach((l,k)=>{const q=near[k]?lampPos[near[k][1]]:null;l.visible=!!q;if(q)l.position.copy(q);});});
    /* 殿门:全场最亮 */
    MAT.door.emissive.set(0xFFB850);MAT.door.emissiveIntensity=1.9;
    let doorLight=null;
    W.parts.doors.forEach(dg=>{const p=new THREE.Vector3(0,.55,.35);dg.localToWorld(p);
      const h=halo(0xFFC878,2.0,.7,true);h.position.copy(p);scene.add(h);
      doorLight=new THREE.PointLight(0xFFC070,3,5,1.5);doorLight.position.copy(p);scene.add(doorLight);});

    /* ── 兔子:白绒里带一点自发光,逆光下不黑 ── */
    let dressed=false;
    ticks.push((now,cam,P)=>{if(dressed||!P||!P.state.ready)return;dressed=true;
      P.wrap.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>{if(m.emissive){m.emissive.set(0x3C383C);if(m.map)m.emissiveMap=m.map;m.needsUpdate=true;}});});});

    /* ── 金色微尘:慢慢飘,一闪一闪 ── */
    {const n=120,pos=new Float32Array(n*3),ph=new Float32Array(n);
      for(let i=0;i<n;i++){pos.set([C.x-14+rnd()*28,1+Math.pow(rnd(),1.4)*6,C.z-18+rnd()*30],i*3);ph[i]=rnd()*6.283;}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('ph',new THREE.BufferAttribute(ph,1));
      const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
        uniforms:{t:{value:0},pr:{value:renderer.getPixelRatio()}},
        vertexShader:`attribute float ph;uniform float t,pr;varying float vA;
          void main(){vec3 p=position;p.y+=sin(t*.4+ph)*.25;p.x+=sin(t*.23+ph*2.)*.3;
            vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
            vA=pow(.5+.5*sin(t*1.7+ph*5.),3.);gl_PointSize=clamp(40./-mv.z,1.5,8.)*pr;}`,
        fragmentShader:`varying float vA;void main(){vec2 p=gl_PointCoord-.5;float a=smoothstep(.5,0.,length(p));
          a=max(a*a*a,smoothstep(.06,0.,abs(p.x))*smoothstep(.5,.1,abs(p.y))*.7+smoothstep(.06,0.,abs(p.y))*smoothstep(.5,.1,abs(p.x))*.7);
          gl_FragColor=vec4(1.,.84,.5,a*vA*.8);}`});
      const pts=new THREE.Points(g,m);pts.frustumCulled=false;scene.add(pts);ticks.push(now=>m.uniforms.t.value=now/1000);}

    /* ── 棋盘面:暖木色(美术审 r4:整体偏紫灰,棋盘要像木头) ── */
    byK('board').forEach(o=>[].concat(o.material).forEach(m=>{if(m.userData.k==='boardTop'){m.color.set(0xF2E2C6);m.roughness=.62;}}));

    ticks.push(now=>{skyU.t.value=now/1000;});
    function tick(now,cam,P){for(const f of ticks)f(now,cam,P);}
    return {tick,skyU,rimU,seaU,sun:W.sun,hemi:W.hemi,fill,sunHalos,doorLight,env,goldM:MAT.gold,puffs:W.puffs,
      lights:{sunDir:sunDirL,exposure:.98}};
  }
  (root.V2=root.V2||{}).w05skin=skin;
})(typeof window!=='undefined'?window:globalThis);
