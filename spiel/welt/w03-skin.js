/* w03 天空花园 皮肤(新路线第三步):只换样子,不动行走面。结构照 w05-skin.js。
   白模 r2 Fable 5.2 留的话:奶白云＋薄荷草＋暖木＋浅水蓝,白占六成;云影淡蓝紫、带轮廓光;
   只有灯笼、拱门、星星发暖光,拱门最亮;花开前只留稀疏白花(粉花藏起来给高光);远景换云海加远云;
   云山沿轮廓鼓出一团团花椰菜边;藤桥中间再垂一点。
   入口 V2.w03skin(THREE,scene,G,W,renderer),返回 {tick,...},高光 w03-highlight.js 会用到返回里的材质和灯。 */
(function(root){
  function skin(THREE,scene,G,W,renderer){
    const L=G.L,MAT=W.MAT,C=W.center,N=L.path.nodes,HW=L.path.width/2,BW=L.path.bank_width/2,RAD=Math.PI/180,ticks=[];
    const byK=k=>{const r=[];scene.traverse(o=>{if(o.userData.k===k)r.push(o);});return r;};
    const col=h=>new THREE.Color(h);
    const keep=m=>{W.mats.push(m);return m;};
    function canvasTex(w,h,draw,srgb){
      const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
      const t=new THREE.CanvasTexture(c);if(srgb!==false)t.colorSpace=THREE.SRGBColorSpace;
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
    }
    let seed=31;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    const LM=Object.fromEntries(L.landmarks.map(m=>[m.id,m]));

    /* ---------- 天空:晴天浅蓝,地平线奶白,太阳那边一点暖 ---------- */
    const ZEN=0x5EA2E6,MID=0x8DC0EE,HOR=0xD2E6F8,WARM=0xFFF0D8,LAV=0xDCD8F0,SEA_Y=-3;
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
          vec3 c=mix(hor,mid,smoothstep(.0,.06,y));c=mix(c,top,smoothstep(.04,.34,y));
          float s=max(dot(d,sunD),0.),hz=1.-smoothstep(0.,.3,y);
          c=mix(c,warm,clamp((pow(s,8.)*.5+pow(s,2.2)*.1)*hz*glow,0.,1.));
          c=mix(c,lav,pow(1.-s,2.)*.18*(1.-smoothstep(0.,.4,y)));
          vec2 uv=d.xz/(d.y+.12);float w=fbm(uv*.8+vec2(t*.003,0.));
          w=smoothstep(.52,.84,w)*smoothstep(.03,.16,y)*(1.-smoothstep(.5,.9,y));
          c=mix(c,vec3(1.,.995,.985),w*.85);
          c+=vec3(1.,.92,.75)*pow(s,260.)*.3*glow+vec3(1.,.95,.82)*pow(s,9000.)*.9;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`}));
    sky.position.copy(C);sky.renderOrder=-10;sky.frustumCulled=false;sky.userData.k='sky';scene.add(sky);
    scene.background=null;
    scene.fog=new THREE.Fog(HOR,30,170);
    W.sunBall.visible=false;
    const glowTex=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w);});
    const halo=(color,size,opacity,fog)=>{const s=new THREE.Sprite(keep(new THREE.SpriteMaterial({map:glowTex,color,transparent:true,opacity,
      blending:THREE.AdditiveBlending,depthWrite:false,fog:!!fog})));s.scale.set(size,size,1);return s;};
    const sunHalos=[halo(0xFFE6B8,22,.25),halo(0xFFF1CC,6,.7)];
    sunHalos.forEach(h=>{h.position.copy(W.sunBall.position);h.renderOrder=-5;scene.add(h);});

    /* ---------- 光:太阳和天上那颗太阳同方向(高 50°,左前),天光偏蓝,地面反光淡紫 ---------- */
    /* r4:太阳从左侧偏一点、压低到 40°,云的明暗交界线才看得见(正面光会把云照成一片白) */
    const az=-112*RAD,el=40*RAD;
    const sunDirL=new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
    W.sun.position.copy(C).addScaledVector(sunDirL,40);W.sun.color.set(0xFFF0DA);W.sun.intensity=4.2;/* r5:亮 28% */
    Object.assign(W.sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:120});W.sun.shadow.camera.updateProjectionMatrix();
    W.sun.shadow.normalBias=.035;
    W.hemi.color.set(0xEEF2FF);W.hemi.groundColor.set(0xB4C2F0);W.hemi.intensity=.55;
    const fill=new THREE.DirectionalLight(0xB9C4EC,.3);fill.position.set(C.x-sunDirL.x*30,C.y+25,C.z-sunDirL.z*30);fill.target.position.copy(C);scene.add(fill,fill.target);
    renderer.toneMappingExposure=.95;
    const envScene=new THREE.Scene();envScene.add(new THREE.Mesh(sky.geometry,sky.material));
    {const sb=new THREE.Mesh(new THREE.SphereGeometry(16,16,12),new THREE.MeshBasicMaterial({color:0xFFF0D0}));sb.position.copy(sunD).multiplyScalar(200);envScene.add(sb);
      const zb=new THREE.Mesh(new THREE.SphereGeometry(70,16,12),new THREE.MeshBasicMaterial({color:0x9CC2EC}));zb.position.set(0,210,0);envScene.add(zb);}
    const pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(envScene,.02).texture;pm.dispose();
    scene.environment=env;if('environmentIntensity' in scene)scene.environmentIntensity=.32;

    /* 轮廓光写进自发光:太阳在镜头这一侧,背光项很少,所以留一个底(uRimB),亮边才看得见 */
    const rimU={uSun:{value:sunDirL.clone()},uRimK:{value:1},uRimB:{value:.6}};
    function rimify(m,color,strength,pw){
      const rc={value:col(color)},rs={value:strength},rp={value:pw||2.5};
      const prev=m.onBeforeCompile;
      m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);
        sh.uniforms.uSun=rimU.uSun;sh.uniforms.uRimK=rimU.uRimK;sh.uniforms.uRimB=rimU.uRimB;sh.uniforms.uRimC=rc;sh.uniforms.uRimS=rs;sh.uniforms.uRimP=rp;
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uSun,uRimC;uniform float uRimK,uRimB,uRimS,uRimP;')
          .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          {vec3 Vv=normalize(vViewPosition);vec3 Sv=normalize((viewMatrix*vec4(uSun,0.)).xyz);
           float fr=pow(1.-clamp(dot(normal,Vv),0.,1.),uRimP);float back=clamp(dot(-Vv,Sv),0.,1.);
           float side=clamp(dot(normal,Sv)*.6+.4,0.,1.);
           totalEmissiveRadiance+=uRimC*uRimS*uRimK*fr*side*(uRimB+(1.-uRimB)*back*back);}`);};
      m.customProgramCacheKey=()=>'w03rim'+(prev?'+'+m.uuid:'');
      m.needsUpdate=true;return m;
    }

    /* ---------- 云和白色:奶白受光面,淡蓝紫阴影 ---------- */
    for(const m of [MAT.cloud,MAT.bank]){m.color.set(0xFFF8EE);m.roughness=1;m.emissive=col(0xB4C2F0);m.emissiveIntensity=.08;rimify(m,0xFFE2BC,.42,2.4);}
    MAT.white.color.set(0xFBF9F4);MAT.white.roughness=.55;MAT.white.emissive=col(0x6E6880);MAT.white.emissiveIntensity=.22;rimify(MAT.white,0xFFF4E4,.25);
    MAT.stone.color.set(0xF0EBE2);MAT.stone.roughness=.7;MAT.stone.emissive=col(0x3E3A52);MAT.stone.emissiveIntensity=.15;rimify(MAT.stone,0xFFF4E4,.2);

    /* 云海:远处的地面换成会起伏的云 */
    const seaU={uSunD:{value:sunD}};
    MAT.sea.color.set(0xDCE8FA);MAT.sea.emissive=col(0x8EA6DA);MAT.sea.emissiveIntensity=.1;
    MAT.sea.onBeforeCompile=sh=>{sh.uniforms.uSunD=seaU.uSunD;
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vWp;uniform vec3 uSunD;${NOISE}
          float cl(vec2 p){return fbm(p*.16)+.3*fbm(p*.5+3.1);}`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          float h0=cl(vWp.xz);vec2 gG=vec2(cl(vWp.xz+vec2(.35,0.))-h0,cl(vWp.xz+vec2(0.,.35))-h0)/.35;
          diffuseColor.rgb*=mix(vec3(.78,.8,.93),vec3(1.),smoothstep(.32,.72,h0));`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          normal=normalize((viewMatrix*vec4(normalize(vec3(-gG.x*2.2,1.,-gG.y*2.2)),0.)).xyz);`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          totalEmissiveRadiance+=vec3(1.,.9,.7)*pow(max(dot(normalize(vWp-cameraPosition),uSunD),0.),6.)*.25;`);};
    MAT.sea.customProgramCacheKey=()=>'w03sea';MAT.sea.needsUpdate=true;
    /* 云海压到岛下面 3 m,岛才浮得起来(只动画面,行走面不看这块板) */
    byK('sea').forEach(o=>{o.receiveShadow=true;o.position.y=SEA_Y;});

    /* ---------- 云团:岛沿、岛顶、路肩、云山、云山轮廓(花椰菜边)、台阶两侧、云海、远云 ---------- */
    const onPath=(x,z)=>{let d=Infinity,y=0,seg=0;
      for(let i=0;i<N.length-1;i++){const [x0,z0,y0]=N[i],[x1,z1,y1]=N[i+1],dx=x1-x0,dz=z1-z0;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz))),dd=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(dd<d){d=dd;y=y0+t*(y1-y0);seg=i;}}
      return {d,y,seg};};
    const STEPPED=i=>i<N.length-1&&N[i+1][2]-N[i][2]>.45;
    const hillMesh=byK('hill')[0],hillAt=hillMesh?hillMesh.userData.hillAt:()=>-1;
    const isHill=i=>!i.walk&&/^H/.test(i.id);
    const plat=id=>(L.platforms||[]).find(q=>q.id===id);
    const B1=plat('B1'),B2=plat('B2');
    const inRect=(q,x,z,m)=>q&&Math.abs(x-q.x)<q.w/2+m&&Math.abs(z-q.z)<q.d/2+m;
    const inB1=(x,z,m)=>inRect(B1,x,z,m),inB2=(x,z,m)=>inRect(B2,x,z,m);
    function blocked(x,y,z,r,ry){
      const smp=[[0,0]];for(const f of [.5,.85])for(let k=0;k<8;k++){const a=k/8*6.283;smp.push([Math.cos(a)*r*f,Math.sin(a)*r*f]);}
      for(const [dx,dz] of smp){const fl=G.floorAt(x+dx,z+dz);if(fl===null)continue;
        const d=Math.hypot(dx,dz)/r,top=y+ry*r*Math.sqrt(Math.max(0,1-d*d));if(top>fl-.02)return true;}
      return false;
    }
    /* 不许云团盖住的东西:瀑布、小溪、两个池、灯、神龛、大树、风车、小屋、拱门、两座桥 */
    const keepOut=[];
    const KO={L1:1.5,L2:1.6,L3:1.35,L4:1.2,L5:1.2,L6:1.2};
    for(const id in KO)if(LM[id]&&LM[id].x!=null)keepOut.push([LM[id].x,LM[id].z,KO[id]]);
    ['L7','L8'].forEach(id=>{const m=LM[id];if(m)keepOut.push([m.x,m.z,m.r+.4]);});
    if(LM.L13)LM.L13.pts.forEach(([x,z])=>keepOut.push([x,z,.5]));
    {const c=new THREE.CatmullRomCurve3((LM.L13?LM.L13.pts:[]).map(([x,z])=>new THREE.Vector3(x,0,z)));
      if(LM.L13)for(let k=0;k<=24;k++){const p=c.getPointAt(k/24);keepOut.push([p.x,p.z,.45]);}}
    L.lamps.forEach(d=>keepOut.push([d.x,d.z,.35]));
    const fallBox=byK('fall').map(o=>{o.geometry.computeBoundingBox();return o.geometry.boundingBox.clone().expandByScalar(.35);});
    const inFall=(x,z,r)=>fallBox.some(b=>x>b.min.x-r*.6&&x<b.max.x+r*.6&&z>b.min.z-r*.6&&z<b.max.z+r*.6);
    const clear=(x,z,rad)=>!keepOut.some(([kx,kz,kr])=>Math.hypot(x-kx,z-kz)<kr+rad*.6)&&!inB1(x,z,rad*.5)&&!inB2(x,z,rad*.5)&&!inFall(x,z,rad);
    const lit=[],dim=[],far=[],green=[],flw=[];let greenP=0;
    const push=(list,x,y,z,r,ry,sh)=>list.push([x,y,z,r,ry,sh+(rnd()-.5)*.05]);
    function put(x,y,z,r,shade,top,ry){ry=ry||(.8+rnd()*.14);
      if(hillAt(x,z)>y+r*ry)return false;            // 整团埋在云山里,看不见,不放
      if(blocked(x,y,z,r,ry))return false;if(!clear(x,z,r))return false;
      if(top&&y>.4&&rnd()<greenP){const g=r*.74;green.push([x,y+r*.12,z,g,ry*.92,.9+rnd()*.1]);flowers(x,y+r*.12,z,g,ry*.92);return true;}
      push(top?lit:dim,x,y,z,r,ry,shade);return true;}
    /* 绿丛顶上点 2–4 朵小白花 */
    function flowers(x,y,z,g,ry){if(rnd()<.3)return;const n=4+Math.floor(rnd()*3);
      for(let k=0;k<n;k++){const a=rnd()*6.283,d=Math.sqrt(rnd())*g*.62,h=Math.sqrt(Math.max(0,1-(d/g)**2));
        flw.push([x+Math.cos(a)*d,y+g*ry*h*.97,z+Math.sin(a)*d,.1+rnd()*.05,.8,1]);}}
    /* 放不下就缩小再试(大团贴路时常被行走面挡住) */
    function putFit(x,yOf,z,r,shade,top,ry){for(const f of [1,.72,.5])if(put(x,yOf(r*f),z,r*f,shade,top,ry))return true;return false;}
    /* 1 岛沿(不含云山) */
    for(const i of L.islands){if(isHill(i))continue;
      const H=i.top+.3;let r=Math.max(.32,Math.min(.95,i.r*.3,H*.55));if(i.walk)r=Math.min(r,.55);
      let y=i.top-r*(i.walk?.72:.5),k=0;
      while(y>-1.5){
        const dn=y<-.15,rr=r*(1+k*.12)*(dn?.82:1),R=(i.r-rr*(i.walk&&k===0?.12:.32))*(dn?Math.max(.3,1+y*.5):1),n=Math.max(5,Math.round(2*Math.PI*R/(rr*1.2))),a0=rnd()*6.283;
        for(let q=0;q<n;q++){const a=a0+q/n*6.283+(rnd()-.5)*.5/n*6.283,ri=rr*(i.walk&&k===0?.8+rnd()*.45:.6+rnd()*.85),Ri=R+(rnd()-.5)*rr*.3;
          put(i.x+Math.cos(a)*Ri,y+(rnd()-.5)*rr*(k===0?.25:.5),i.z+Math.sin(a)*Ri,ri,1-k*.06,k===0);}
        y-=rr*1.05;k++;}
    }
    /* 2 不能走的小云岛顶 */
    for(const i of L.islands){if(i.walk||isHill(i))continue;
      const n=Math.round(i.r*i.r*1.1);
      for(let k=0;k<n;k++){const a=rnd()*6.283,d=Math.sqrt(rnd())*(i.r-.6),x=i.x+Math.cos(a)*d,z=i.z+Math.sin(a)*d,r=.35+rnd()*.35;
        if(onPath(x,z).d<HW+r+.1)continue;
        put(x,i.top-r*.6,z,r,1,true);}
    }
    /* 3 路肩(平路段);3–4b 顶上的鼓包有一部分换成绿丛 */
    greenP=.42;
    {const S=[0];for(let i=1;i<N.length;i++)S.push(S[i-1]+Math.hypot(N[i][0]-N[i-1][0],N[i][1]-N[i-1][1]));
      for(let s=.3;s<S[S.length-1];s+=.8){
        let i=1;while(S[i]<s)i++;if(STEPPED(i-1))continue;
        const t=(s-S[i-1])/(S[i]-S[i-1]),A=N[i-1],B=N[i];
        const x=A[0]+t*(B[0]-A[0]),z=A[1]+t*(B[1]-A[1]),yp=A[2]+t*(B[2]-A[2]),len=S[i]-S[i-1],nx=-(B[1]-A[1])/len,nz=(B[0]-A[0])/len;
        if(L.islands.some(q=>!isHill(q)&&Math.hypot(x-q.x,z-q.z)<q.r-.6))continue;if(inB1(x,z,.5))continue;
        for(const sg of [-1,1]){
          const r1=.4+rnd()*.12,o1=HW+.12+r1,px=x+nx*o1*sg,pz=z+nz*o1*sg;
          if(hillAt(px,pz)<yp-.1)put(px,yp-r1*.55,pz,r1,1,true);
          let r=.6,y=yp-.25,k=0;
          while(y>-1.2){const o=(BW-r*.45)*(y<0?Math.max(.35,1+y*.55):1),ri=r*(.75+rnd()*.5),qx=x+nx*o*sg+(rnd()-.5)*.35,qz=z+nz*o*sg+(rnd()-.5)*.35;
            if(hillAt(qx,qz)<y)put(qx,y+(rnd()-.5)*r*.4,qz,ri,.97-k*.06,false);y-=r*.95;r=Math.min(1.05,r*1.12);k++;}
        }
      }}
    /* 3b 三块草坪边缘一圈绒球草团(打破正圆),再撒几簇灌木,每簇顶上 2–4 朵白花 */
    for(const i of L.islands){if(!['I2','I3','I4'].includes(i.id))continue;
      const n=Math.round(2*Math.PI*i.r/.34),a0=rnd()*6.283;
      for(let q=0;q<n;q++){const a=a0+q/n*6.283+(rnd()-.5)*.15,r=.2+rnd()*.12,R=i.r-.06-rnd()*.08,x=i.x+Math.cos(a)*R,z=i.z+Math.sin(a)*R;
        if(onPath(x,z).d<HW+r+.05||!clear(x,z,r)||inB1(x,z,r)||inB2(x,z,r))continue;
        green.push([x,i.top-r*.25,z,r,.75+rnd()*.15,.88+rnd()*.12]);
        if(rnd()<.18)flw.push([x,i.top+r*.42,z,.055,.8,1]);}
      const nb=Math.round(i.r*1.6);
      for(let k=0;k<nb;k++){const a=rnd()*6.283,R=i.r*(.55+rnd()*.33),cx=i.x+Math.cos(a)*R,cz=i.z+Math.sin(a)*R;
        if(onPath(cx,cz).d<HW+.75||!clear(cx,cz,.6)||inB1(cx,cz,.6)||inB2(cx,cz,.6))continue;
        const m=2+Math.floor(rnd()*2);
        for(let j=0;j<m;j++){const g=.24+rnd()*.14,x=cx+(rnd()-.5)*.5,z=cz+(rnd()-.5)*.5;if(G.floorAt(x,z)===null)continue;
          green.push([x,i.top-g*.15,z,g,.85,.86+rnd()*.14]);flowers(x,i.top-g*.15,z,g,.85);}}
    }
    /* 4 云山:大中小三级。先每座山 7 个方向在半山腰放大团(直径约是原来 3 倍)定轮廓,山脚再一团压底 */
    {const done=[];const fresh=(x,z,r)=>!done.some(([a,b,q])=>Math.hypot(x-a,z-b)<(r+q)*.55);
      for(const i of L.islands){if(!isHill(i))continue;const sx=i.sx||1;
        for(let k=0;k<7;k++){const a=k/7*6.283+(rnd()-.5)*.5,ca=Math.cos(a)*sx,sa=Math.sin(a);
          let d=i.r*.3;const at=d=>hillAt(i.x+ca*d,i.z+sa*d);
          while(d<i.r*2.6&&at(d)>i.top*.6)d+=.12;
          {const x=i.x+ca*d,z=i.z+sa*d,h=at(d),r=1.7+rnd()*.7;if(fresh(x,z,r)&&putFit(x,r=>h-r*.5,z,r,1,true,.78)){done.push([x,z,r]);W.bigPuffs=(W.bigPuffs||0)+1;}}
          while(d<i.r*3.2&&at(d)>.15)d+=.12;
          {const x=i.x+ca*(d-.3),z=i.z+sa*(d-.3),r=1.3+rnd()*.5;if(fresh(x,z,r)&&putFit(x,r=>-r*.3,z,r,.92,false,.8)){done.push([x,z,r]);
            push(dim,i.x+ca*(d-1.1),-r*1.05,i.z+sa*(d-1.1),r*.75,.8,.82);}}
        }}
      /* 中团填缝,平顶处少放 */
      if(hillMesh)for(let x=-6;x<=14;x+=1.9)for(let z=-28;z<=-5;z+=1.9){
        const px=x+(rnd()-.5)*1.2,pz=z+(rnd()-.5)*1.2,h=hillAt(px,pz);if(h<.2)continue;
        const e=.4,sl=Math.hypot(hillAt(px+e,pz)-hillAt(px-e,pz),hillAt(px,pz+e)-hillAt(px,pz-e))/(2*e);
        if(sl<.35&&rnd()<.5)continue;const r=sl<.35?.6+rnd()*.3:.8+rnd()*.45;
        if(!fresh(px,pz,r*.7))continue;
        if(putFit(px,r=>h-r*(sl<.35?.6:.42),pz,r,sl<.35?1:.95,true))done.push([px,pz,r*.7]);
      }}
    greenP=0;
    /* 5 台阶两侧:压住侧墙 */
    for(let i=0;i<N.length-1;i++){if(!STEPPED(i))continue;
      const A=N[i],B=N[i+1],len=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/len,uz=(B[1]-A[1])/len,nx=-uz,nz=ux;
      for(let s=.08,j=0;s<len;s+=.4+rnd()*.14,j++){const t=s/len,x=A[0]+ux*s,z=A[1]+uz*s,yp=A[2]+t*(B[2]-A[2]);
        for(const sg of [-1,1]){
          const r1=.24+rnd()*.12,o1=HW*.72+r1*.95;
          if((j+(sg>0?1:0))%2===0)push(lit,x+nx*o1*sg,yp-.1-rnd()*.05,z+nz*o1*sg,r1,.75,1);
          const r2=.36+rnd()*.22,o2=HW+.42+rnd()*.18;push(lit,x+nx*o2*sg,yp-.3-rnd()*.12,z+nz*o2*sg,r2,.82,.94);}
      }
    }
    /* 6 每层台口 */
    for(let i=0;i<N.length-1;i++){if(!STEPPED(i))continue;
      const A=N[i],B=N[i+1],dx=B[0]-A[0],dz=B[1]-A[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,nx=-uz,nz=ux;
      for(const sg of [-1,1])for(let k=0;k<5;k++){const o=HW+.25+k*.42,x=B[0]+nx*o*sg+ux*.1,z=B[1]+nz*o*sg+uz*.1,r=.36+rnd()*.12;
        const h=Math.max(hillAt(x,z),B[2]-.2);put(x,h-r*.35,z,r,1,true,.7);}
    }
    /* 7 云海:近处一层贴水的小团,中间一圈,远处一圈大团 */
    const nearOK=(x,z,r)=>!L.islands.some(q=>!isHill(q)&&Math.hypot(x-q.x,z-q.z)<q.r+r*.4)&&hillAt(x,z)<-.2&&onPath(x,z).d>BW+r*.5&&!inB1(x,z,r)&&!inB2(x,z,r);
    for(let k=0;k<170;k++){const a=rnd()*6.283,d=16+Math.sqrt(rnd())*30,x=C.x+Math.cos(a)*d,z=C.z+Math.sin(a)*d,r=1.2+Math.pow(rnd(),1.6)*4.4;
      if(!nearOK(x,z,r))continue;push(far,x,SEA_Y-r*.5+rnd()*.3,z,r,.8+rnd()*.35,.95);}
    for(let k=0;k<90;k++){const a=rnd()*6.283,d=45+Math.pow(rnd(),.8)*25,x=C.x+Math.cos(a)*d,z=C.z+Math.sin(a)*d,r=2+Math.pow(rnd(),1.4)*6;
      push(far,x,SEA_Y-r*.4,z,r,.7+rnd()*.3,.92);}
    /* 8 远处的积云带:场景后方 75–110 m,横着铺开、中间高两头低,压在地平线上 */
    for(let k=0;k<6;k++){const a=-Math.PI/2+(k/5-.5)*2.8+(rnd()-.5)*.2,d=78+rnd()*32,cx=C.x+Math.cos(a)*d,cz=C.z+Math.sin(a)*d;
      const tx=-Math.sin(a),tz=Math.cos(a),n=10+Math.floor(rnd()*5),R0=6.5+rnd()*3;
      for(let j=0;j<n;j++){const u=j/(n-1)*2-1,r=R0*(1-.5*u*u)*(.85+rnd()*.3),o=u*R0*2.6;
        push(far,cx+tx*o+(rnd()-.5)*r*.4,SEA_Y-r*.2+(1-u*u)*R0*.45,cz+tz*o+(rnd()-.5)*r*.4,r,.6+rnd()*.12,j%3===0?1:.95);}
      for(let j=0;j<4;j++){const u=(j/3*2-1)*.5,r=R0*.55*(.85+rnd()*.3),o=u*R0*2.6;
        push(far,cx+tx*o,SEA_Y+R0*.75+rnd()*R0*.2,cz+tz*o,r,.72,1);}}
    const camKeep=Object.values(L.cams||{}).map(c=>c[0]);
    const nearCam=([x,y,z,r])=>camKeep.some(([cx,cy,cz])=>Math.hypot(x-cx,y-cy,z-cz)<r+1.1);
    for(const list of [lit,dim,far,green,flw])for(let k=list.length-1;k>=0;k--)if(nearCam(list[k]))list.splice(k,1);
    {const hi=new THREE.SphereGeometry(1,22,15),lo=new THREE.SphereGeometry(1,14,10),m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),cc=new THREE.Color(),UP=new THREE.Vector3(0,1,0);
      const FARC=new THREE.Color(.80,.87,.98);
      const sets=[[lit,hi,true,MAT.cloud],[dim,hi,false,MAT.cloud],[far,lo,false,MAT.cloud],[green,hi,true,MAT.bush,1],[flw,lo,false,MAT.flower,1]];
      W.puffs=[];
      for(const [list,geo,cast,mat,plain] of sets){if(!list.length)continue;
        const im=new THREE.InstancedMesh(geo,mat,list.length);im.castShadow=cast;im.receiveShadow=true;
        list.forEach(([x,y,z,r,ry,sh],k)=>{q4.setFromAxisAngle(UP,rnd()*6.283);
          im.setMatrixAt(k,m4.compose(new THREE.Vector3(x,y,z),q4,new THREE.Vector3(r,r*ry,r)));
          if(plain){im.setColorAt(k,cc.setRGB(sh,sh,sh));return;}
          /* r4:暗部淡蓝紫(#9EAADC 一带),受光暖白;远处的云按距离往天蓝偏 */
          const v=(Math.max(.66,Math.min(1,sh))-.66)/.34;cc.setRGB(.62+.38*v,.67+.315*v,.87+.09*v);
          if(list===far){const f=Math.min(1,Math.max(0,(Math.hypot(x-C.x,z-C.z)-16)/84))*.6;cc.lerp(FARC,f);}
          im.setColorAt(k,cc);});
        im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.userData.k='puffs';im.frustumCulled=false;scene.add(im);W.puffs.push(im);}
      W.puffCount=lit.length+dim.length+far.length;W.greenCount=green.length;}

    /* 地平线一圈雾带 */
    {const band=new THREE.Mesh(new THREE.CylinderGeometry(150,150,16,96,1,true),new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,fog:false,side:THREE.BackSide,uniforms:{hor:{value:col(HOR)},warm:{value:col(WARM)},sunD:skyU.sunD,glow:skyU.glow},
        vertexShader:`varying vec3 vP;varying float vY;void main(){vP=position;vY=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform vec3 hor,warm,sunD;uniform float glow;varying vec3 vP;varying float vY;
          void main(){vec3 d=normalize(vec3(vP.x,0.,vP.z));float s=max(dot(d,normalize(vec3(sunD.x,0.,sunD.z))),0.);
            vec3 c=mix(hor,warm,pow(s,6.)*.45*glow);float a=(1.-smoothstep(.15,1.,vY))*.8;
            gl_FragColor=vec4(c,a);
            #include <colorspace_fragment>
          }`}));
      band.position.set(C.x,6,C.z);band.renderOrder=-4;band.frustumCulled=false;band.userData.k='fogBand';scene.add(band);}

    /* ---------- 木栈道、台阶、拐角圆台:暖木板 ---------- */
    const PW=L.path.width,BOARD=.26,SBL=.34;
    function planks(base,stairs,edges){
      return canvasTex(512,512,(x,w,h)=>{const nb=4,bh=h/nb;
        for(let b=0;b<nb;b++){const dv=Math.round((rnd()-.5)*14),tone=base.map(v=>Math.min(255,v+dv));
          x.fillStyle=`rgb(${tone})`;x.fillRect(0,b*bh,w,bh);
          for(let k=0;k<18;k++){x.strokeStyle=`rgba(150,105,60,${.04+rnd()*.07})`;x.lineWidth=1+rnd()*2;
            const y=b*bh+4+rnd()*(bh-8);x.beginPath();x.moveTo(0,y);x.bezierCurveTo(w*.3,y+(rnd()-.5)*6,w*.7,y+(rnd()-.5)*6,w,y+(rnd()-.5)*4);x.stroke();}
          if(stairs){const g=x.createLinearGradient(0,b*bh,0,(b+1)*bh);g.addColorStop(0,'rgba(255,252,240,.3)');g.addColorStop(.8,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(110,80,50,.3)');x.fillStyle=g;x.fillRect(0,b*bh,w,bh);}
          x.fillStyle='rgba(130,92,56,.55)';x.fillRect(0,(b+1)*bh-4,w,4);
          x.fillStyle='rgba(255,255,255,.22)';x.fillRect(0,b*bh,w,2);
        }
        if(edges!==false){const e=PW/2*w/2;
          for(const [x0,x1] of [[w/2-e,w/2-e+14],[w/2+e-14,w/2+e]]){x.fillStyle='rgba(196,150,92,.95)';x.fillRect(x0,0,x1-x0,h);x.fillStyle='rgba(255,240,206,.45)';x.fillRect(x0,0,3,h);}}
      });
    }
    const deckTex=planks([228,196,152],false),stairTex=planks([240,222,190],true),landTex=planks([228,196,152],false,false);
    deckTex.repeat.set(1/2,1/(BOARD*4));deckTex.offset.set(.5,0);stairTex.repeat.set(1/2,1/(SBL*4));stairTex.offset.set(.5,0);
    landTex.repeat.set(1/2,1/(BOARD*4));landTex.offset.set(.5,0);
    MAT.deck.map=deckTex;MAT.deck.color.set(0xFFFFFF);MAT.deck.roughness=.75;MAT.deck.needsUpdate=true;
    MAT.stair.map=stairTex;MAT.stair.color.set(0xFFFFFF);MAT.stair.roughness=.7;MAT.stair.needsUpdate=true;
    [...byK('step'),...byK('stair')].forEach(o=>{if(o.geometry.type!=='BoxGeometry')return;
      const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,dep=g.parameters.depth;
      const BL=o.userData.k==='stair'?SBL:BOARD,k0=Math.floor(rnd()*4);
      for(let v=0;v<p.count;v++){const x=p.getX(v),y=p.getY(v),z=p.getZ(v),ny=n.getY(v);
        if(ny>.5)uv.setXY(v,x,(-z/dep+.5)*BL*.96+BL*.02+k0*BL);
        else if(ny<-.5)uv.setXY(v,x,k0*BL+BL*.5);
        else uv.setXY(v,Math.abs(n.getX(v))>.5?z*.3:x,k0*BL+BL*.5+y*.05);}
      uv.needsUpdate=true;});
    const landM=keep(MAT.deck.clone());landM.map=landTex;landM.needsUpdate=true;
    byK('landing').forEach(o=>{const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
      for(let v=0;v<p.count;v++){const x=p.getX(v),z=p.getZ(v);
        if(Math.abs(n.getY(v))>.5)uv.setXY(v,x,z);else uv.setXY(v,Math.atan2(z,x)*.3,BOARD*.5);}
      uv.needsUpdate=true;o.material=landM;});

    /* ---------- 黑白踏点:亮面棋子＋脚下一圈淡紫软影 ---------- */
    const padW=keep(new THREE.MeshPhysicalMaterial({color:0xFBF8F2,roughness:.3,clearcoat:.7,clearcoatRoughness:.2,envMapIntensity:.6}));
    const padB=keep(new THREE.MeshPhysicalMaterial({color:0x2A2D36,roughness:.22,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.2}));
    const aoTex=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(.6,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w);},false);
    const aoM=keep(new THREE.MeshBasicMaterial({map:aoTex,color:0x5A5478,transparent:true,opacity:.28,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    const hlM=keep(new THREE.MeshBasicMaterial({map:glowTex,color:0xC8D6F6,transparent:true,opacity:.6,blending:THREE.AdditiveBlending,depthWrite:false}));
    byK('pad').forEach(o=>{const p=o.userData.pad;if(!p)return;const black=p.color==='black';o.material=black?padB:padW;
      const y=G.padAt(p.x,p.z,p);
      const ao=new THREE.Mesh(new THREE.RingGeometry(p.r+.1,p.r*1.5,40).rotateX(-Math.PI/2),aoM);ao.position.set(p.x,y+.004,p.z);ao.renderOrder=1;ao.userData.k='padAO';scene.add(ao);
      if(black){const h=new THREE.Mesh(new THREE.CircleGeometry(p.r*.65,24).rotateX(-Math.PI/2),hlM);h.position.set(p.x-p.r*.18,y+.095,p.z-p.r*.22);h.scale.z=.7;h.userData.k='padHL';scene.add(h);}});

    /* ---------- 金、木、草、树 ---------- */
    const goldSet=m=>{m.color.set(0xE6BE72);m.metalness=.85;m.roughness=.26;m.emissive=col(0x6A4818);m.emissiveIntensity=.45;m.envMapIntensity=1.3;m.needsUpdate=true;return m;};
    goldSet(MAT.gold);rimify(MAT.gold,0xFFE2B0,.5);
    MAT.wood.color.set(0xD9A86C);MAT.wood.roughness=.8;MAT.wood.emissive=col(0x3A2616);MAT.wood.emissiveIntensity=.12;
    MAT.trunk.color.set(0xB88A60);MAT.trunk.roughness=.85;MAT.trunk.emissive=col(0x5A4030);MAT.trunk.emissiveIntensity=.3;
    MAT.vine.color.set(0x7DB86A);
    const grassTex=canvasTex(256,256,(x,w,h)=>{x.fillStyle='rgb(236,240,232)';x.fillRect(0,0,w,h);
      for(let k=0;k<1500;k++){const l=rnd()<.5;x.fillStyle=l?`rgba(255,255,248,${.3+rnd()*.4})`:`rgba(178,198,172,${.25+rnd()*.35})`;
        x.fillRect(rnd()*w,rnd()*h,1+rnd()*1.5,2+rnd()*4);}});
    grassTex.repeat.set(.5,.5);
    MAT.grass.color.set(0xB5D67A);MAT.grass.map=grassTex;MAT.grass.roughness=.95;MAT.grass.emissive=col(0x56782E);MAT.grass.emissiveIntensity=.18;MAT.grass.needsUpdate=true;
    rimify(MAT.grass,0xF4FFE0,.2);
    MAT.bush.color.set(0xAAD26A);MAT.bush.emissive=col(0x5A7E30);MAT.bush.emissiveIntensity=.22;rimify(MAT.bush,0xF4FFE0,.35);
    MAT.canopy.color.set(0xA6CC60);MAT.canopy.roughness=.9;MAT.canopy.emissive=col(0x5A7E30);MAT.canopy.emissiveIntensity=.22;rimify(MAT.canopy,0xF6FFC8,.5);
    /* 树冠:每个大球顶上鼓出十来个小团(挂在大球下面,跟着一起晃) */
    const canopyPuffs=[];
    {const sg=new THREE.SphereGeometry(1,18,12),m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),cc=new THREE.Color();
      W.parts.canopy.forEach(c=>{const R=c.geometry.parameters.radius,n=10,im=new THREE.InstancedMesh(sg,MAT.canopy,n);
        for(let k=0;k<n;k++){const a=k/n*6.283+rnd()*.5,ph=.25+rnd()*1.15,r=R*(.32+rnd()*.18),d=R*.82;
          const v=new THREE.Vector3(Math.cos(a)*Math.sin(ph)*d,Math.cos(ph)*d,Math.sin(a)*Math.sin(ph)*d);
          im.setMatrixAt(k,m4.compose(v,q4,new THREE.Vector3(r,r*.9,r)));
          im.setColorAt(k,ph<.8?cc.setRGB(1,1,1):cc.setRGB(.86,.9,.86));}
        im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true;im.castShadow=true;im.receiveShadow=true;im.userData.k='canopyPuffs';
        c.add(im);canopyPuffs.push(im);});}

    /* ---------- 水:浅水蓝,瀑布和小溪往下流,落水处一团白沫 ---------- */
    MAT.water.color.set(0x8FD0E8);MAT.water.emissive=col(0x5CB8E0);MAT.water.emissiveIntensity=.3;MAT.water.opacity=.85;MAT.water.roughness=.12;MAT.water.envMapIntensity=1.2;
    const bedM=keep(new THREE.MeshStandardMaterial({color:0x7FC4DC,roughness:.6}));byK('poolbed').forEach(o=>o.material=bedM);
    const fallTex=canvasTex(64,256,(x,w,h)=>{x.fillStyle='#9FD4EE';x.fillRect(0,0,w,h);
      for(let k=0;k<70;k++){x.fillStyle=`rgba(240,252,255,${.15+rnd()*.55})`;x.fillRect(rnd()*w,rnd()*h,1+rnd()*2.5,20+rnd()*70);}});
    fallTex.repeat.set(2,1.2);
    const fallM=keep(new THREE.MeshStandardMaterial({color:0xCFEFFF,map:fallTex,emissive:0x5CB0DC,emissiveMap:fallTex,emissiveIntensity:.18,
      transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false,roughness:.2}));
    byK('fall').forEach(o=>o.material=fallM);
    const streamTex=fallTex.clone();streamTex.needsUpdate=true;streamTex.repeat.set(1,.8);
    const streamM=keep(new THREE.MeshStandardMaterial({color:0xE4F4FC,map:streamTex,emissive:0x7CC0E2,emissiveMap:streamTex,emissiveIntensity:.38,
      transparent:true,opacity:.86,side:THREE.DoubleSide,depthWrite:false,roughness:.2,polygonOffset:true,polygonOffsetFactor:-1}));
    if(W.parts.stream)W.parts.stream.material=streamM;
    ticks.push(now=>{fallTex.offset.y=-now*.0006;streamTex.offset.y=-now*.0005;});
    const foamM=keep(new THREE.MeshStandardMaterial({color:0xF4FBFF,emissive:0x9AD4EE,emissiveIntensity:.4,roughness:.9,transparent:true,opacity:.9}));
    byK('splash').forEach(o=>{o.material=foamM;const h=halo(0xE8F6FF,1.2,.12,true);h.position.set(o.position.x,o.position.y+.3,o.position.z);scene.add(h);});

    /* ---------- 藤桥中间再垂 0.5 m(藤、花、链、吊灯跟着往下) ---------- */
    const SAG=.5,sag0=(LM.L9&&LM.L9.sag)||.35,sides=[];
    if(W.parts.bridge){const kids=W.parts.bridge.children;
      kids.filter(o=>o.userData.k==='vine').forEach(v=>{const pts=v.geometry.parameters.path.points.map(p=>p.clone()),n=pts.length;
        const y0=pts[0].y;pts.forEach((p,k)=>p.y-=SAG*Math.sin(Math.PI*k/(n-1)));
        v.geometry.dispose();v.geometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),48,.03,6);
        sides.push({z:pts[0].z,x0:pts[0].x,x1:pts[n-1].x,y0,curve:new THREE.CatmullRomCurve3(pts)});});
      /* 藤上挂叶子和小白花(桥自己的坐标) */
      {const lv=[],fl=[];for(const sd of sides)for(let k=1;k<22;k++){const p=sd.curve.getPointAt(k/22);
        for(let j=0;j<2;j++)lv.push([p.x+(rnd()-.5)*.12,p.y-.03-rnd()*.07,p.z+(rnd()-.5)*.1,.06+rnd()*.035]);
        if(k%3===0)fl.push([p.x+(rnd()-.5)*.08,p.y-.05,p.z+(rnd()-.5)*.06,.045+rnd()*.015]);}
        const m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),e=new THREE.Euler();
        for(const [list,mat,sy] of [[lv,MAT.bush,.55],[fl,MAT.flower,.8]]){const im=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),mat,list.length);
          list.forEach(([x,y,z,r],k)=>{q4.setFromEuler(e.set(rnd()*1.2-.6,rnd()*6.283,rnd()*1.2-.6));im.setMatrixAt(k,m4.compose(new THREE.Vector3(x,y,z),q4,new THREE.Vector3(r,r*sy,r*1.3)));});
          im.instanceMatrix.needsUpdate=true;im.userData.k='vineLeaf';W.parts.bridge.add(im);}}
      const side=z=>sides.reduce((a,b)=>Math.abs(b.z-z)<Math.abs(a.z-z)?b:a);
      const tOf=(s,x)=>Math.max(0,Math.min(1,(x-s.x0)/(s.x1-s.x0)));
      if(sides.length){
        kids.filter(o=>o.userData.k==='bridgeFlower'||o.userData.k==='chain').forEach(o=>{const s=side(o.position.z);o.position.y-=SAG*Math.sin(Math.PI*tOf(s,o.position.x));});
        const strs=kids.filter(o=>o.userData.k==='string');
        kids.filter(o=>o.userData.k==='bridgeLamp').forEach(o=>{const s=side(o.position.z),t=tOf(s,o.position.x),vy=s.y0-(sag0+SAG)*Math.sin(Math.PI*t);
          const ly=Math.max((B1?B1.top:1)+.22,vy-.36);o.position.y=ly;
          const st=strs.reduce((a,b)=>!a||Math.hypot(b.position.x-o.position.x,b.position.z-o.position.z)<Math.hypot(a.position.x-o.position.x,a.position.z-o.position.z)?b:a,null);
          if(st){const len=vy-(ly+.06);st.visible=len>.03;if(len>.03){st.scale.y=len/.3;st.position.y=(vy+ly+.06)/2;}}});}}

    /* ---------- 花:粉花先藏起来,花开时(高光)才出来 ---------- */
    MAT.flower.color.set(0xFFFFFF);MAT.flower.emissive=col(0x8A8AA0);MAT.flower.emissiveIntensity=.18;
    const bloom=[];
    [...W.parts.bridgeFlowers,...W.parts.archFlowers].forEach(o=>{if(o.material!==MAT.pink)return;o.material=MAT.flower;o.visible=false;o.userData.bloom=true;bloom.push(o);});
    MAT.pink.color.set(0xF8B8CF);MAT.pink.emissive=col(0xF090B0);MAT.pink.emissiveIntensity=.25;

    /* ---------- 发光:只有灯笼、拱门、星星(拱门最亮) ---------- */
    MAT.lamp.emissive.set(0xFFC070);MAT.lamp.emissiveIntensity=1.1;MAT.lamp.color.set(0xFFEBC0);
    MAT.window.emissive.set(0xFFC870);MAT.window.emissiveIntensity=.9;
    MAT.star.emissiveIntensity=1.7;
    const archM=keep(new THREE.MeshStandardMaterial({color:0xFFE2A8,emissive:0xFFC060,emissiveIntensity:2.0}));
    byK('archLamp').forEach(o=>o.material=archM);
    const lampPos=[],wp=new THREE.Vector3();
    scene.updateMatrixWorld(true);
    W.parts.lampLights.forEach(o=>{o.getWorldPosition(wp);const k=o.userData.k;
      const h=k==='archLamp'?halo(0xFFC878,.7,.35,true):k==='bridgeLamp'?halo(0xFFB860,.24,.18,true):halo(0xFFB860,.32,.2,true);
      h.position.copy(wp);scene.add(h);if(k==='lampLight')lampPos.push(wp.clone());});
    const pl=[0,1,2].map(()=>{const l=new THREE.PointLight(0xFFB466,.6,3,1.6);scene.add(l);return l;});
    ticks.push((now,cam,P)=>{if(!P)return;const me=P.pos();
      const near=lampPos.map((p,i)=>[(p.x-me[0])**2+(p.z-me[2])**2,i]).sort((a,b)=>a[0]-b[0]);
      pl.forEach((l,k)=>{const q=near[k]?lampPos[near[k][1]]:null;l.visible=!!q;if(q)l.position.copy(q);});});
    let archLight=null;
    if(LM.L6){const m=LM.L6;archLight=new THREE.PointLight(0xFFC070,2.5,5,1.5);archLight.position.set(m.x,(m.y||1)+(m.h||2.2)*.72,m.z);scene.add(archLight);
      const h=halo(0xFFC46A,1.7,.24,true);h.position.copy(archLight.position);scene.add(h);}
    MAT.door.emissive.set(0xFFB850);MAT.door.emissiveIntensity=.9;
    let doorLight=null;
    {const dg=W.parts.doors[0];if(dg&&dg.parent){const p=new THREE.Vector3(0,.95,.6);dg.parent.localToWorld(p);
      const h=halo(0xFFC878,.9,.25,true);h.position.copy(p);scene.add(h);
      doorLight=new THREE.PointLight(0xFFC070,1.2,4.5,1.5);doorLight.position.copy(p);scene.add(doorLight);}}

    /* 兔子:暗面提亮一点,别在奶白云里变成一块灰 */
    let dressed=false;
    ticks.push((now,cam,P)=>{if(dressed||!P||!P.state.ready)return;dressed=true;
      P.wrap.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>{if(m.emissive){m.emissive.set(0x2A282C);if(m.map)m.emissiveMap=m.map;m.needsUpdate=true;}});});});

    /* 空中飘一点花粉 */
    {const n=80,pos=new Float32Array(n*3),ph=new Float32Array(n);
      for(let i=0;i<n;i++){pos.set([-6+rnd()*18,1+Math.pow(rnd(),1.4)*6,-25+rnd()*27],i*3);ph[i]=rnd()*6.283;}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('ph',new THREE.BufferAttribute(ph,1));
      const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
        uniforms:{t:{value:0},pr:{value:renderer.getPixelRatio()}},
        vertexShader:`attribute float ph;uniform float t,pr;varying float vA;
          void main(){vec3 p=position;p.y+=sin(t*.4+ph)*.25;p.x+=sin(t*.23+ph*2.)*.3;
            vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
            vA=pow(.5+.5*sin(t*1.7+ph*5.),3.);gl_PointSize=clamp(36./-mv.z,1.5,7.)*pr;}`,
        fragmentShader:`varying float vA;void main(){vec2 p=gl_PointCoord-.5;float a=smoothstep(.5,0.,length(p));
          gl_FragColor=vec4(1.,.97,.9,a*a*vA*.7);}`});
      const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.userData.k='pollen';scene.add(pts);ticks.push(now=>m.uniforms.t.value=now/1000);}

    ticks.push(now=>{skyU.t.value=now/1000;});
    function tick(now,cam,P){for(const f of ticks)f(now,cam,P);}
    return {tick,skyU,rimU,seaU,sun:W.sun,hemi:W.hemi,fill,env,puffs:W.puffs,pinkM:MAT.pink,flowerM:MAT.flower,canopyM:MAT.canopy,canopyPuffs,
      archM,archLight,doorLight,bloom,bridgeFlowers:W.parts.bridgeFlowers,archFlowers:W.parts.archFlowers,lampPos,halo,glowTex,
      lights:{sunDir:sunDirL,exposure:1}};
  }
  (root.V2=root.V2||{}).w03skin=skin;
})(typeof window!=='undefined'?window:globalThis);
